import fs from 'fs';
import path from 'path';
import { CONFIG, ERRORS } from './Constants.js';

/**
 * Utility functions for Baileys Gateway
 */
export class Utils {
  /**
   * Format phone number to WhatsApp JID
   * @param {string} number - Phone number (with or without country code)
   * @param {string} defaultCountryCode - Default country code (e.g., '62')
   * @returns {string} WhatsApp JID
   */
  static formatPhoneNumber(number, defaultCountryCode = '62') {
    // Remove all non-digit characters
    let cleanNumber = number.replace(/\D/g, '');

    // Remove leading zeros
    if (cleanNumber.startsWith('0')) {
      cleanNumber = cleanNumber.substring(1);
    }

    // Add country code if not present
    if (!cleanNumber.startsWith(defaultCountryCode) && cleanNumber.length <= 15) {
      cleanNumber = defaultCountryCode + cleanNumber;
    }

    // Return WhatsApp JID format
    return `${cleanNumber}@s.whatsapp.net`;
  }

  /**
   * Extract phone number from WhatsApp JID
   * @param {string} jid - WhatsApp JID
   * @returns {string} Phone number
   */
  static extractPhoneNumber(jid) {
    if (jid.includes('@')) {
      return jid.split('@')[0];
    }
    return jid;
  }

  /**
   * Check if JID is a group
   * @param {string} jid - WhatsApp JID
   * @returns {boolean} True if it's a group
   */
  static isGroupJid(jid) {
    return jid.includes('@g.us');
  }

  /**
   * Check if JID is a broadcast
   * @param {string} jid - WhatsApp JID
   * @returns {boolean} True if it's a broadcast
   */
  static isBroadcastJid(jid) {
    return jid.includes('@broadcast');
  }

  /**
   * Generate random session ID
   * @param {string} prefix - Session ID prefix
   * @returns {string} Random session ID
   */
  static generateSessionId(prefix = 'session') {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `${prefix}_${timestamp}_${random}`;
  }

  /**
   * Validate session ID format
   * @param {string} sessionId - Session ID to validate
   * @returns {boolean} True if valid
   */
  static validateSessionId(sessionId) {
    if (!sessionId || typeof sessionId !== 'string') {
      return false;
    }

    // Check for valid characters (alphanumeric, underscore, hyphen)
    const validPattern = /^[a-zA-Z0-9_-]+$/;
    return validPattern.test(sessionId) && sessionId.length <= 50;
  }

  /**
   * Parse message type from Baileys message object
   * @param {Object} message - Baileys message object
   * @returns {string} Message type
   */
  static getMessageType(message) {
    if (!message || !message.message) {
      return 'unknown';
    }

    const msg = message.message;

    if (msg.conversation) return 'text';
    if (msg.extendedTextMessage) return 'extended_text';
    if (msg.imageMessage) return 'image';
    if (msg.videoMessage) return 'video';
    if (msg.audioMessage) return 'audio';
    if (msg.documentMessage) return 'document';
    if (msg.stickerMessage) return 'sticker';
    if (msg.locationMessage) return 'location';
    if (msg.contactMessage) return 'contact';
    if (msg.contactsArrayMessage) return 'contacts';
    if (msg.liveLocationMessage) return 'live_location';
    if (msg.listMessage) return 'list';
    if (msg.listResponseMessage) return 'list_response';
    if (msg.buttonsMessage) return 'buttons';
    if (msg.buttonsResponseMessage) return 'buttons_response';
    if (msg.templateMessage) return 'template';
    if (msg.productMessage) return 'product';
    if (msg.orderMessage) return 'order';
    if (msg.paymentMessage) return 'payment';
    if (msg.call) return 'call';
    if (msg.protocolMessage) return 'protocol';
    if (msg.pollCreationMessage) return 'poll';
    if (msg.pollUpdateMessage) return 'poll_update';
    if (msg.reactionMessage) return 'reaction';
    if (msg.groupInviteMessage) return 'group_invite';

    return 'unknown';
  }

