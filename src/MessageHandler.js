/**
 * Comprehensive Message Handler for WhatsApp Gateway
 * Handles all types of messages, media, contacts, groups, etc.
 */

import fs from 'fs';
import path from 'path';
import { EVENTS } from './Constants.js';

export class MessageHandler {
  constructor(session) {
    this.session = session;
  }

  /**
   * Send Text Message
   */
  async sendText(jid, text, options = {}) {
    try {
      const message = {
        text: text,
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);
      this.session.updateConnectionState('message_sent');

      console.log(`📤 Text message sent to ${jid}:`, text.substring(0, 50) + '...');
      return result;

    } catch (error) {
      console.error(`❌ Failed to send text message to ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Send Quote Message
   */
  async sendQuote(jid, text, quotedMessage, options = {}) {
    try {
      const message = {
        text: text,
        contextInfo: {
          quotedMessage: quotedMessage.message,
          participant: quotedMessage.key.participant || quotedMessage.key.remoteJid,
          remoteJid: quotedMessage.key.remoteJid
        },
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);
      console.log(`💬 Quote message sent to ${jid}`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to send quote message:`, error);
      throw error;
    }
  }

  /**
   * Send Message with Mentions
   */
  async sendWithMentions(jid, text, mentionedJids = [], options = {}) {
    try {
      const message = {
        text: text,
        contextInfo: {
          mentionedJid: mentionedJids
        },
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);
      console.log(`🏷️ Message with mentions sent to ${jid} (${mentionedJids.length} mentions)`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to send message with mentions:`, error);
      throw error;
    }
  }

  /**
   * Send Image Message
   */
  async sendImage(jid, imagePath, caption = '', options = {}) {
    try {
      let imageBuffer;

      if (typeof imagePath === 'string') {
        imageBuffer = fs.readFileSync(imagePath);
      } else {
        imageBuffer = imagePath;
      }

      const message = {
        image: imageBuffer,
        caption: caption,
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);
      console.log(`🖼️ Image sent to ${jid}:`, caption.substring(0, 30) + '...');
      return result;

    } catch (error) {
      console.error(`❌ Failed to send image to ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Send Video Message
   */
  async sendVideo(jid, videoPath, caption = '', options = {}) {
    try {
      let videoBuffer;

      if (typeof videoPath === 'string') {
        videoBuffer = fs.readFileSync(videoPath);
      } else {
        videoBuffer = videoPath;
      }

      const message = {
        video: videoBuffer,
        caption: caption,
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);
      console.log(`🎥 Video sent to ${jid}:`, caption.substring(0, 30) + '...');
      return result;

    } catch (error) {
      console.error(`❌ Failed to send video to ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Send Audio Message (Voice Note)
   */
  async sendAudio(jid, audioPath, options = {}) {
    try {
      let audioBuffer;

      if (typeof audioPath === 'string') {
        audioBuffer = fs.readFileSync(audioPath);
      } else {
        audioBuffer = audioPath;
      }

      const message = {
        audio: audioBuffer,
        ptt: true, // Voice note
        mimetype: 'audio/ogg; codecs=opus',
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);
      console.log(`🎵 Audio sent to ${jid}`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to send audio to ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Send Document (PDF, etc.)
   */
  async sendDocument(jid, docPath, fileName = '', options = {}) {
    try {
      let docBuffer;

      if (typeof docPath === 'string') {
        docBuffer = fs.readFileSync(docPath);
        if (!fileName) {
          fileName = path.basename(docPath);
        }
      } else {
        docBuffer = docPath;
      }

      const message = {
        document: docBuffer,
        fileName: fileName,
        mimetype: options.mimetype || 'application/pdf',
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);
      console.log(`📄 Document sent to ${jid}:`, fileName);
      return result;

    } catch (error) {
      console.error(`❌ Failed to send document to ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Send PDF Document
   */
  async sendPDF(jid, pdfPath, fileName = '', options = {}) {
    return this.sendDocument(jid, pdfPath, fileName, {
      mimetype: 'application/pdf',
      ...options
    });
  }

  /**
   * Send Location Message
   */
  async sendLocation(jid, latitude, longitude, name = '', address = '', options = {}) {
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
      console.log(`📍 Location sent to ${jid}:`, name || `${latitude}, ${longitude}`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to send location to ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Send Contact Message
   */
  async sendContact(jid, contacts, options = {}) {
    try {
      const message = {
        contacts: {
          displayName: options.displayName || 'Contact',
          contacts: Array.isArray(contacts) ? contacts : [contacts]
        },
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);
      console.log(`👤 Contact sent to ${jid}:`, Array.isArray(contacts) ? contacts.length : 1, 'contact(s)');
      return result;

    } catch (error) {
      console.error(`❌ Failed to send contact to ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Send Poll Message
   */
  async sendPoll(jid, question, options, selectableCount = 1) {
    try {
      const message = {
        poll: {
          name: question,
          values: options,
          selectableCount: selectableCount
        }
      };

      const result = await this.session.socket.sendMessage(jid, message);
      console.log(`📊 Poll sent to ${jid}:`, question);
      return result;

    } catch (error) {
      console.error(`❌ Failed to send poll to ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Send Reaction Message
   */
  async sendReaction(jid, reactionKey, emoji) {
    try {
      const message = {
        react: {
          text: emoji,
          key: reactionKey
        }
      };

      const result = await this.session.socket.sendMessage(jid, message);
      console.log(`😊 Reaction sent: ${emoji}`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to send reaction:`, error);
      throw error;
    }
  }

  /**
   * Send List Message
   */
  async sendList(jid, text, buttonText, sections, options = {}) {
    try {
      const message = {
        text: text,
        buttonText: buttonText,
        sections: sections,
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);
      console.log(`📋 List sent to ${jid}:`, text.substring(0, 30) + '...');
      return result;

    } catch (error) {
      console.error(`❌ Failed to send list to ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Send Buttons Message
   */
  async sendButtons(jid, text, buttons, options = {}) {
    try {
      const message = {
        text: text,
        footer: options.footer || '',
        buttons: buttons,
        headerType: 1,
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);
      console.log(`🔘 Buttons sent to ${jid}:`, text.substring(0, 30) + '...');
      return result;

    } catch (error) {
      console.error(`❌ Failed to send buttons to ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Forward Message
   */
  async forwardMessage(jid, messageKey, forceForward = false) {
    try {
      const result = await this.session.socket.sendMessage(jid, { forward: { key: messageKey, forceForward } });
      console.log(`➡️ Message forwarded to ${jid}`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to forward message to ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Edit Message
   */
  async editMessage(jid, messageKey, newText) {
    try {
      const result = await this.session.socket.sendMessage(jid, {
        text: newText,
        edit: messageKey
      });
      console.log(`✏️ Message edited in ${jid}`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to edit message:`, error);
      throw error;
    }
  }

  /**
   * Delete Message (for everyone)
   */
  async deleteMessage(jid, messageKey, force = false) {
    try {
      const result = await this.session.socket.sendMessage(jid, {
        delete: {
          remoteJid: jid,
          fromMe: true,
          id: messageKey.id,
          participant: messageKey.participant
        }
      });
      console.log(`🗑️ Message deleted in ${jid}`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to delete message:`, error);
      throw error;
    }
  }

  /**
   * Download Media Message
   */
  async downloadMedia(message, savePath = null) {
    try {
      const stream = await this.session.socket.downloadMediaMessage(message);

      if (savePath) {
        const writeStream = fs.createWriteStream(savePath);
        stream.pipe(writeStream);

        return new Promise((resolve, reject) => {
          writeStream.on('finish', () => {
            console.log(`💾 Media downloaded to: ${savePath}`);
            resolve(savePath);
          });
          writeStream.on('error', reject);
        });
      }

      console.log(`📥 Media downloaded (stream)`);
      return stream;

    } catch (error) {
      console.error(`❌ Failed to download media:`, error);
      throw error;
    }
  }

  /**
   * Send Message with Link Preview
   */
  async sendWithLinkPreview(jid, text, options = {}) {
    try {
      const message = {
        text: text,
        contextInfo: {
          externalAdReply: {
            title: options.title,
            body: options.body,
            thumbnailUrl: options.thumbnailUrl,
            sourceUrl: options.sourceUrl,
            mediaType: 1,
            renderLargerThumbnail: options.renderLargerThumbnail || false
          }
        },
        ...options
      };

      const result = await this.session.socket.sendMessage(jid, message);
      console.log(`🔗 Message with link preview sent to ${jid}`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to send message with link preview:`, error);
      throw error;
    }
  }

  /**
   * Send View Once Message
   */
  async sendViewOnce(jid, content, type = 'image') {
    try {
      let message;

      switch (type) {
        case 'image':
          message = { image: content, viewOnce: true };
          break;
        case 'video':
          message = { video: content, viewOnce: true };
          break;
        default:
          throw new Error('Unsupported viewOnce type');
      }

      const result = await this.session.socket.sendMessage(jid, message);
      console.log(`👁️ View once ${type} sent to ${jid}`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to send view once message:`, error);
      throw error;
    }
  }

  /**
   * Get Message Type
   */
  getMessageType(message) {
    if (!message.message) return 'unknown';

    const msgType = Object.keys(message.message)[0];
    return msgType || 'unknown';
  }

  /**
   * Extract Text from Message
   */
  extractText(message) {
    if (!message.message) return '';

    const msg = message.message;
    return msg.conversation ||
           msg.extendedTextMessage?.text ||
           msg.imageMessage?.caption ||
           msg.videoMessage?.caption ||
           msg.documentMessage?.caption ||
           msg.listMessage?.description ||
           msg.buttonsResponseMessage?.selectedButtonId ||
           '';
  }

  /**
   * Extract Media Info
   */
  extractMediaInfo(message) {
    if (!message.message) return null;

    const msg = message.message;
    let mediaInfo = null;

    if (msg.imageMessage) {
      mediaInfo = {
        type: 'image',
        caption: msg.imageMessage.caption,
        mimetype: msg.imageMessage.mimetype,
        filesize: msg.imageMessage.fileLength
      };
    } else if (msg.videoMessage) {
      mediaInfo = {
        type: 'video',
        caption: msg.videoMessage.caption,
        mimetype: msg.videoMessage.mimetype,
        filesize: msg.videoMessage.fileLength,
        seconds: msg.videoMessage.seconds
      };
    } else if (msg.audioMessage) {
      mediaInfo = {
        type: 'audio',
        mimetype: msg.audioMessage.mimetype,
        filesize: msg.audioMessage.fileLength,
        seconds: msg.audioMessage.seconds,
        ptt: msg.audioMessage.ptt
      };
    } else if (msg.documentMessage) {
      mediaInfo = {
        type: 'document',
        filename: msg.documentMessage.fileName,
        mimetype: msg.documentMessage.mimetype,
        filesize: msg.documentMessage.fileLength,
        pageCount: msg.documentMessage.pageCount
      };
    }

    return mediaInfo;
  }
}

export default MessageHandler;