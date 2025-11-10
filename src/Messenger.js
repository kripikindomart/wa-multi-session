import { ERRORS } from './Constants.js';

/**
 * WhatsApp Messenger Class
 * Handles sending messages and media
 */
export class Messenger {
  constructor(session) {
    this.session = session;
  }

  /**
   * Check if session is ready for sending messages
   */
  checkSessionReady() {
    if (!this.session || !this.session.isConnected()) {
      throw new Error(ERRORS.SESSION_NOT_CONNECTED(this.session?.sessionId || 'unknown'));
    }
  }

  /**
   * Send text message
   * @param {string} jid - WhatsApp JID (e.g., '628123456789@s.whatsapp.net')
   * @param {string} text - Message text
   * @param {Object} options - Additional options
   */
  async sendText(jid, text, options = {}) {
    this.checkSessionReady();

    try {
      const message = {
        text: text,
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);

      console.log(`📤 Text message sent via ${this.session.sessionId} to ${jid}: ${text}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        text: text,
        messageId: result.key.id,
        timestamp: new Date().toISOString(),
        result
      };

    } catch (error) {
      console.error(`❌ Failed to send text message via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Send image message
   * @param {string} jid - WhatsApp JID
   * @param {string|Buffer} image - Image path, URL, or buffer
   * @param {string} caption - Image caption
   * @param {Object} options - Additional options
   */
  async sendImage(jid, image, caption = '', options = {}) {
    this.checkSessionReady();

    try {
      let imageBuffer = image;

      // If image is a path, read the file
      if (typeof image === 'string' && !image.startsWith('http')) {
        const fs = await import('fs');
        imageBuffer = fs.readFileSync(image);
      }

      const message = {
        image: imageBuffer,
        caption: caption,
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);

      console.log(`📤 Image message sent via ${this.session.sessionId} to ${jid}: ${caption || '(no caption)'}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        type: 'image',
        caption: caption,
        messageId: result.key.id,
        timestamp: new Date().toISOString(),
        result
      };

    } catch (error) {
      console.error(`❌ Failed to send image message via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Send video message
   * @param {string} jid - WhatsApp JID
   * @param {string|Buffer} video - Video path, URL, or buffer
   * @param {string} caption - Video caption
   * @param {Object} options - Additional options
   */
  async sendVideo(jid, video, caption = '', options = {}) {
    this.checkSessionReady();

    try {
      let videoBuffer = video;

      // If video is a path, read the file
      if (typeof video === 'string' && !video.startsWith('http')) {
        const fs = await import('fs');
        videoBuffer = fs.readFileSync(video);
      }

      const message = {
        video: videoBuffer,
        caption: caption,
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);

      console.log(`📤 Video message sent via ${this.session.sessionId} to ${jid}: ${caption || '(no caption)'}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        type: 'video',
        caption: caption,
        messageId: result.key.id,
        timestamp: new Date().toISOString(),
        result
      };

    } catch (error) {
      console.error(`❌ Failed to send video message via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Send document message
   * @param {string} jid - WhatsApp JID
   * @param {string|Buffer} document - Document path, URL, or buffer
   * @param {string} filename - Document filename
   * @param {Object} options - Additional options
   */
  async sendDocument(jid, document, filename, options = {}) {
    this.checkSessionReady();

    try {
      let documentBuffer = document;

      // If document is a path, read the file
      if (typeof document === 'string' && !document.startsWith('http')) {
        const fs = await import('fs');
        documentBuffer = fs.readFileSync(document);
      }

      const message = {
        document: documentBuffer,
        fileName: filename,
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);

      console.log(`📤 Document message sent via ${this.session.sessionId} to ${jid}: ${filename}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        type: 'document',
        filename: filename,
        messageId: result.key.id,
        timestamp: new Date().toISOString(),
        result
      };

    } catch (error) {
      console.error(`❌ Failed to send document message via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Send audio message
   * @param {string} jid - WhatsApp JID
   * @param {string|Buffer} audio - Audio path, URL, or buffer
   * @param {Object} options - Additional options
   */
  async sendAudio(jid, audio, options = {}) {
    this.checkSessionReady();

    try {
      let audioBuffer = audio;

      // If audio is a path, read the file
      if (typeof audio === 'string' && !audio.startsWith('http')) {
        const fs = await import('fs');
        audioBuffer = fs.readFileSync(audio);
      }

      const message = {
        audio: audioBuffer,
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);

      console.log(`📤 Audio message sent via ${this.session.sessionId} to ${jid}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        type: 'audio',
        messageId: result.key.id,
        timestamp: new Date().toISOString(),
        result
      };

    } catch (error) {
      console.error(`❌ Failed to send audio message via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Send location message
   * @param {string} jid - WhatsApp JID
   * @param {number} latitude - Latitude
   * @param {number} longitude - Longitude
   * @param {string} name - Location name
   * @param {string} address - Location address
   * @param {Object} options - Additional options
   */
  async sendLocation(jid, latitude, longitude, name = '', address = '', options = {}) {
    this.checkSessionReady();

    try {
      const message = {
        location: {
          degreesLatitude: latitude,
          degreesLongitude: longitude,
          name: name,
          address: address
        },
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);

      console.log(`📤 Location message sent via ${this.session.sessionId} to ${jid}: ${name || '(${latitude}, ${longitude})'}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        type: 'location',
        latitude: latitude,
        longitude: longitude,
        name: name,
        address: address,
        messageId: result.key.id,
        timestamp: new Date().toISOString(),
        result
      };

    } catch (error) {
      console.error(`❌ Failed to send location message via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Send contact message
   * @param {string} jid - WhatsApp JID
   * @param {Array|Object} contacts - Contact(s) to send
   * @param {Object} options - Additional options
   */
  async sendContact(jid, contacts, options = {}) {
    this.checkSessionReady();

    try {
      // Ensure contacts is an array
      const contactsArray = Array.isArray(contacts) ? contacts : [contacts];

      const message = {
        contacts: {
          displayName: 'Contact',
          contacts: contactsArray
        },
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);

      console.log(`📤 Contact message sent via ${this.session.sessionId} to ${jid}: ${contactsArray.length} contact(s)`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        type: 'contact',
        contacts: contactsArray.length,
        messageId: result.key.id,
        timestamp: new Date().toISOString(),
        result
      };

    } catch (error) {
      console.error(`❌ Failed to send contact message via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Send button message
   * @param {string} jid - WhatsApp JID
   * @param {string} text - Message text
   * @param {Array} buttons - Button array
   * @param {string} footer - Footer text
   * @param {Object} options - Additional options
   */
  async sendButtons(jid, text, buttons, footer = '', options = {}) {
    this.checkSessionReady();

    try {
      const message = {
        text: text,
        footer: footer,
        buttons: buttons,
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);

      console.log(`📤 Button message sent via ${this.session.sessionId} to ${jid}: ${text}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        type: 'buttons',
        text: text,
        buttons: buttons.length,
        messageId: result.key.id,
        timestamp: new Date().toISOString(),
        result
      };

    } catch (error) {
      console.error(`❌ Failed to send button message via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Send list message
   * @param {string} jid - WhatsApp JID
   * @param {string} text - Message text
   * @param {string} buttonText - Button text
   * @param {Array} sections - List sections
   * @param {string} footer - Footer text
   * @param {Object} options - Additional options
   */
  async sendList(jid, text, buttonText, sections, footer = '', options = {}) {
    this.checkSessionReady();

    try {
      const message = {
        text: text,
        footer: footer,
        buttonText: buttonText,
        sections: sections,
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);

      console.log(`📤 List message sent via ${this.session.sessionId} to ${jid}: ${text}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        type: 'list',
        text: text,
        sections: sections.length,
        messageId: result.key.id,
        timestamp: new Date().toISOString(),
        result
      };

    } catch (error) {
      console.error(`❌ Failed to send list message via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Send reaction to message
   * @param {string} jid - WhatsApp JID
   * @param {string} messageId - Message ID to react to
   * @param {string} emoji - Emoji reaction
   */
  async sendReaction(jid, messageId, emoji) {
    this.checkSessionReady();

    try {
      const message = {
        react: {
          key: {
            remoteJid: jid,
            id: messageId,
            fromMe: true
          },
          text: emoji
        }
      };

      const result = await this.session.socket.sendMessage(jid, message);

      console.log(`📤 Reaction sent via ${this.session.sessionId} to ${jid}: ${emoji}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        type: 'reaction',
        emoji: emoji,
        reactedToMessageId: messageId,
        messageId: result.key.id,
        timestamp: new Date().toISOString(),
        result
      };

    } catch (error) {
      console.error(`❌ Failed to send reaction via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Mark message as read
   * @param {string} jid - WhatsApp JID
   * @param {string} messageId - Message ID to mark as read
   */
  async markAsRead(jid, messageId) {
    this.checkSessionReady();

    try {
      await this.session.socket.sendReadReceipt(jid, messageId);

      console.log(`📖 Message marked as read via ${this.session.sessionId}: ${messageId}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        messageId: messageId,
        action: 'marked_as_read',
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Failed to mark message as read via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Typing indicator
   * @param {string} jid - WhatsApp JID
   * @param {boolean} isTyping - Whether typing or not
   */
  async sendPresence(jid, isTyping = true) {
    this.checkSessionReady();

    try {
      await this.session.socket.sendPresenceUpdate(isTyping ? 'composing' : 'paused', jid);

      console.log(`⌨️ Presence updated via ${this.session.sessionId} to ${jid}: ${isTyping ? 'typing' : 'not typing'}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        status: isTyping ? 'typing' : 'not_typing',
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Failed to update presence via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Read messages
   * @param {Array} messageKeys - Array of message keys to mark as read
   * @returns {Promise<Object>} Read result
   */
  async readMessages(messageKeys) {
    this.checkSessionReady();

    try {
      if (!Array.isArray(messageKeys)) {
        messageKeys = [messageKeys];
      }

      await this.session.socket.readMessages(messageKeys);

      console.log(`📖 Marked ${messageKeys.length} messages as read via ${this.session.sessionId}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        messagesRead: messageKeys.length,
        messageIds: messageKeys.map(key => key.id),
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Failed to mark messages as read via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Send available presence (online)
   * @param {string} jid - WhatsApp JID
   * @returns {Promise<Object>} Presence update result
   */
  async sendAvailablePresence(jid) {
    this.checkSessionReady();

    try {
      await this.session.socket.sendPresenceUpdate('available', jid);

      console.log(`🟢 Set available presence via ${this.session.sessionId} to ${jid}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        status: 'available',
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Failed to set available presence via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Send unavailable presence (offline)
   * @param {string} jid - WhatsApp JID
   * @returns {Promise<Object>} Presence update result
   */
  async sendUnavailablePresence(jid) {
    this.checkSessionReady();

    try {
      await this.session.socket.sendPresenceUpdate('unavailable', jid);

      console.log(`🔴 Set unavailable presence via ${this.session.sessionId} to ${jid}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        status: 'unavailable',
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Failed to set unavailable presence via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Send recording presence
   * @param {string} jid - WhatsApp JID
   * @returns {Promise<Object>} Presence update result
   */
  async sendRecordingPresence(jid) {
    this.checkSessionReady();

    try {
      await this.session.socket.sendPresenceUpdate('recording', jid);

      console.log(`🎙️ Set recording presence via ${this.session.sessionId} to ${jid}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        status: 'recording',
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Failed to set recording presence via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }

  /**
   * Send paused presence (stopped typing)
   * @param {string} jid - WhatsApp JID
   * @returns {Promise<Object>} Presence update result
   */
  async sendPausedPresence(jid) {
    this.checkSessionReady();

    try {
      await this.session.socket.sendPresenceUpdate('paused', jid);

      console.log(`⏸️ Set paused presence via ${this.session.sessionId} to ${jid}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        to: jid,
        status: 'paused',
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Failed to set paused presence via ${this.session.sessionId}:`, error);
      throw new Error(`${ERRORS.MESSAGE_SEND_FAILED}: ${error.message}`);
    }
  }
}