  /**
   * Extract text content from message
   * @param {Object} message - Baileys message object
   * @returns {string} Text content
   */
  static extractText(message) {
    if (!message || !message.message) {
      return '';
    }

    const msg = message.message;

    if (msg.conversation) return msg.conversation;
    if (msg.extendedTextMessage?.text) return msg.extendedTextMessage.text;
    if (msg.imageMessage?.caption) return msg.imageMessage.caption;
    if (msg.videoMessage?.caption) return msg.videoMessage.caption;
    if (msg.documentMessage?.caption) return msg.documentMessage.caption;
    if (msg.locationMessage?.name) return msg.locationMessage.name;
    if (msg.contactMessage?.displayName) return msg.contactMessage.displayName;
    if (msg.listMessage?.description) return msg.listMessage.description;
    if (msg.buttonsMessage?.contentText) return msg.buttonsMessage.contentText;

    return '';
  }

  /**
   * Extract media info from message
   * @param {Object} message - Baileys message object
   * @returns {Object} Media information
   */
  static extractMediaInfo(message) {
    if (!message || !message.message) {
      return null;
    }

    const msg = message.message;
    const messageType = this.getMessageType(message);

    let mediaInfo = null;

    switch (messageType) {
      case 'image':
        mediaInfo = {
          type: 'image',
          caption: msg.imageMessage?.caption || '',
          url: msg.imageMessage?.url || '',
          mimetype: msg.imageMessage?.mimetype || '',
          filesize: msg.imageMessage?.fileLength || 0,
          height: msg.imageMessage?.height || 0,
          width: msg.imageMessage?.width || 0
        };
        break;

      case 'video':
        mediaInfo = {
          type: 'video',
          caption: msg.videoMessage?.caption || '',
          url: msg.videoMessage?.url || '',
          mimetype: msg.videoMessage?.mimetype || '',
          filesize: msg.videoMessage?.fileLength || 0,
          duration: msg.videoMessage?.seconds || 0
        };
        break;

      case 'audio':
        mediaInfo = {
          type: 'audio',
          url: msg.audioMessage?.url || '',
          mimetype: msg.audioMessage?.mimetype || '',
          filesize: msg.audioMessage?.fileLength || 0,
          duration: msg.audioMessage?.seconds || 0
        };
        break;

      case 'document':
        mediaInfo = {
          type: 'document',
          filename: msg.documentMessage?.fileName || '',
          caption: msg.documentMessage?.caption || '',
          url: msg.documentMessage?.url || '',
          mimetype: msg.documentMessage?.mimetype || '',
          filesize: msg.documentMessage?.fileLength || 0,
          pageCount: msg.documentMessage?.pageCount || 0
        };
        break;

      case 'sticker':
        mediaInfo = {
          type: 'sticker',
          url: msg.stickerMessage?.url || '',
          mimetype: msg.stickerMessage?.mimetype || '',
          filesize: msg.stickerMessage?.fileLength || 0,
          isAnimated: msg.stickerMessage?.isAnimated || false
        };
        break;
    }

    return mediaInfo;
  }

