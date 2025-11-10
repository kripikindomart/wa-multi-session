import { EventEmitter } from 'events';
import { WhatsAppSession } from './Session.js';
import { Messenger } from './Messenger.js';
import { Utils } from './Utils.js';
import { UserQueries } from './UserQueries.js';
import { CONFIG, EVENTS, ERRORS, SESSION_STATUS } from './Constants.js';

/**
 * Main Gateway Class
 * Manages multiple WhatsApp sessions
 */
export class BaileysGateway extends EventEmitter {
  constructor(options = {}) {
    super();

    this.options = {
      sessionFolder: CONFIG.SESSION_FOLDER,
      autoLoad: true,
      maxSessions: 100,
      cleanupInterval: 60000, // 1 minute
      ...options
    };

    this.sessions = new Map();
    this.messengers = new Map();
    this.userQueries = new Map();
    this.globalListeners = new Map();
    this.cleanupTimer = null;

    // Initialize session folder
    this.initializeSessionFolder();

    // Auto-load existing sessions if enabled
    if (this.options.autoLoad) {
      this.loadExistingSessions();
    }

    // Start cleanup timer
    this.startCleanupTimer();
  }

  /**
   * Initialize session folder
   */
  initializeSessionFolder() {
    Utils.ensureSessionDirectory(this.options.sessionFolder + '/dummy');
  }

  /**
   * Load existing sessions from storage
   */
  async loadExistingSessions() {
    try {
      const existingSessions = Utils.getExistingSessions(this.options.sessionFolder);
      console.log(`📂 Found ${existingSessions.length} existing sessions`);

      for (const sessionId of existingSessions) {
        try {
          await this.startSession(sessionId, {
            printQR: false, // Don't print QR for auto-loaded sessions
            silent: true
          });
        } catch (error) {
          console.log(`⚠️ Failed to load session ${sessionId}:`, error.message);
        }
      }
    } catch (error) {
      console.error('❌ Error loading existing sessions:', error);
    }
  }

