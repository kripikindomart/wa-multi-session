/**
 * Connection Manager for WhatsApp Gateway
 * Handles QR code, pairing code, and connection methods
 */

import { makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion } from '@whiskeysockets/baileys';
import qrcode from 'qrcode-terminal';
import { EVENTS, SESSION_STATUS } from './Constants.js';

export class ConnectionManager {
  constructor(session) {
    this.session = session;
    this.pairingCodeInfo = null;
    this.connectionMethod = 'qr'; // 'qr' or 'pairing'
  }

  /**
   * Set Connection Method
   */
  setConnectionMethod(method) {
    if (!['qr', 'pairing'].includes(method)) {
      throw new Error('Connection method must be "qr" or "pairing"');
    }
    this.connectionMethod = method;
    console.log(`🔗 Connection method set to: ${method}`);
  }

  /**
   * Start with QR Code
   */
  async startWithQR() {
    try {
      console.log('🔄 Starting connection with QR Code...');
      this.setConnectionMethod('qr');

      const { version } = await fetchLatestBaileysVersion();
      const { state, saveCreds } = await this.session.createAuthState();

      this.session.socket = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: false, // We'll handle QR manually
        browser: this.session.options.browser,
        connectTimeoutMs: this.session.options.connectTimeoutMs,
        retryRequestDelayMs: this.session.options.retryRequestDelayMs,
        markOnlineOnConnect: false
      });

      this.setupQRHandlers();
      this.session.setupEventListeners();
      this.session.state = state;
      this.session.saveCreds = saveCreds;