  /**
   * Create session directory if it doesn't exist
   * @param {string} sessionPath - Session directory path
   */
  static ensureSessionDirectory(sessionPath) {
    const dir = path.dirname(sessionPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  /**
   * Check if session data exists
   * @param {string} sessionId - Session ID
   * @param {string} sessionFolder - Session folder path
   * @returns {boolean} True if session data exists
   */
  static sessionDataExists(sessionId, sessionFolder = CONFIG.SESSION_FOLDER) {
    const sessionPath = path.resolve(sessionFolder, sessionId + CONFIG.CREDENTIALS_SUFFIX);
    return fs.existsSync(sessionPath) && fs.readdirSync(sessionPath).length > 0;
  }

  /**
   * Get all existing session IDs
   * @param {string} sessionFolder - Session folder path
   * @returns {Array} Array of session IDs
   */
  static getExistingSessions(sessionFolder = CONFIG.SESSION_FOLDER) {
    try {
      if (!fs.existsSync(sessionFolder)) {
        return [];
      }

      const directories = fs.readdirSync(sessionFolder, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name);

      // Extract session IDs from directory names
      return directories
        .filter(dir => dir.endsWith(CONFIG.CREDENTIALS_SUFFIX))
        .map(dir => dir.replace(CONFIG.CREDENTIALS_SUFFIX, ''));

    } catch (error) {
      console.error('Error getting existing sessions:', error);
      return [];
    }
  }

  /**
   * Clean up old session data
   * @param {string} sessionFolder - Session folder path
   * @param {number} maxAge - Maximum age in milliseconds
   * @returns {number} Number of sessions cleaned up
   */
  static cleanupOldSessions(sessionFolder = CONFIG.SESSION_FOLDER, maxAge = 7 * 24 * 60 * 60 * 1000) {
    try {
      if (!fs.existsSync(sessionFolder)) {
        return 0;
      }

      const directories = fs.readdirSync(sessionFolder, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory());

      let cleanedCount = 0;
      const now = Date.now();

      directories.forEach(dirent => {
        const dirPath = path.join(sessionFolder, dirent.name);
        const stats = fs.statSync(dirPath);

        if (now - stats.mtime.getTime() > maxAge) {
          fs.rmSync(dirPath, { force: true, recursive: true });
          cleanedCount++;
          console.log(`🗑️ Cleaned up old session: ${dirent.name}`);
        }
      });

      return cleanedCount;

    } catch (error) {
      console.error('Error cleaning up old sessions:', error);
      return 0;
    }
  }

  /**
   * Validate message parameters
   * @param {Object} params - Parameters to validate
   * @param {Array} requiredFields - Required fields
   * @throws {Error} If validation fails
   */
  static validateParams(params, requiredFields) {
    const missingFields = requiredFields.filter(field => !params[field]);

    if (missingFields.length > 0) {
      throw new Error(ERRORS.INVALID_PARAMETERS(missingFields));
    }
  }

  /**
   * Delay execution
   * @param {number} ms - Milliseconds to delay
   * @returns {Promise} Promise that resolves after delay
   */
  static delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Retry function with exponential backoff
   * @param {Function} fn - Function to retry
   * @param {number} maxRetries - Maximum number of retries
   * @param {number} baseDelay - Base delay in milliseconds
   * @returns {Promise} Promise that resolves when function succeeds
   */
  static async retry(fn, maxRetries = 3, baseDelay = 1000) {
    let lastError;

    for (let i = 0; i <= maxRetries; i++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;

        if (i === maxRetries) {
          break;
        }

        const delay = baseDelay * Math.pow(2, i);
        console.log(`⚠️ Retry ${i + 1}/${maxRetries} in ${delay}ms...`);
        await this.delay(delay);
      }
    }

    throw lastError;
  }

  /**
   * Format timestamp to readable string
   * @param {number|string|Date} timestamp - Timestamp
   * @param {string} locale - Locale for formatting
   * @returns {string} Formatted timestamp
   */
  static formatTimestamp(timestamp, locale = 'en-US') {
    const date = new Date(timestamp);
    return date.toLocaleString(locale);
  }

  /**
   * Generate unique ID
   * @returns {string} Unique ID
   */
  static generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substring(2);
  }

  /**
   * Sanitize string for file names
   * @param {string} str - String to sanitize
   * @returns {string} Sanitized string
   */
  static sanitizeForFileName(str) {
    return str.replace(/[^a-zA-Z0-9.-]/g, '_').substring(0, 100);
  }

  /**
   * Format bytes to human readable size
   * @param {number} bytes - Bytes to format
   * @returns {string} Formatted size
   */
  static formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Check if string is valid JSON
   * @param {string} str - String to check
   * @returns {boolean} True if valid JSON
   */
  static isValidJSON(str) {
    try {
      JSON.parse(str);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Deep merge objects
   * @param {Object} target - Target object
   * @param {Object} source - Source object
   * @returns {Object} Merged object
   */
  static deepMerge(target, source) {
    const result = { ...target };

    for (const key in source) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        result[key] = this.deepMerge(result[key] || {}, source[key]);
      } else {
        result[key] = source[key];
      }
    }

    return result;
  }

  /**
   * Debounce function
   * @param {Function} func - Function to debounce
   * @param {number} wait - Wait time in milliseconds
   * @returns {Function} Debounced function
   */
  static debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }
}