  /**
   * Start new WhatsApp session
   * @param {string} sessionId - Unique session identifier
   * @param {Object} options - Session options
   * @returns {Promise<Object>} Session info
   */
  async startSession(sessionId, options = {}) {
    try {
      // Validate session ID
      if (!Utils.validateSessionId(sessionId)) {
        throw new Error('Invalid session ID format');
      }

      // Check if session already exists
      if (this.sessions.has(sessionId)) {
        throw new Error(ERRORS.SESSION_EXISTS(sessionId));
      }

      // Check maximum sessions limit
      if (this.sessions.size >= this.options.maxSessions) {
        throw new Error(`Maximum sessions limit (${this.options.maxSessions}) reached`);
      }

      console.log(`🔄 Starting session: ${sessionId}`);

      // Create new session
      const session = new WhatsAppSession(sessionId, {
        sessionFolder: this.options.sessionFolder,
        ...options
      });

      // Setup session event listeners
      this.setupSessionListeners(session);

      // Start the session
      await session.start();

      // Store session
      this.sessions.set(sessionId, session);
      this.messengers.set(sessionId, new Messenger(session));
      this.userQueries.set(sessionId, new UserQueries(session));

      console.log(`✅ Session ${sessionId} started successfully`);

      return {
        sessionId: sessionId,
        status: session.getStatus(),
        qrAvailable: session.getQRCode() !== null
      };

    } catch (error) {
      console.error(`❌ Error starting session ${sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Setup event listeners for a session
   * @param {WhatsAppSession} session - WhatsApp session
   */
  setupSessionListeners(session) {
    // Forward all session events to gateway
    const eventTypes = [
      EVENTS.QR_UPDATED,
      EVENTS.PAIRING_CODE,
      EVENTS.CONNECTING,
      EVENTS.CONNECTED,
      EVENTS.DISCONNECTED,
      EVENTS.MESSAGE_RECEIVED,
      EVENTS.MESSAGE_UPDATED,
      EVENTS.SESSION_READY,
      EVENTS.FULL_HISTORY_LOADED,
      EVENTS.ERROR
    ];

    eventTypes.forEach(eventType => {
      session.on(eventType, (data) => {
        // Add gateway context to event data
        const eventData = {
          ...data,
          gateway: this,
          totalSessions: this.sessions.size
        };

        // Emit from gateway
        this.emit(eventType, eventData);

        // Call global listeners if any
        const globalListener = this.globalListeners.get(eventType);
        if (globalListener) {
          try {
            globalListener(eventData);
          } catch (error) {
            console.error(`❌ Error in global listener for ${eventType}:`, error);
          }
        }
      });
    });
  }

  /**
   * Stop a session
   * @param {string} sessionId - Session ID
   * @returns {Promise<boolean>} Success status
   */
  async stopSession(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session) {
        throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
      }

      console.log(`🛑 Stopping session: ${sessionId}`);

      // Stop the session
      const success = await session.stop();

      // Remove from collections
      this.sessions.delete(sessionId);
      this.messengers.delete(sessionId);

      // Remove all event listeners
      session.removeAllListeners();

      console.log(`✅ Session ${sessionId} stopped successfully`);

      return success;

    } catch (error) {
      console.error(`❌ Error stopping session ${sessionId}:`, error);
      return false;
    }
  }

  /**
   * Delete a session
   * @param {string} sessionId - Session ID
   * @returns {Promise<boolean>} Success status
   */
  async deleteSession(sessionId) {
    try {
      // Stop session first
      await this.stopSession(sessionId);

      // Delete session data
      const session = new WhatsAppSession(sessionId, {
        sessionFolder: this.options.sessionFolder
      });

      const success = await session.delete();

      if (success) {
        console.log(`🗑️ Session ${sessionId} deleted successfully`);
      }

      return success;

    } catch (error) {
      console.error(`❌ Error deleting session ${sessionId}:`, error);
      return false;
    }
  }

  /**
   * Get session by ID
   * @param {string} sessionId - Session ID
   * @returns {WhatsAppSession|null} Session instance
   */
  getSession(sessionId) {
    return this.sessions.get(sessionId) || null;
  }

  /**
   * Get messenger for session
   * @param {string} sessionId - Session ID
   * @returns {Messenger|null} Messenger instance
   */
  getMessenger(sessionId) {
    return this.messengers.get(sessionId) || null;
  }

  /**
   * Get user queries for session
   * @param {string} sessionId - Session ID
   * @returns {UserQueries|null} UserQueries instance
   */
  getUserQueries(sessionId) {
    return this.userQueries.get(sessionId) || null;
  }

  /**
   * Get all session IDs
   * @returns {Array} Array of session IDs
   */
  getAllSessionIds() {
    return Array.from(this.sessions.keys());
  }

  /**
   * Get all sessions info
   * @returns {Object} Sessions information
   */
  getAllSessions() {
    const sessions = {};

    this.sessions.forEach((session, sessionId) => {
      sessions[sessionId] = {
        status: session.getStatus(),
        qrAvailable: session.getQRCode() !== null,
        connected: session.isConnected()
      };
    });

    return sessions;
  }

  /**
   * Get connected sessions
   * @returns {Array} Array of connected session IDs
   */
  getConnectedSessions() {
    const connected = [];

    this.sessions.forEach((session, sessionId) => {
      if (session.isConnected()) {
        connected.push(sessionId);
      }
    });

    return connected;
  }

  /**
   * Get QR code for session
   * @param {string} sessionId - Session ID
   * @returns {string|null} QR code string
   */
  getQRCode(sessionId) {
    const session = this.sessions.get(sessionId);
    return session ? session.getQRCode() : null;
  }

  /**
   * Get pairing code for session
   * @param {string} sessionId - Session ID
   * @returns {string|null} Pairing code string
   */
  getPairingCode(sessionId) {
    const session = this.sessions.get(sessionId);
    return session ? session.getPairingCode() : null;
  }

  /**
   * Request pairing code for session
   * @param {string} sessionId - Session ID
   * @param {string} phoneNumber - Phone number in international format
   * @returns {Promise<string>} Pairing code
   */
  async requestPairingCode(sessionId, phoneNumber) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await session.requestPairingCode(phoneNumber);
  }

  /**
   * Sync chat history for a session
   * @param {string} sessionId - Session ID
   * @param {number} limit - Maximum messages to sync
   * @returns {Promise<Object>} Sync result
   */
  async syncChatHistory(sessionId, limit = 1000) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await session.syncChatHistory(limit);
  }

  /**
   * Sync specific chat history
   * @param {string} sessionId - Session ID
   * @param {string} chatId - Chat ID to sync
   * @param {number} limit - Maximum messages to sync
   * @returns {Promise<Array>} Messages array
   */
  async syncSpecificChatHistory(sessionId, chatId, limit = 100) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await session.syncSpecificChatHistory(chatId, limit);
  }

  /**
   * Get cached group metadata
   * @param {string} sessionId - Session ID
   * @param {string} groupId - Group ID
   * @returns {Object|null} Cached metadata or null
   */
  getGroupMetadata(sessionId, groupId) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return session.groupMetadataCache.get(groupId);
  }

  /**
   * Refresh group metadata cache
   * @param {string} sessionId - Session ID
   * @param {string} groupId - Group ID
   * @returns {Promise<Object>} Fresh metadata
   */
  async refreshGroupMetadata(sessionId, groupId) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await session.groupMetadataCache.refreshGroupMetadata(session, groupId);
  }

  /**
   * Find groups with criteria
   * @param {string} sessionId - Session ID
   * @param {Object} criteria - Filter criteria
   * @returns {Array} Matching groups
   */
  findGroups(sessionId, criteria = {}) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return session.groupMetadataCache.findGroups(criteria);
  }

  /**
   * Get group cache statistics
   * @param {string} sessionId - Session ID
   * @returns {Object} Cache statistics
   */
  getGroupCacheStats(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return session.groupMetadataCache.getStats();
  }

  /**
   * Clear group metadata cache
   * @param {string} sessionId - Session ID
   */
  clearGroupCache(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    session.groupMetadataCache.clear();
  }

  /**
   * Get message store statistics
   * @param {string} sessionId - Session ID
   * @returns {Object} Message store statistics
   */
  getMessageStoreStats(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return session.getMessageStoreStats();
  }

  /**
   * Get messages from chat
   * @param {string} sessionId - Session ID
   * @param {string} jid - Chat JID
   * @param {number} limit - Maximum messages to return
   * @returns {Array} Array of messages
   */
  getMessagesFromChat(sessionId, jid, limit = 100) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return session.getMessagesFromChat(jid, limit);
  }

  /**
   * Get poll messages from chat
   * @param {string} sessionId - Session ID
   * @param {string} jid - Chat JID
   * @returns {Array} Array of poll messages
   */
  getPollMessagesFromChat(sessionId, jid) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return session.getPollMessagesFromChat(jid);
  }

  /**
   * Clear message store
   * @param {string} sessionId - Session ID
   */
  clearMessageStore(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    session.clearMessageStore();
  }

  /**
   * Export message store
   * @param {string} sessionId - Session ID
   * @returns {Object} Message store data
   */
  exportMessageStore(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return session.exportMessageStore();
  }

  /**
   * Import message store
   * @param {string} sessionId - Session ID
   * @param {Object} data - Message store data to import
   */
  importMessageStore(sessionId, data) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    session.importMessageStore(data);
  }

  /**
   * Read messages
   * @param {string} sessionId - Session ID
   * @param {Array} messageKeys - Array of message keys to mark as read
   * @returns {Promise<Object>} Read result
   */
  async readMessages(sessionId, messageKeys) {
    const messenger = this.getMessenger(sessionId);
    if (!messenger) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await messenger.readMessages(messageKeys);
  }

  /**
   * Send presence update
   * @param {string} sessionId - Session ID
   * @param {string} jid - WhatsApp JID
   * @param {string} presence - Presence type ('composing', 'available', 'unavailable', 'recording', 'paused')
   * @returns {Promise<Object>} Presence update result
   */
  async sendPresence(sessionId, jid, presence = 'composing') {
    const messenger = this.getMessenger(sessionId);
    if (!messenger) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    switch (presence) {
      case 'composing':
        return await messenger.sendPresence(jid, true);
      case 'paused':
        return await messenger.sendPresence(jid, false);
      case 'available':
        return await messenger.sendAvailablePresence(jid);
      case 'unavailable':
        return await messenger.sendUnavailablePresence(jid);
      case 'recording':
        return await messenger.sendRecordingPresence(jid);
      default:
        throw new Error(`Invalid presence type: ${presence}`);
    }
  }

  /**
   * Send typing indicator
   * @param {string} sessionId - Session ID
   * @param {string} jid - WhatsApp JID
   * @returns {Promise<Object>} Typing result
   */
  async sendTyping(sessionId, jid) {
    const messenger = this.getMessenger(sessionId);
    if (!messenger) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await messenger.sendPresence(jid, true);
  }

  /**
   * Send stopped typing indicator
   * @param {string} sessionId - Session ID
   * @param {string} jid - WhatsApp JID
   * @returns {Promise<Object>} Stopped typing result
   */
  async sendStoppedTyping(sessionId, jid) {
    const messenger = this.getMessenger(sessionId);
    if (!messenger) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await messenger.sendPresence(jid, false);
  }

  /**
   * Send available presence (online)
   * @param {string} sessionId - Session ID
   * @param {string} jid - WhatsApp JID
   * @returns {Promise<Object>} Available presence result
   */
  async sendAvailable(sessionId, jid) {
    const messenger = this.getMessenger(sessionId);
    if (!messenger) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await messenger.sendAvailablePresence(jid);
  }

  /**
   * Send unavailable presence (offline)
   * @param {string} sessionId - Session ID
   * @param {string} jid - WhatsApp JID
   * @returns {Promise<Object>} Unavailable presence result
   */
  async sendUnavailable(sessionId, jid) {
    const messenger = this.getMessenger(sessionId);
    if (!messenger) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await messenger.sendUnavailablePresence(jid);
  }

  /**
   * Send recording presence
   * @param {string} sessionId - Session ID
   * @param {string} jid - WhatsApp JID
   * @returns {Promise<Object>} Recording presence result
   */
  async sendRecording(sessionId, jid) {
    const messenger = this.getMessenger(sessionId);
    if (!messenger) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await messenger.sendRecordingPresence(jid);
  }

  /**
   * Check if ID exists in WhatsApp
   * @param {string} sessionId - Session ID
   * @param {string} jid - WhatsApp JID to check
   * @returns {Promise<Object>} Check result
   */
  async checkIdExists(sessionId, jid) {
    const userQueries = this.getUserQueries(sessionId);
    if (!userQueries) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await userQueries.checkIdExists(jid);
  }

  /**
   * Fetch profile picture URL
   * @param {string} sessionId - Session ID
   * @param {string} jid - WhatsApp JID
   * @param {string} type - 'preview' for low res, 'image' for high res
   * @returns {Promise<Object>} Profile picture info
   */
  async fetchProfilePicture(sessionId, jid, type = 'preview') {
    const userQueries = this.getUserQueries(sessionId);
    if (!userQueries) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await userQueries.fetchProfilePicture(jid, type);
  }

  /**
   * Fetch user status
   * @param {string} sessionId - Session ID
   * @param {string} jid - WhatsApp JID
   * @returns {Promise<Object>} Status info
   */
  async fetchStatus(sessionId, jid) {
    const userQueries = this.getUserQueries(sessionId);
    if (!userQueries) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await userQueries.fetchStatus(jid);
  }

  /**
   * Fetch business profile
   * @param {string} sessionId - Session ID
   * @param {string} jid - WhatsApp JID
   * @returns {Promise<Object>} Business profile info
   */
  async fetchBusinessProfile(sessionId, jid) {
    const userQueries = this.getUserQueries(sessionId);
    if (!userQueries) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await userQueries.fetchBusinessProfile(jid);
  }

  /**
   * Fetch complete user information
   * @param {string} sessionId - Session ID
   * @param {string} jid - WhatsApp JID
   * @param {Object} options - Options for what to fetch
   * @returns {Promise<Object>} Complete user info
   */
  async fetchUserInfo(sessionId, jid, options = {}) {
    const userQueries = this.getUserQueries(sessionId);
    if (!userQueries) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await userQueries.fetchUserInfo(jid, options);
  }

  /**
   * Subscribe to presence updates
   * @param {string} sessionId - Session ID
   * @param {string} jid - WhatsApp JID
   * @returns {Promise<Object>} Subscribe result
   */
  async subscribePresence(sessionId, jid) {
    const userQueries = this.getUserQueries(sessionId);
    if (!userQueries) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await userQueries.subscribePresence(jid);
  }

  /**
   * Block a user
   * @param {string} sessionId - Session ID
   * @param {string} jid - WhatsApp JID to block
   * @returns {Promise<Object>} Block result
   */
  async blockUser(sessionId, jid) {
    const userQueries = this.getUserQueries(sessionId);
    if (!userQueries) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await userQueries.blockUser(jid);
  }

  /**
   * Unblock a user
   * @param {string} sessionId - Session ID
   * @param {string} jid - WhatsApp JID to unblock
   * @returns {Promise<Object>} Unblock result
   */
  async unblockUser(sessionId, jid) {
    const userQueries = this.getUserQueries(sessionId);
    if (!userQueries) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await userQueries.unblockUser(jid);
  }

  /**
   * Get blocklist
   * @param {string} sessionId - Session ID
   * @returns {Promise<Object>} Blocklist result
   */
  async getBlocklist(sessionId) {
    const userQueries = this.getUserQueries(sessionId);
    if (!userQueries) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await userQueries.getBlocklist();
  }

  /**
   * Update profile name
   * @param {string} sessionId - Session ID
   * @param {string} name - New profile name
   * @returns {Promise<Object>} Update result
   */
  async updateProfileName(sessionId, name) {
    const userQueries = this.getUserQueries(sessionId);
    if (!userQueries) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await userQueries.updateProfileName(name);
  }

  /**
   * Update profile status
   * @param {string} sessionId - Session ID
   * @param {string} status - New profile status
   * @returns {Promise<Object>} Update result
   */
  async updateProfileStatus(sessionId, status) {
    const userQueries = this.getUserQueries(sessionId);
    if (!userQueries) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await userQueries.updateProfileStatus(status);
  }

  /**
   * Update profile picture
   * @param {string} sessionId - Session ID
   * @param {string} imagePath - Path to new profile picture
   * @returns {Promise<Object>} Update result
   */
  async updateProfilePicture(sessionId, imagePath) {
    const userQueries = this.getUserQueries(sessionId);
    if (!userQueries) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await userQueries.updateProfilePicture(imagePath);
  }

  /**
   * Remove profile picture
   * @param {string} sessionId - Session ID
   * @returns {Promise<Object>} Remove result
   */
  async removeProfilePicture(sessionId) {
    const userQueries = this.getUserQueries(sessionId);
    if (!userQueries) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    return await userQueries.removeProfilePicture();
  }

  /**
   * Send message using a specific session
   * @param {string} sessionId - Session ID
   * @param {string} jid - WhatsApp JID
   * @param {string|Object} content - Message content
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} Send result
   */
  async sendMessage(sessionId, jid, content, options = {}) {
    const messenger = this.getMessenger(sessionId);
    if (!messenger) {
      throw new Error(ERRORS.SESSION_NOT_FOUND(sessionId));
    }

    // Determine message type and send accordingly
    if (typeof content === 'string') {
      return await messenger.sendText(jid, content, options);
    } else if (content.type) {
      switch (content.type) {
        case 'image':
          return await messenger.sendImage(jid, content.image, content.caption, options);
        case 'video':
          return await messenger.sendVideo(jid, content.video, content.caption, options);
        case 'document':
          return await messenger.sendDocument(jid, content.document, content.filename, options);
        case 'audio':
          return await messenger.sendAudio(jid, content.audio, options);
        case 'location':
          return await messenger.sendLocation(jid, content.latitude, content.longitude, content.name, content.address, options);
        case 'contact':
          return await messenger.sendContact(jid, content.contacts, options);
        case 'buttons':
          return await messenger.sendButtons(jid, content.text, content.buttons, content.footer, options);
        case 'list':
          return await messenger.sendList(jid, content.text, content.buttonText, content.sections, content.footer, options);
        default:
          throw new Error(`Unsupported message type: ${content.type}`);
      }
    } else {
      throw new Error('Invalid message content format');
    }
  }

  /**
   * Send message to any available connected session
   * @param {string} jid - WhatsApp JID
   * @param {string|Object} content - Message content
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} Send result
   */
  async sendMessageToAnySession(jid, content, options = {}) {
    const connectedSessions = this.getConnectedSessions();

    if (connectedSessions.length === 0) {
      throw new Error('No connected sessions available');
    }

    // Use the first available connected session
    const sessionId = connectedSessions[0];
    return await this.sendMessage(sessionId, jid, content, options);
  }

  /**
   * Set global event listener
   * @param {string} eventType - Event type
   * @param {Function} listener - Event listener function
   */
  setGlobalListener(eventType, listener) {
    this.globalListeners.set(eventType, listener);
  }

  /**
   * Remove global event listener
   * @param {string} eventType - Event type
   */
  removeGlobalListener(eventType) {
    this.globalListeners.delete(eventType);
  }

  /**
   * Clear all global listeners
   */
  clearGlobalListeners() {
    this.globalListeners.clear();
  }

  /**
   * Get gateway statistics
   * @returns {Object} Statistics
   */
  getStatistics() {
    const stats = {
      totalSessions: this.sessions.size,
      connectedSessions: 0,
      disconnectedSessions: 0,
      qrSessions: 0,
      errorSessions: 0,
      sessions: {}
    };

    this.sessions.forEach((session, sessionId) => {
      const status = session.getStatus();

      switch (status) {
        case SESSION_STATUS.CONNECTED:
          stats.connectedSessions++;
          break;
        case SESSION_STATUS.DISCONNECTED:
          stats.disconnectedSessions++;
          break;
        case SESSION_STATUS.QR:
          stats.qrSessions++;
          break;
        case SESSION_STATUS.ERROR:
          stats.errorSessions++;
          break;
      }

      stats.sessions[sessionId] = {
        status: status,
        qrAvailable: session.getQRCode() !== null,
        connected: session.isConnected()
      };
    });

    return stats;
  }

  /**
   * Cleanup disconnected sessions
   * @returns {number} Number of sessions cleaned up
   */
  cleanupDisconnectedSessions() {
    let cleanedCount = 0;
    const sessionsToClean = [];

    this.sessions.forEach((session, sessionId) => {
      if (session.getStatus() === SESSION_STATUS.DISCONNECTED) {
        sessionsToClean.push(sessionId);
      }
    });

    sessionsToClean.forEach(sessionId => {
      try {
        this.sessions.delete(sessionId);
        this.messengers.delete(sessionId);
        cleanedCount++;
        console.log(`🧹 Cleaned up disconnected session: ${sessionId}`);
      } catch (error) {
        console.error(`❌ Error cleaning up session ${sessionId}:`, error);
      }
    });

    return cleanedCount;
  }

  /**
   * Start cleanup timer
   */
  startCleanupTimer() {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }

    this.cleanupTimer = setInterval(() => {
      try {
        const cleaned = this.cleanupDisconnectedSessions();
        if (cleaned > 0) {
          console.log(`🧹 Cleanup completed: ${cleaned} sessions removed`);
        }
      } catch (error) {
        console.error('❌ Error during cleanup:', error);
      }
    }, this.options.cleanupInterval);
  }

  /**
   * Stop cleanup timer
   */
  stopCleanupTimer() {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  /**
   * Shutdown gateway
   */
  async shutdown() {
    console.log('🛑 Shutting down Baileys Gateway...');

    // Stop cleanup timer
    this.stopCleanupTimer();

    // Stop all sessions
    const stopPromises = Array.from(this.sessions.keys()).map(async (sessionId) => {
      try {
        await this.stopSession(sessionId);
      } catch (error) {
        console.error(`❌ Error stopping session ${sessionId}:`, error);
      }
    });

    await Promise.allSettled(stopPromises);

    // Clear all listeners
    this.clearGlobalListeners();
    this.removeAllListeners();

    console.log('✅ Baileys Gateway shutdown complete');
  }

  /**
   * Export gateway configuration
   * @returns {Object} Configuration
   */
  exportConfig() {
    return {
      options: this.options,
      statistics: this.getStatistics(),
      sessions: this.getAllSessions(),
      timestamp: new Date().toISOString()
    };
  }
}