      return { version, method: 'qr' };

    } catch (error) {
      console.error('❌ Failed to start with QR:', error);
      throw error;
    }
  }

  /**
   * Start with Pairing Code
   */
  async startWithPairingCode(phoneNumber) {
    try {
      console.log('🔄 Starting connection with Pairing Code...');
      this.setConnectionMethod('pairing');

      const { version } = await fetchLatestBaileysVersion();
      const { state, saveCreds } = await this.session.createAuthState();

      this.session.socket = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: false,
        browser: this.session.options.browser,
        connectTimeoutMs: this.session.options.connectTimeoutMs,
        retryRequestDelayMs: this.session.options.retryRequestDelayMs,
        markOnlineOnConnect: false
      });

      this.setupPairingCodeHandlers(phoneNumber);
      this.session.setupEventListeners();
      this.session.state = state;
      this.session.saveCreds = saveCreds;

      return { version, method: 'pairing' };

    } catch (error) {
      console.error('❌ Failed to start with Pairing Code:', error);
      throw error;
    }
  }

  /**
   * Setup QR Code Handlers
   */
  setupQRHandlers() {
    this.session.socket.ev.on('connection.update', (update) => {
      this.handleQRConnectionUpdate(update);
    });

    this.session.socket.ev.on('creds.update', () => {
      if (this.session.saveCreds) {
        this.session.saveCreds();
      }
    });
  }

  /**
   * Setup Pairing Code Handlers
   */
  setupPairingCodeHandlers(phoneNumber) {
    this.session.socket.ev.on('connection.update', (update) => {
      this.handlePairingConnectionUpdate(update, phoneNumber);
    });

    this.session.socket.ev.on('creds.update', () => {
      if (this.session.saveCreds) {
        this.session.saveCreds();
      }
    });
  }

  /**
   * Handle QR Connection Update
   */
  handleQRConnectionUpdate(update) {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      this.session.qrCode = qr;
      this.session.status = SESSION_STATUS.QR;
      console.log(`📸 QR Code available for session: ${this.session.sessionId}`);

      if (this.session.options.printQR) {
        qrcode.generate(qr, { small: true }, (qrcodeDisplay) => {
          console.log(`${this.session.sessionId}:`);
          console.log(qrcodeDisplay);
        });
      }

      this.session.emit(EVENTS.QR_UPDATED, {
        sessionId: this.session.sessionId,
        qr,
        method: 'qr'
      });
    }

    if (connection === 'connecting') {
      this.session.status = SESSION_STATUS.CONNECTING;
      this.session.emit(EVENTS.CONNECTING, {
        sessionId: this.session.sessionId,
        method: 'qr'
      });
    }

    if (connection === 'close') {
      this.session.handleDisconnect(lastDisconnect);
    }

    if (connection === 'open') {
      this.session.handleConnected();
    }
  }

  /**
   * Handle Pairing Code Connection Update
   */
  async handlePairingConnectionUpdate(update, phoneNumber) {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      this.session.qrCode = qr;
      this.session.status = SESSION_STATUS.QR;
      console.log(`📸 QR Code available for session: ${this.session.sessionId}`);

      // Get pairing code
      try {
        const pairingCode = await this.session.socket.requestPairingCode(phoneNumber);
        this.pairingCodeInfo = {
          code: pairingCode,
          phoneNumber: phoneNumber,
          timestamp: Date.now()
        };

        console.log(`🔑 Pairing Code for ${phoneNumber}: ${pairingCode}`);
        this.session.emit(EVENTS.PAIRING_CODE, {
          sessionId: this.session.sessionId,
          code: pairingCode,
          phoneNumber: phoneNumber,
          method: 'pairing'
        });

      } catch (error) {
        console.error(`❌ Failed to request pairing code:`, error);
      }

      if (this.session.options.printQR) {
        qrcode.generate(qr, { small: true }, (qrcodeDisplay) => {
          console.log(`${this.session.sessionId} (QR fallback):`);
          console.log(qrcodeDisplay);
        });
      }

      this.session.emit(EVENTS.QR_UPDATED, {
        sessionId: this.session.sessionId,
        qr,
        method: 'pairing',
        pairingCode: this.pairingCodeInfo?.code
      });
    }

    if (connection === 'connecting') {
      this.session.status = SESSION_STATUS.CONNECTING;
      this.session.emit(EVENTS.CONNECTING, {
        sessionId: this.session.sessionId,
        method: 'pairing'
      });
    }

    if (connection === 'close') {
      this.session.handleDisconnect(lastDisconnect);
    }

    if (connection === 'open') {
      this.session.handleConnected();
    }
  }

  /**
   * Request New Pairing Code
   */
  async requestNewPairingCode(phoneNumber) {
    try {
      if (!this.session.socket) {
        throw new Error('Socket not initialized');
      }

      const pairingCode = await this.session.socket.requestPairingCode(phoneNumber);
      this.pairingCodeInfo = {
        code: pairingCode,
        phoneNumber: phoneNumber,
        timestamp: Date.now()
      };

      console.log(`🔄 New pairing code requested for ${phoneNumber}: ${pairingCode}`);

      this.session.emit(EVENTS.PAIRING_CODE, {
        sessionId: this.session.sessionId,
        code: pairingCode,
        phoneNumber: phoneNumber,
        method: 'pairing',
        renewed: true
      });

      return pairingCode;

    } catch (error) {
      console.error(`❌ Failed to request new pairing code:`, error);
      throw error;
    }
  }

  /**
   * Get Current Pairing Code Info
   */
  getPairingCodeInfo() {
    return this.pairingCodeInfo;
  }

  /**
   * Get Current Connection Method
   */
  getConnectionMethod() {
    return this.connectionMethod;
  }

  /**
   * Receive Full History (for new connections)
   */
  async receiveFullHistory() {
    try {
      console.log('📚 Requesting full message history...');

      // This method fetches all messages from the chat
      const chats = await this.session.socket.fetchAllChats();
      const history = {};

      for (const chat of chats) {
        try {
          const messages = await this.session.socket.fetchMessages(chat.id, 50);
          history[chat.id] = {
            chat: chat,
            messages: messages,
            totalMessages: messages.length
          };
        } catch (error) {
          console.warn(`⚠️ Could not fetch history for ${chat.id}:`, error.message);
          history[chat.id] = {
            chat: chat,
            messages: [],
            totalMessages: 0,
            error: error.message
          };
        }
      }

      console.log(`📚 Full history retrieved: ${Object.keys(history).length} chats`);

      this.session.emit('full_history_loaded', {
        sessionId: this.session.sessionId,
        history: history,
        totalChats: Object.keys(history).length,
        totalMessages: Object.values(history).reduce((sum, h) => sum + h.totalMessages, 0)
      });

      return history;

    } catch (error) {
      console.error('❌ Failed to receive full history:', error);
      throw error;
    }
  }

  /**
   * Setup Connection Configuration
   */
  setupSocketConfig(options = {}) {
    const defaultConfig = {
      printQRInTerminal: false,
      syncFullHistory: options.syncFullHistory || false,
      markOnlineOnConnect: options.markOnlineOnConnect || false,
      connectTimeoutMs: options.connectTimeoutMs || 60000,
      retryRequestDelayMs: options.retryRequestDelayMs || 2000,
      maxMsgRetryCount: options.maxMsgRetryCount || 5,
      ...options
    };

    console.log('⚙️ Socket configuration updated:', defaultConfig);
    return defaultConfig;
  }

  /**
   * Improve Retry System
   */
  improveRetrySystem(options = {}) {
    const retryConfig = {
      maxRetries: options.maxRetries || 10,
      retryDelay: options.retryDelay || 2000,
      backoffFactor: options.backoffFactor || 2,
      maxRetryDelay: options.maxRetryDelay || 30000,
      ...options
    };

    console.log('🔄 Retry system improved:', retryConfig);
    return retryConfig;
  }

  /**
   * Enable Notifications in WhatsApp App
   */
  async enableNotifications() {
    try {
      // Send presence to enable notifications
      await this.session.socket.sendPresenceUpdate('available');
      console.log('🔔 Notifications enabled in WhatsApp app');

    } catch (error) {
      console.error('❌ Failed to enable notifications:', error);
      throw error;
    }
  }

  /**
   * Cache Group Metadata (Recommended for performance)
   */
  async cacheGroupMetadata(enable = true) {
    try {
      if (enable) {
        // Fetch and cache all group metadata
        const chats = await this.session.socket.fetchAllChats();
        const groups = chats.filter(chat => chat.id.endsWith('@g.us'));

        for (const group of groups) {
          try {
            const metadata = await this.session.socket.groupMetadata(group.id);
            // Cache the metadata in memory or storage
            this.session.groupCache = this.session.groupCache || {};
            this.session.groupCache[group.id] = {
              metadata: metadata,
              cachedAt: Date.now(),
              ttl: 3600000 // 1 hour cache
            };
          } catch (error) {
            console.warn(`⚠️ Could not cache metadata for group ${group.id}:`, error.message);
          }
        }

        console.log(`📦 Cached metadata for ${groups.length} groups`);
      } else {
        // Clear cache
        this.session.groupCache = {};
        console.log('🗑️ Group metadata cache cleared');
      }

    } catch (error) {
      console.error('❌ Failed to manage group metadata cache:', error);
      throw error;
    }
  }

  /**
   * Get Cached Group Metadata
   */
  getCachedGroupMetadata(jid) {
    if (!this.session.groupCache || !this.session.groupCache[jid]) {
      return null;
    }

    const cached = this.session.groupCache[jid];
    const now = Date.now();

    // Check if cache is still valid
    if (now - cached.cachedAt > cached.ttl) {
      delete this.session.groupCache[jid];
      return null;
    }

    return cached.metadata;
  }

  /**
   * Save Auth Info Manually
   */
  async saveAuthInfo() {
    try {
      if (this.session.saveCreds) {
        await this.session.saveCreds();
        console.log('💾 Auth info saved manually');
      } else {
        console.log('⚠️ No saveCreds function available');
      }

    } catch (error) {
      console.error('❌ Failed to save auth info:', error);
      throw error;
    }
  }

  /**
   * Decrypt Poll Votes
   */
  async decryptPollVotes(pollUpdate) {
    try {
      if (!pollUpdate.pollUpdates || pollUpdate.pollUpdates.length === 0) {
        return [];
      }

      const decryptedVotes = [];

      for (const update of pollUpdate.pollUpdates) {
        try {
          const pollUpdateMsg = await this.session.socket.serializeMessage(update.pollUpdateMessage);
          decryptedVotes.push({
            ...update,
            decryptedMessage: pollUpdateMsg
          });
        } catch (error) {
          console.warn('⚠️ Could not decrypt poll vote:', error.message);
        }
      }

      console.log(`📊 Decrypted ${decryptedVotes.length} poll votes`);
      return decryptedVotes;

    } catch (error) {
      console.error('❌ Failed to decrypt poll votes:', error);
      throw error;
    }
  }

  /**
   * Get Connection Summary
   */
  getConnectionSummary() {
    return {
      sessionId: this.session.sessionId,
      method: this.connectionMethod,
      status: this.session.status,
      qrAvailable: this.session.qrCode !== null,
      pairingCodeAvailable: this.pairingCodeInfo !== null,
      connectionState: this.session.connectionState,
      uptime: this.session.sessionStartTime ? Date.now() - this.session.sessionStartTime : 0,
      lastActivity: this.session.connectionState.lastActivity,
      socketState: this.session.socket ? {
        readyState: this.session.socket.ws?.readyState,
        url: this.session.socket.ws?.url
      } : null
    };
  }

  /**
   * Handle Multiple Connection Methods
   */
  async startMultiMethod(preferredMethod = 'qr', phoneNumber = null) {
    try {
      console.log(`🔗 Starting connection with preferred method: ${preferredMethod}`);

      if (preferredMethod === 'pairing' && phoneNumber) {
        return await this.startWithPairingCode(phoneNumber);
      } else {
        return await this.startWithQR();
      }

    } catch (error) {
      console.error(`❌ Failed to start with ${preferredMethod}:`, error);

      // Try fallback method
      if (preferredMethod === 'qr') {
        console.log('🔄 Falling back to pairing code method...');
        if (phoneNumber) {
          return await this.startWithPairingCode(phoneNumber);
        }
      } else {
        console.log('🔄 Falling back to QR code method...');
        return await this.startWithQR();
      }

      throw error;
    }
  }

  /**
   * Switch Connection Method
   */
  async switchConnectionMethod(newMethod, phoneNumber = null) {
    try {
      console.log(`🔄 Switching connection method from ${this.connectionMethod} to ${newMethod}`);

      // Stop current connection
      if (this.session.socket) {
        await this.session.stop();
      }

      // Start with new method
      if (newMethod === 'pairing' && phoneNumber) {
        return await this.startWithPairingCode(phoneNumber);
      } else {
        return await this.startWithQR();
      }

    } catch (error) {
      console.error(`❌ Failed to switch connection method:`, error);
      throw error;
    }
  }
}

export default ConnectionManager;