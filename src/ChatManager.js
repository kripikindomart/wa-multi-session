/**
 * Chat and Profile Manager for WhatsApp Gateway
 * Handles chat manipulation, status, and profile management
 */

export class ChatManager {
  constructor(session) {
    this.session = session;
  }

  // ==================== CHAT MANIPULATION ====================

  /**
   * Archive a Chat
   */
  async archiveChat(jid) {
    try {
      await this.session.socket.chatModify({ archive: true }, jid);
      console.log(`📦 Chat archived: ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to archive chat ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Unarchive a Chat
   */
  async unarchiveChat(jid) {
    try {
      await this.session.socket.chatModify({ archive: false }, jid);
      console.log(`📂 Chat unarchived: ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to unarchive chat ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Mute a Chat
   */
  async muteChat(jid, duration) {
    try {
      await this.session.socket.chatModify({ mute: duration }, jid);
      console.log(`🔇 Chat muted: ${jid} for ${duration} seconds`);

    } catch (error) {
      console.error(`❌ Failed to mute chat ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Unmute a Chat
   */
  async unmuteChat(jid) {
    try {
      await this.session.socket.chatModify({ mute: null }, jid);
      console.log(`🔊 Chat unmuted: ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to unmute chat ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Mark Chat as Read
   */
  async markChatRead(jid) {
    try {
      await this.session.socket.chatRead(jid);
      console.log(`✅ Chat marked as read: ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to mark chat as read ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Mark Chat as Unread
   */
  async markChatUnread(jid) {
    try {
      await this.session.socket.chatModify({ markChatUnread: true }, jid);
      console.log(`📬 Chat marked as unread: ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to mark chat as unread ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Pin a Chat
   */
  async pinChat(jid) {
    try {
      await this.session.socket.chatModify({ pin: true }, jid);
      console.log(`📌 Chat pinned: ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to pin chat ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Unpin a Chat
   */
  async unpinChat(jid) {
    try {
      await this.session.socket.chatModify({ pin: false }, jid);
      console.log(`📌 Chat unpinned: ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to unpin chat ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Delete a Chat
   */
  async deleteChat(jid) {
    try {
      await this.session.socket.chatModify({ delete: true }, jid);
      console.log(`🗑️ Chat deleted: ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to delete chat ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Delete Message for Me
   */
  async deleteMessageForMe(jid, messageKey) {
    try {
      await this.session.socket.sendMessage(jid, {
        delete: {
          id: messageKey.id,
          fromMe: messageKey.fromMe,
          participant: messageKey.participant,
          remoteJid: jid
        }
      });
      console.log(`🗑️ Message deleted for me in ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to delete message for me:`, error);
      throw error;
    }
  }

  /**
   * Clear Chat Messages
   */
  async clearChatMessages(jid) {
    try {
      await this.session.socket.chatModify({ clear: { messages: true } }, jid);
      console.log(`🧹 Chat messages cleared: ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to clear chat messages ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Get All Chats
   */
  async getAllChats() {
    try {
      const chats = await this.session.socket.fetchAllChats();
      console.log(`📋 Retrieved ${chats.length} chats`);
      return chats;

    } catch (error) {
      console.error(`❌ Failed to get all chats:`, error);
      throw error;
    }
  }

  /**
   * Get Chat History
   */
  async getChatHistory(jid, count = 50, cursor = null) {
    try {
      const history = await this.session.socket.fetchMessages(jid, count, cursor);
      console.log(`📜 Retrieved ${history.length} messages from ${jid}`);
      return history;

    } catch (error) {
      console.error(`❌ Failed to get chat history for ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Search Messages
   */
  async searchMessages(query, chatId = null, count = 25) {
    try {
      const results = await this.session.socket.searchMessages(query, {
        chatId: chatId,
        limit: count
      });
      console.log(`🔍 Found ${results.length} messages matching "${query}"`);
      return results;

    } catch (error) {
      console.error(`❌ Failed to search messages:`, error);
      throw error;
    }
  }

  /**
   * Star a Message
   */
  async starMessage(jid, messageKey) {
    try {
      await this.session.socket.sendMessage(jid, {
        reaction: {
          key: messageKey,
          text: '⭐'
        }
      });
      console.log(`⭐ Message starred in ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to star message:`, error);
      throw error;
    }
  }

  /**
   * Unstar a Message
   */
  async unstarMessage(jid, messageKey) {
    try {
      await this.session.socket.sendMessage(jid, {
        reaction: {
          key: messageKey,
          text: ''
        }
      });
      console.log(`📌 Message unstarred in ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to unstar message:`, error);
      throw error;
    }
  }

  /**
   * Get Disappearing Messages Setting
   */
  async getDisappearingMessages(jid) {
    try {
      const settings = await this.session.socket.getDisappearingMessages(jid);
      console.log(`⏱️ Disappearing messages setting for ${jid}:`, settings);
      return settings;

    } catch (error) {
      console.error(`❌ Failed to get disappearing messages setting:`, error);
      throw error;
    }
  }

  /**
   * Set Disappearing Messages
   */
  async setDisappearingMessages(jid, duration) {
    try {
      await this.session.socket.sendMessage(jid, {
        disappearingMessagesSettings: {
          ephemeralDuration: duration
        }
      });
      console.log(`⏱️ Disappearing messages set to ${duration} seconds for ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to set disappearing messages:`, error);
      throw error;
    }
  }

  /**
   * Turn Off Disappearing Messages
   */
  async turnOffDisappearingMessages(jid) {
    try {
      await this.session.socket.sendMessage(jid, {
        disappearingMessagesSettings: {
          ephemeralDuration: 0
        }
      });
      console.log(`⏱️ Disappearing messages turned off for ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to turn off disappearing messages:`, error);
      throw error;
    }
  }

  // ==================== PROFILE MANAGEMENT ====================

  /**
   * Change Profile Status
   */
  async updateProfileStatus(status) {
    try {
      await this.session.socket.updateProfileStatus(status);
      console.log(`📝 Profile status updated to: "${status}"`);

    } catch (error) {
      console.error(`❌ Failed to update profile status:`, error);
      throw error;
    }
  }

  /**
   * Change Profile Name
   */
  async updateProfileName(name) {
    try {
      await this.session.socket.updateProfileName(name);
      console.log(`👤 Profile name updated to: "${name}"`);

    } catch (error) {
      console.error(`❌ Failed to update profile name:`, error);
      throw error;
    }
  }

  /**
   * Change Display Picture
   */
  async updateProfilePicture(imagePath) {
    try {
      let imageBuffer;

      if (typeof imagePath === 'string') {
        imageBuffer = require('fs').readFileSync(imagePath);
      } else {
        imageBuffer = imagePath;
      }

      await this.session.socket.updateProfilePicture(imageBuffer);
      console.log(`🖼️ Profile picture updated`);

    } catch (error) {
      console.error(`❌ Failed to update profile picture:`, error);
      throw error;
    }
  }

  /**
   * Remove Display Picture
   */
  async removeProfilePicture() {
    try {
      await this.session.socket.removeProfilePicture();
      console.log(`🖼️ Profile picture removed`);

    } catch (error) {
      console.error(`❌ Failed to remove profile picture:`, error);
      throw error;
    }
  }

  /**
   * Get Profile
   */
  async getProfile(jid) {
    try {
      const profile = await this.session.socket.getProfile(jid);
      console.log(`👤 Profile retrieved for ${jid}`);
      return profile;

    } catch (error) {
      console.error(`❌ Failed to get profile for ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Set About/Bio
   */
  async setAbout(about) {
    try {
      await this.session.socket.updateProfileStatus(about);
      console.log(`📝 About/Bio updated to: "${about}"`);

    } catch (error) {
      console.error(`❌ Failed to update about:`, error);
      throw error;
    }
  }

  // ==================== STATUS MANAGEMENT ====================

  /**
   * Fetch Status
   */
  async fetchStatus() {
    try {
      const statuses = await this.session.socket.fetchStatus();
      console.log(`📊 Retrieved ${statuses.length} status updates`);
      return statuses;

    } catch (error) {
      console.error(`❌ Failed to fetch status:`, error);
      throw error;
    }
  }

  /**
   * Send Text Status
   */
  async sendTextStatus(text, backgroundColor = '#25D366') {
    try {
      const result = await this.session.socket.sendMessage('status@broadcast', {
        text: text,
        backgroundColor: backgroundColor
      });
      console.log(`📊 Text status sent: "${text.substring(0, 30)}..."`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to send text status:`, error);
      throw error;
    }
  }

  /**
   * Send Image Status
   */
  async sendImageStatus(imagePath, caption = '', backgroundColor = '#25D366') {
    try {
      let imageBuffer;

      if (typeof imagePath === 'string') {
        imageBuffer = require('fs').readFileSync(imagePath);
      } else {
        imageBuffer = imagePath;
      }

      const result = await this.session.socket.sendMessage('status@broadcast', {
        image: imageBuffer,
        caption: caption,
        backgroundColor: backgroundColor
      });
      console.log(`📊 Image status sent: "${caption.substring(0, 30)}..."`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to send image status:`, error);
      throw error;
    }
  }

  /**
   * Send Video Status
   */
  async sendVideoStatus(videoPath, caption = '', backgroundColor = '#25D366') {
    try {
      let videoBuffer;

      if (typeof videoPath === 'string') {
        videoBuffer = require('fs').readFileSync(videoPath);
      } else {
        videoBuffer = videoPath;
      }

      const result = await this.session.socket.sendMessage('status@broadcast', {
        video: videoBuffer,
        caption: caption,
        backgroundColor: backgroundColor
      });
      console.log(`📊 Video status sent: "${caption.substring(0, 30)}..."`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to send video status:`, error);
      throw error;
    }
  }

  /**
   * Delete Status
   */
  async deleteStatus(statusId) {
    try {
      await this.session.socket.sendMessage('status@broadcast', {
        delete: {
          id: statusId,
          fromMe: true,
          remoteJid: 'status@broadcast'
        }
      });
      console.log(`🗑️ Status deleted: ${statusId}`);

    } catch (error) {
      console.error(`❌ Failed to delete status:`, error);
      throw error;
    }
  }

  // ==================== CALL MANAGEMENT ====================

  /**
   * Reject Call
   */
  async rejectCall(callId) {
    try {
      await this.session.socket.rejectCall(callId);
      console.log(`📞 Call rejected: ${callId}`);

    } catch (error) {
      console.error(`❌ Failed to reject call:`, error);
      throw error;
    }
  }

  /**
   * End Call
   */
  async endCall(callId) {
    try {
      await this.session.socket.endCall(callId);
      console.log(`📞 Call ended: ${callId}`);

    } catch (error) {
      console.error(`❌ Failed to end call:`, error);
      throw error;
    }
  }

  // ==================== UTILITY FUNCTIONS ====================

  /**
   * Get Chat Info
   */
  async getChatInfo(jid) {
    try {
      const chatInfo = await this.session.socket.getChatInfo(jid);
      console.log(`📋 Chat info retrieved for ${jid}`);
      return chatInfo;

    } catch (error) {
      console.error(`❌ Failed to get chat info for ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Get Chat Settings
   */
  async getChatSettings(jid) {
    try {
      const settings = await this.session.socket.getChatSettings(jid);
      console.log(`⚙️ Chat settings retrieved for ${jid}`);
      return settings;

    } catch (error) {
      console.error(`❌ Failed to get chat settings for ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Get Chat Participants (for groups)
   */
  async getChatParticipants(jid) {
    try {
      const participants = await this.session.socket.getChatParticipants(jid);
      console.log(`👥 Retrieved ${participants.length} participants for ${jid}`);
      return participants;

    } catch (error) {
      console.error(`❌ Failed to get chat participants for ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Get Last Seen
   */
  async getLastSeen(jid) {
    try {
      const lastSeen = await this.session.socket.getLastSeen(jid);
      console.log(`👁️ Last seen retrieved for ${jid}:`, lastSeen);
      return lastSeen;

    } catch (error) {
      console.error(`❌ Failed to get last seen for ${jid}:`, error);
      return null;
    }
  }

  /**
   * Mark Chat as Not Spam
   */
  async markChatNotSpam(jid) {
    try {
      await this.session.socket.markChatNotSpam(jid);
      console.log(`✅ Chat marked as not spam: ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to mark chat as not spam ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Report Spam
   */
  async reportSpam(jid) {
    try {
      await this.session.socket.reportSpam(jid);
      console.log(`🚫 Reported spam: ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to report spam ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Get Chat Notifications Settings
   */
  async getChatNotifications(jid) {
    try {
      const notifications = await this.session.socket.getChatNotifications(jid);
      console.log(`🔔 Notifications settings retrieved for ${jid}`);
      return notifications;

    } catch (error) {
      console.error(`❌ Failed to get notifications settings for ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Set Chat Notifications
   */
  async setChatNotifications(jid, settings) {
    try {
      await this.session.socket.setChatNotifications(jid, settings);
      console.log(`🔔 Notifications settings updated for ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to set notifications settings for ${jid}:`, error);
      throw error;
    }
  }
}

export default ChatManager;