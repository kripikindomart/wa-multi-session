import { CONFIG } from './Constants.js';

/**
 * In-memory message store for improving retry system and poll vote decryption
 * Implements a simple store interface as required by Baileys
 */
export class MessageStore {
  constructor(options = {}) {
    this.messages = new Map();
    this.maxSize = options.maxSize || 10000;
    this.cleanupInterval = options.cleanupInterval || 60000; // 1 minute
    this.messageExpiry = options.messageExpiry || 7 * 24 * 60 * 60 * 1000; // 7 days

    // Start cleanup timer
    this.startCleanupTimer();
  }

  /**
   * Add or update a message in the store
   * @param {Object} message - WhatsApp message object
   */
  set(message) {
    if (!message || !message.key || !message.key.id) {
      return;
    }

    const key = this.getMessageKey(message.key);
    const messageData = {
      ...message,
      storedAt: Date.now(),
      lastAccessed: Date.now()
    };

    this.messages.set(key, messageData);

    // Clean up if store is too large
    if (this.messages.size > this.maxSize) {
      this.cleanupOldestMessages();
    }
  }

  /**
   * Get a message from the store
   * @param {Object} key - Message key object
   * @returns {Object|null} Message object or null
   */
  get(key) {
    if (!key || !key.id) {
      return null;
    }

    const messageKey = this.getMessageKey(key);
    const message = this.messages.get(messageKey);

    if (message) {
      // Update last accessed time
      message.lastAccessed = Date.now();
      return message;
    }

    return null;
  }

  /**
   * Check if message exists in store
   * @param {Object} key - Message key object
   * @returns {boolean} True if message exists
   */
  has(key) {
    if (!key || !key.id) {
      return false;
    }

    return this.messages.has(this.getMessageKey(key));
  }

  /**
   * Remove a message from the store
   * @param {Object} key - Message key object
   */
  delete(key) {
    if (!key || !key.id) {
      return;
    }

    this.messages.delete(this.getMessageKey(key));
  }

  /**
   * Get all messages from a specific chat
   * @param {string} jid - Chat JID
   * @param {number} limit - Maximum number of messages to return
   * @returns {Array} Array of messages
   */
  getMessagesFromChat(jid, limit = 100) {
    const messages = Array.from(this.messages.values())
      .filter(msg => msg.key.remoteJid === jid)
      .sort((a, b) => (b.messageTimestamp || 0) - (a.messageTimestamp || 0))
      .slice(0, limit);

    return messages;
  }

  /**
   * Get all poll messages from a specific chat
   * @param {string} jid - Chat JID
   * @returns {Array} Array of poll messages
   */
  getPollMessagesFromChat(jid) {
    return Array.from(this.messages.values())
      .filter(msg =>
        msg.key.remoteJid === jid &&
        msg.message &&
        msg.message.pollCreationMessage
      )
      .sort((a, b) => (b.messageTimestamp || 0) - (a.messageTimestamp || 0));
  }

  /**
   * Get poll creation message by key
   * @param {Object} key - Poll message key
   * @returns {Object|null} Poll creation message
   */
  getPollCreationMessage(key) {
    const message = this.get(key);
    if (message && message.message && message.message.pollCreationMessage) {
      return message;
    }
    return null;
  }

  /**
   * Clear all messages
   */
  clear() {
    this.messages.clear();
  }

  /**
   * Get store statistics
   * @returns {Object} Store statistics
   */
  getStats() {
    const now = Date.now();
    const messages = Array.from(this.messages.values());

    return {
      totalMessages: this.messages.size,
      maxSize: this.maxSize,
      expiredMessages: messages.filter(msg => now - msg.storedAt > this.messageExpiry).length,
      memoryUsage: JSON.stringify(Object.fromEntries(this.messages)).length,
      oldestMessage: messages.length > 0 ? Math.min(...messages.map(msg => msg.storedAt)) : null,
      newestMessage: messages.length > 0 ? Math.max(...messages.map(msg => msg.storedAt)) : null,
      chatsCount: new Set(messages.map(msg => msg.key.remoteJid)).size
    };
  }

  /**
   * Export all messages
   * @returns {Object} All messages
   */
  export() {
    return {
      messages: Object.fromEntries(this.messages),
      stats: this.getStats(),
      exportedAt: new Date().toISOString()
    };
  }

  /**
   * Import messages
   * @param {Object} data - Data to import
   */
  import(data) {
    if (data.messages) {
      this.clear();
      Object.entries(data.messages).forEach(([key, message]) => {
        // Only import non-expired messages
        const now = Date.now();
        if (now - message.storedAt <= this.messageExpiry) {
          this.messages.set(key, message);
        }
      });
    }
  }

  /**
   * Generate a unique key for storing messages
   * @param {Object} key - Message key object
   * @returns {string} Unique string key
   */
  getMessageKey(key) {
    return `${key.remoteJid}_${key.id}_${key.fromMe ? 'me' : 'them'}`;
  }

  /**
   * Clean up old messages
   */
  cleanupOldMessages() {
    const now = Date.now();
    const keysToDelete = [];

    for (const [key, message] of this.messages) {
      if (now - message.storedAt > this.messageExpiry) {
        keysToDelete.push(key);
      }
    }

    keysToDelete.forEach(key => this.messages.delete(key));

    if (keysToDelete.length > 0) {
      console.log(`🧹 Cleaned up ${keysToDelete.length} expired messages from store`);
    }
  }

  /**
   * Clean up oldest messages when store is full
   */
  cleanupOldestMessages() {
    const messages = Array.from(this.messages.entries())
      .sort((a, b) => a[1].storedAt - b[1].storedAt);

    const toRemove = messages.slice(0, this.messages.size - this.maxSize);
    toRemove.forEach(([key]) => this.messages.delete(key));

    if (toRemove.length > 0) {
      console.log(`🧹 Removed ${toRemove.length} oldest messages from store`);
    }
  }

  /**
   * Start cleanup timer
   */
  startCleanupTimer() {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }

    this.cleanupTimer = setInterval(() => {
      this.cleanupOldMessages();
    }, this.cleanupInterval);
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
   * Destroy the store and clean up resources
   */
  destroy() {
    this.stopCleanupTimer();
    this.clear();
  }
}