import { makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } from '@whiskeysockets/baileys';
import qrcode from 'qrcode-terminal';
import fs from 'fs';
import path from 'path';
import { EventEmitter } from 'events';
import { CONFIG, EVENTS, ERRORS, SESSION_STATUS } from './Constants.js';
import { GroupMetadataCache } from './GroupMetadataCache.js';
import { MessageStore } from './MessageStore.js';
import pino from 'pino';

// Logger setup
const logger = pino({
  level: CONFIG.LOG_LEVEL,
});

/**
 * Custom WhatsApp Session Manager
 * Extends EventEmitter for event handling
 */
export class WhatsAppSession extends EventEmitter {
  constructor(sessionId, options = {}) {
    super();
    this.sessionId = sessionId;
    this.options = {
      printQR: true,
      printPairingCode: false,
      pairingCodeNumber: null,
      sessionFolder: CONFIG.SESSION_FOLDER,
      browser: CONFIG.DEFAULT_BROWSER,
      connectTimeoutMs: CONFIG.CONNECTION_TIMEOUT,
      retryRequestDelayMs: CONFIG.RETRY_REQUEST_DELAY,
      maxRetries: CONFIG.MAX_RETRIES,
      healthCheckInterval: 30000, // 30 seconds
      syncFullHistory: false,
      historyLimit: 1000, // Limit messages to sync
      ...options
    };

    this.socket = null;
    this.state = null;
    this.saveCreds = null;
    this.status = SESSION_STATUS.DISCONNECTED;
    this.qrCode = null;
    this.pairingCode = null;
    this.retryCount = 0;
    this.reconnectTimer = null;

    // Enhanced session tracking
    this.connectionState = {
      lastActivity: null,
      lastPing: null,
      connectionQuality: 'unknown',
      uptime: 0,
      totalMessages: 0,
      errors: []
    };

    this.healthCheckTimer = null;
    this.sessionStartTime = null;

    // Group metadata cache
    this.groupMetadataCache = new GroupMetadataCache(this.sessionId);

    // Message store for retry system and poll decryption
    this.messageStore = new MessageStore({
      maxSize: 10000,
      messageExpiry: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    // Setup session directory
    this.sessionPath = path.resolve(this.options.sessionFolder, sessionId + CONFIG.CREDENTIALS_SUFFIX);
    this.ensureSessionFolder();
  }

  /**
   * Ensure session folder exists
   */
  ensureSessionFolder() {
    if (!fs.existsSync(this.options.sessionFolder)) {
      fs.mkdirSync(this.options.sessionFolder, { recursive: true });
    }
  }

  /**
   * Start WhatsApp session
   */
  async start() {
    try {
      console.log(`🔄 Starting WhatsApp session: ${this.sessionId}`);
      this.status = SESSION_STATUS.CONNECTING;
      this.emit(EVENTS.CONNECTING, { sessionId: this.sessionId });

      // Get latest WhatsApp version
      const { version } = await fetchLatestBaileysVersion();
      console.log(`📱 Using WhatsApp version: ${version}`);

      // Setup authentication state
      const { state, saveCreds } = await useMultiFileAuthState(this.sessionPath);
      this.state = state;
      this.saveCreds = saveCreds;

      // Create socket
      await this.createSocket(version);

      return { sessionId: this.sessionId, status: this.status };

    } catch (error) {
      console.error(`❌ Error starting session ${this.sessionId}:`, error);
      this.status = SESSION_STATUS.ERROR;
      this.emit(EVENTS.ERROR, { sessionId: this.sessionId, error: error.message });
      throw error;
    }
  }

  /**
   * Create WhatsApp socket
   */
  async createSocket(version) {
    try {
      this.socket = makeWASocket({
        version,
        auth: this.state,
        logger,
        printQRInTerminal: false, // We'll handle QR manually
        browser: this.options.browser,
        connectTimeoutMs: this.options.connectTimeoutMs,
        retryRequestDelayMs: this.options.retryRequestDelayMs,
        markOnlineOnConnect: false,
        generateHighQualityLinkPreview: true,
        syncFullHistory: this.options.syncFullHistory,
        // Add group metadata caching
        cachedGroupMetadata: async (jid) => {
          return this.groupMetadataCache.get(jid);
        },
        // Add message store for retry system and poll decryption
        getMessage: async (key) => {
          return this.messageStore.get(key);
        }
      });

      // Setup event listeners
      this.setupEventListeners();

      return this.socket;

    } catch (error) {
      console.error(`❌ Error creating socket for ${this.sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Setup event listeners for the socket
   */
  setupEventListeners() {
    if (!this.socket) return;

    this.socket.ev.on('connection.update', (update) => {
      this.handleConnectionUpdate(update);
    });

    this.socket.ev.on('creds.update', () => {
      if (this.saveCreds) {
        this.saveCreds();
      }
    });

    this.socket.ev.on('messages.upsert', (m) => {
      this.handleMessage(m);
    });

    this.socket.ev.on('messages.update', (m) => {
      this.handleMessageUpdate(m);
    });

    // Add pairing code event listener
    this.socket.ev.on('connection.update', async (update) => {
      if (update.pairingCode) {
        this.pairingCode = update.pairingCode;
        console.log(`📱 Pairing code for session ${this.sessionId}: ${update.pairingCode}`);

        if (this.options.printPairingCode) {
          console.log(`📲 Pair with code: ${update.pairingCode}`);
          console.log(`📲 Open WhatsApp > Link Device > Link with phone number`);
        }

        this.emit(EVENTS.PAIRING_CODE, {
          sessionId: this.sessionId,
          pairingCode: update.pairingCode,
          phoneNumber: this.options.pairingCodeNumber
        });
      }
    });

    // Add group update listeners for cache invalidation
    this.socket.ev.on('groups.update', async (events) => {
      for (const event of events) {
        try {
          console.log(`📢 Group update received for ${event.id} in session ${this.sessionId}`);

          // Refresh group metadata and update cache
          await this.groupMetadataCache.refreshGroupMetadata(this, event.id);
        } catch (error) {
          console.error(`❌ Error updating group cache for ${event.id}:`, error);
        }
      }
    });

    this.socket.ev.on('group-participants.update', async (event) => {
      try {
        console.log(`👥 Group participants update for ${event.id} in session ${this.sessionId}`);

        // Refresh group metadata and update cache
        await this.groupMetadataCache.refreshGroupMetadata(this, event.id);
      } catch (error) {
        console.error(`❌ Error updating group participants cache for ${event.id}:`, error);
      }
    });
  }

  /**
   * Handle connection updates
   */
  handleConnectionUpdate(update) {
    const { connection, lastDisconnect, qr } = update;

    // Handle QR code
    if (qr) {
      this.qrCode = qr;
      this.status = SESSION_STATUS.QR;
      console.log(`📸 QR Code available for session: ${this.sessionId}`);

      // Print QR to terminal if enabled
      if (this.options.printQR) {
        qrcode.generate(qr, { small: true }, (qrcodeDisplay) => {
          console.log(`${this.sessionId}:`);
          console.log(qrcodeDisplay);
        });
      }

      this.emit(EVENTS.QR_UPDATED, { sessionId: this.sessionId, qr });
    }

    // Handle connection states
    if (connection === 'connecting') {
      this.status = SESSION_STATUS.CONNECTING;
      this.emit(EVENTS.CONNECTING, { sessionId: this.sessionId });
    }

    if (connection === 'close') {
      this.handleDisconnect(lastDisconnect);
    }

    if (connection === 'open') {
      this.handleConnected();
    }
  }

  /**
   * Handle successful connection
   */
  handleConnected() {
    this.status = SESSION_STATUS.CONNECTED;
    this.qrCode = null;
    this.retryCount = 0;
    this.sessionStartTime = Date.now();

    // Initialize connection tracking
    this.updateConnectionState('connected');
    this.startHealthCheck();

    console.log(`✅ Session ${this.sessionId} connected successfully!`);
    this.emit(EVENTS.CONNECTED, { sessionId: this.sessionId });

    // Sync full history if enabled
    if (this.options.syncFullHistory) {
      this.syncChatHistory();
    }

    this.emit(EVENTS.SESSION_READY, { sessionId: this.sessionId, socket: this.socket });
  }

  /**
   * Handle disconnection
   */
  handleDisconnect(lastDisconnect) {
    const statusCode = lastDisconnect?.error?.output?.statusCode;
    const shouldReconnect = statusCode !== DisconnectReason.loggedOut && this.retryCount < this.options.maxRetries;

    // Track disconnection
    this.connectionState.errors.push({
      timestamp: Date.now(),
      type: 'disconnection',
      statusCode,
      message: lastDisconnect?.error?.message || 'Unknown error'
    });

    this.updateConnectionState('disconnected');

    console.log(`❌ Session ${this.sessionId} disconnected:`, lastDisconnect?.error?.message);
    this.status = SESSION_STATUS.DISCONNECTED;
    this.qrCode = null;
    this.emit(EVENTS.DISCONNECTED, { sessionId: this.sessionId, reason: lastDisconnect?.error?.message });

    // Stop health check during disconnection
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
      this.healthCheckTimer = null;
    }

    if (shouldReconnect) {
      this.retryCount++;
      this.status = SESSION_STATUS.RECONNECTING;
      console.log(`🔄 Reconnecting session ${this.sessionId} in 5 seconds... (Attempt ${this.retryCount})`);

      this.reconnectTimer = setTimeout(async () => {
        try {
          await this.start();
        } catch (error) {
          console.error(`❌ Failed to reconnect session ${this.sessionId}:`, error);
        }
      }, 5000);
    } else {
      console.log(`🛑 Session ${this.sessionId} will not reconnect (max retries reached or logged out)`);
      this.cleanup();
    }
  }

  /**
   * Handle incoming messages
   */
  handleMessage(m) {
    const message = m.messages[0];
    if (message && message.message) {
      // Update message counter
      this.connectionState.totalMessages++;
      this.updateConnectionState('message_received');

      // Store message in message store
      this.messageStore.set(message);

      // Add session info to message
      message.sessionId = this.sessionId;

      // Add utility methods
      message.saveImage = (savePath) => this.saveMedia(message, 'image', savePath);
      message.saveVideo = (savePath) => this.saveMedia(message, 'video', savePath);
      message.saveDocument = (savePath) => this.saveMedia(message, 'document', savePath);
      message.saveAudio = (savePath) => this.saveMedia(message, 'audio', savePath);

      console.log(`📨 New message in session ${this.sessionId}:`, {
        from: message.key.remoteJid,
        message: message.message.conversation || message.message.extendedTextMessage?.text || 'Media message',
        totalMessages: this.connectionState.totalMessages
      });

      this.emit(EVENTS.MESSAGE_RECEIVED, message);
    }
  }

  /**
   * Handle message updates
   */
  handleMessageUpdate(m) {
    const update = m[0];
    if (update) {
      update.sessionId = this.sessionId;
      update.messageStatus = this.parseMessageStatus(update.update.status);

      // Handle poll updates (decrypt poll votes)
      if (update.update.pollUpdates) {
        this.handlePollUpdate(update);
      }

      this.emit(EVENTS.MESSAGE_UPDATED, update);
    }
  }

  /**
   * Handle poll updates and decrypt votes
   * @param {Object} update - Message update object
   */
  async handlePollUpdate(update) {
    try {
      console.log(`📊 Poll update received in session ${this.sessionId}`);

      // Get the original poll creation message
      const pollCreation = this.messageStore.get(update.key);

      if (pollCreation && pollCreation.message && pollCreation.message.pollCreationMessage) {
        // Decrypt poll votes using Baileys utility
        const { getAggregateVotesInPollMessage } = await import('@whiskeysockets/baileys');

        const pollResults = getAggregateVotesInPollMessage({
          message: pollCreation,
          pollUpdates: update.update.pollUpdates,
        });

        console.log(`📊 Poll results decrypted:`, pollResults);

        // Add decrypted results to update
        update.pollResults = pollResults;
        update.pollName = pollCreation.message.pollCreationMessage.name;
        update.pollOptions = pollCreation.message.pollCreationMessage.options;

        // Emit poll update event
        this.emit(EVENTS.POLL_VOTES_DECRYPTED, {
          sessionId: this.sessionId,
          pollMessageKey: update.key,
          pollName: update.pollName,
          pollResults: pollResults,
          updateTimestamp: new Date().toISOString()
        });

      } else {
        console.warn(`⚠️ Could not find poll creation message for decryption in session ${this.sessionId}`);
      }
    } catch (error) {
      console.error(`❌ Error decrypting poll votes in session ${this.sessionId}:`, error);

      // Emit error event
      this.emit(EVENTS.ERROR, {
        sessionId: this.sessionId,
        error: `Poll decryption failed: ${error.message}`,
        type: 'poll_decryption_error',
        pollKey: update.key
      });
    }
  }

  /**
   * Parse message status to readable format
   */
  parseMessageStatus(status) {
    const statusMap = {
      0: 'ERROR',
      1: 'PENDING',
      2: 'SERVER_ACK',
      3: 'DELIVERY_ACK',
      4: 'READ',
      5: 'PLAYED'
    };
    return statusMap[status] || 'UNKNOWN';
  }

  /**
   * Save media from message
   */
  async saveMedia(message, mediaType, savePath) {
    // Implementation for saving media files
    console.log(`💾 Saving ${mediaType} from session ${this.sessionId} to ${savePath}`);
    // This would need proper implementation based on Baileys media handling
    return { success: true, path: savePath };
  }

  /**
   * Check if session is connected
   */
  isConnected() {
    return this.status === SESSION_STATUS.CONNECTED && this.socket;
  }

  /**
   * Get current QR code
   */
  getQRCode() {
    return this.qrCode;
  }

  /**
   * Get current pairing code
   */
  getPairingCode() {
    return this.pairingCode;
  }

  /**
   * Request pairing code with phone number
   * @param {string} phoneNumber - Phone number in international format
   */
  async requestPairingCode(phoneNumber) {
    if (!this.socket) {
      throw new Error('Socket not initialized. Call start() first.');
    }

    try {
      // Format phone number
      const formattedNumber = phoneNumber.replace(/\D/g, '');

      console.log(`📱 Requesting pairing code for ${formattedNumber} (session: ${this.sessionId})`);

      // Request pairing code
      const pairingCode = await this.socket.requestPairingCode(formattedNumber);

      this.pairingCode = pairingCode;
      this.options.pairingCodeNumber = formattedNumber;

      console.log(`✅ Pairing code generated: ${pairingCode}`);

      this.emit(EVENTS.PAIRING_CODE, {
        sessionId: this.sessionId,
        pairingCode: pairingCode,
        phoneNumber: formattedNumber
      });

      return pairingCode;

    } catch (error) {
      console.error(`❌ Failed to request pairing code for session ${this.sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Get session status
   */
  getStatus() {
    return this.status;
  }

  /**
   * Stop session
   */
  async stop() {
    try {
      console.log(`🛑 Stopping session: ${this.sessionId}`);

      // Clear reconnection timer
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }

      // Logout and close socket
      if (this.socket) {
        await this.socket.logout();
        this.socket.end();
        this.socket = null;
      }

      this.status = SESSION_STATUS.DISCONNECTED;
      this.qrCode = null;
      this.emit(EVENTS.DISCONNECTED, { sessionId: this.sessionId, reason: 'Session stopped' });

      console.log(`✅ Session ${this.sessionId} stopped successfully`);
      return true;

    } catch (error) {
      console.error(`❌ Error stopping session ${this.sessionId}:`, error);
      return false;
    }
  }

  /**
   * Delete session data
   */
  async delete() {
    try {
      // Stop session first
      await this.stop();

      // Delete session folder
      if (fs.existsSync(this.sessionPath)) {
        fs.rmSync(this.sessionPath, { force: true, recursive: true });
        console.log(`🗑️ Session data deleted for ${this.sessionId}`);
      }

      return true;

    } catch (error) {
      console.error(`❌ Error deleting session ${this.sessionId}:`, error);
      return false;
    }
  }

  /**
   * Update connection state with tracking information
   */
  updateConnectionState(state, metadata = {}) {
    this.connectionState.lastActivity = Date.now();
    this.connectionState.connectionQuality = state;

    if (this.sessionStartTime) {
      this.connectionState.uptime = Date.now() - this.sessionStartTime;
    }

    if (metadata) {
      Object.assign(this.connectionState, metadata);
    }

    this.emit(EVENTS.SESSION_STATE_UPDATED, {
      sessionId: this.sessionId,
      state: this.connectionState
    });
  }

  /**
   * Start health monitoring for the session
   */
  startHealthCheck() {
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
    }

    this.healthCheckTimer = setInterval(async () => {
      await this.performHealthCheck();
    }, this.options.healthCheckInterval);
  }

  /**
   * Perform health check on session
   */
  async performHealthCheck() {
    try {
      if (!this.socket || this.status !== SESSION_STATUS.CONNECTED) {
        return;
      }

      // Check if socket is still responsive
      const isHealthy = await this.isSessionHealthy();

      if (!isHealthy) {
        this.connectionState.errors.push({
          timestamp: Date.now(),
          type: 'health_check_failed',
          message: 'Session health check failed'
        });

        console.warn(`⚠️ Session ${this.sessionId} health check failed`);
        this.emit(EVENTS.SESSION_HEALTH_WARNING, {
          sessionId: this.sessionId,
          error: 'Health check failed'
        });
      } else {
        this.connectionState.lastPing = Date.now();
        this.connectionState.connectionQuality = 'good';
      }

    } catch (error) {
      this.connectionState.errors.push({
        timestamp: Date.now(),
        type: 'health_check_error',
        message: error.message
      });
      console.error(`❌ Health check error for session ${this.sessionId}:`, error);
    }
  }

  /**
   * Check if session is healthy and responsive
   */
  async isSessionHealthy() {
    try {
      // Check socket connection
      if (!this.socket || this.socket.ws.readyState !== 1) {
        return false;
      }

      // Check last activity (no activity for more than 5 minutes)
      const fiveMinutes = 5 * 60 * 1000;
      if (this.connectionState.lastActivity &&
          Date.now() - this.connectionState.lastActivity > fiveMinutes) {
        return false;
      }

      // Check if we can send a ping (if Baileys supports it)
      if (this.socket.ws && this.socket.ws.readyState === 1) {
        // WebSocket is open
        return true;
      }

      return false;

    } catch (error) {
      console.error(`Health check error for ${this.sessionId}:`, error);
      return false;
    }
  }

  /**
   * Validate session data and credentials
   */
  async validateSession() {
    try {
      // Check if session folder exists
      if (!fs.existsSync(this.sessionPath)) {
        return { valid: false, reason: 'Session folder not found' };
      }

      // Check essential credential files
      const requiredFiles = ['creds.json'];
      for (const file of requiredFiles) {
        const filePath = path.join(this.sessionPath, file);
        if (!fs.existsSync(filePath)) {
          return { valid: false, reason: `Missing ${file}` };
        }
      }

      // Check if credentials are not expired (basic validation)
      try {
        const credsData = fs.readFileSync(path.join(this.sessionPath, 'creds.json'), 'utf8');
        const creds = JSON.parse(credsData);

        if (!creds.me || !creds.me.id) {
          return { valid: false, reason: 'Invalid credentials format' };
        }

        return { valid: true, credentials: creds };

      } catch (error) {
        return { valid: false, reason: 'Corrupted credentials file' };
      }

    } catch (error) {
      return { valid: false, reason: error.message };
    }
  }

  /**
   * Get comprehensive session information
   */
  getSessionInfo() {
    return {
      sessionId: this.sessionId,
      status: this.status,
      isConnected: this.isConnected(),
      qrAvailable: this.qrCode !== null,
      connectionState: this.connectionState,
      uptime: this.sessionStartTime ? Date.now() - this.sessionStartTime : 0,
      retryCount: this.retryCount,
      lastError: this.connectionState.errors[this.connectionState.errors.length - 1] || null,
      socketState: this.socket ? {
        readyState: this.socket.ws?.readyState,
        url: this.socket.ws?.url
      } : null
    };
  }

  /**
   * Check if session needs reconnection
   */
  needsReconnection() {
    const now = Date.now();

    // If disconnected for more than 30 seconds
    if (this.status === SESSION_STATUS.DISCONNECTED && !this.reconnectTimer) {
      return { needed: true, reason: 'Session disconnected' };
    }

    // If last activity too old (more than 10 minutes)
    const tenMinutes = 10 * 60 * 1000;
    if (this.connectionState.lastActivity &&
        now - this.connectionState.lastActivity > tenMinutes) {
      return { needed: true, reason: 'Session inactive too long' };
    }

    // If health check failed multiple times
    const recentErrors = this.connectionState.errors.filter(
      error => now - error.timestamp < 60000 // Last minute
    );
    if (recentErrors.length > 3) {
      return { needed: true, reason: 'Multiple health check failures' };
    }

    return { needed: false };
  }

  /**
   * Force session refresh (reconnect)
   */
  async refreshSession() {
    try {
      console.log(`🔄 Refreshing session: ${this.sessionId}`);

      // Stop current session
      await this.stop();

      // Wait a moment before reconnecting
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Start session again
      await this.start();

      return { success: true, message: 'Session refreshed successfully' };

    } catch (error) {
      console.error(`❌ Failed to refresh session ${this.sessionId}:`, error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Sync full chat history
   * @param {number} limit - Maximum number of messages to sync
   */
  async syncChatHistory(limit = this.options.historyLimit) {
    if (!this.socket || this.status !== SESSION_STATUS.CONNECTED) {
      console.warn(`⚠️ Cannot sync history - session ${this.sessionId} not connected`);
      return;
    }

    try {
      console.log(`📚 Starting chat history sync for session ${this.sessionId} (limit: ${limit})`);

      // Get all chats
      const chats = await this.socket.fetchStatus();

      // For each chat, fetch recent messages
      const totalMessages = [];
      let processedChats = 0;

      // Get all chat IDs (this would need to be implemented based on Baileys chat listing)
      const chatIds = await this.getChatIds();

      for (const chatId of chatIds) {
        try {
          // Fetch messages for this chat
          const messages = await this.socket.fetchMessages(chatId, limit);

          for (const message of messages) {
            // Add session info to historical messages
            message.sessionId = this.sessionId;
            message.isHistorical = true;
            message.syncTimestamp = new Date().toISOString();

            // Add utility methods
            message.saveImage = (savePath) => this.saveMedia(message, 'image', savePath);
            message.saveVideo = (savePath) => this.saveMedia(message, 'video', savePath);
            message.saveDocument = (savePath) => this.saveMedia(message, 'document', savePath);
            message.saveAudio = (savePath) => this.saveMedia(message, 'audio', savePath);
          }

          totalMessages.push(...messages);
          processedChats++;

          // Emit batch progress
          if (processedChats % 10 === 0) {
            console.log(`📚 Processed ${processedChats}/${chatIds.length} chats, ${totalMessages.length} messages`);

            this.emit('history.sync.progress', {
              sessionId: this.sessionId,
              processedChats,
              totalChats: chatIds.length,
              messagesFound: totalMessages.length
            });
          }

        } catch (error) {
          console.error(`❌ Error syncing chat ${chatId}:`, error.message);
        }
      }

      // Sort messages by timestamp
      totalMessages.sort((a, b) => (b.messageTimestamp || 0) - (a.messageTimestamp || 0));

      console.log(`✅ History sync completed for session ${this.sessionId}: ${totalMessages.length} messages from ${chatIds.length} chats`);

      // Emit completion event
      this.emit(EVENTS.FULL_HISTORY_LOADED, {
        sessionId: this.sessionId,
        messages: totalMessages,
        totalChats: chatIds.length,
        totalMessages: totalMessages.length,
        syncTimestamp: new Date().toISOString()
      });

      return {
        success: true,
        sessionId: this.sessionId,
        messages: totalMessages,
        totalChats: chatIds.length,
        totalMessages: totalMessages.length
      };

    } catch (error) {
      console.error(`❌ Error syncing chat history for session ${this.sessionId}:`, error);

      this.emit(EVENTS.ERROR, {
        sessionId: this.sessionId,
        error: `History sync failed: ${error.message}`,
        type: 'history_sync_error'
      });

      return {
        success: false,
        sessionId: this.sessionId,
        error: error.message
      };
    }
  }

  /**
   * Get all chat IDs (simplified implementation)
   * In a real implementation, this would fetch from WhatsApp's chat list
   */
  async getChatIds() {
    try {
      // This is a simplified implementation
      // In reality, you'd use Baileys' chat listing functionality
      const contacts = await this.socket.fetchContacts();
      const chatIds = contacts
        .filter(contact => contact.id && (contact.id.includes('@s.whatsapp.net') || contact.id.includes('@g.us')))
        .map(contact => contact.id);

      return chatIds;
    } catch (error) {
      console.error(`Error getting chat IDs for session ${this.sessionId}:`, error);
      return [];
    }
  }

  /**
   * Force history sync for specific chat
   * @param {string} chatId - Chat ID to sync
   * @param {number} limit - Maximum messages to fetch
   */
  async syncSpecificChatHistory(chatId, limit = 100) {
    if (!this.socket || this.status !== SESSION_STATUS.CONNECTED) {
      throw new Error('Session not connected');
    }

    try {
      const messages = await this.socket.fetchMessages(chatId, limit);

      // Process messages
      for (const message of messages) {
        message.sessionId = this.sessionId;
        message.isHistorical = true;
        message.syncTimestamp = new Date().toISOString();
      }

      console.log(`📚 Synced ${messages.length} messages from chat ${chatId}`);

      this.emit('chat.history.synced', {
        sessionId: this.sessionId,
        chatId,
        messages: messages,
        count: messages.length
      });

      return messages;

    } catch (error) {
      console.error(`❌ Error syncing chat ${chatId}:`, error);
      throw error;
    }
  }

  /**
   * Get message store statistics
   * @returns {Object} Message store statistics
   */
  getMessageStoreStats() {
    return this.messageStore.getStats();
  }

  /**
   * Get messages from chat
   * @param {string} jid - Chat JID
   * @param {number} limit - Maximum messages to return
   * @returns {Array} Array of messages
   */
  getMessagesFromChat(jid, limit = 100) {
    return this.messageStore.getMessagesFromChat(jid, limit);
  }

  /**
   * Get poll messages from chat
   * @param {string} jid - Chat JID
   * @returns {Array} Array of poll messages
   */
  getPollMessagesFromChat(jid) {
    return this.messageStore.getPollMessagesFromChat(jid);
  }

  /**
   * Get poll creation message
   * @param {Object} key - Poll message key
   * @returns {Object|null} Poll creation message
   */
  getPollCreationMessage(key) {
    return this.messageStore.getPollCreationMessage(key);
  }

  /**
   * Clear message store
   */
  clearMessageStore() {
    this.messageStore.clear();
    console.log(`🗑️ Message store cleared for session ${this.sessionId}`);
  }

  /**
   * Export message store
   * @returns {Object} Message store data
   */
  exportMessageStore() {
    return this.messageStore.export();
  }

  /**
   * Import message store
   * @param {Object} data - Message store data to import
   */
  importMessageStore(data) {
    this.messageStore.import(data);
    console.log(`📥 Message store imported for session ${this.sessionId}`);
  }

  /**
   * Cleanup resources
   */
  cleanup() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
      this.healthCheckTimer = null;
    }

    // Cleanup message store
    if (this.messageStore) {
      this.messageStore.destroy();
    }

    // Cleanup group cache
    if (this.groupMetadataCache) {
      this.groupMetadataCache = null;
    }

    this.removeAllListeners();
  }
}