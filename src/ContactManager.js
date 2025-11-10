/**
 * Contact and Group Manager for WhatsApp Gateway
 * Handles all contact and group operations
 */

export class ContactManager {
  constructor(session) {
    this.session = session;
  }

  /**
   * Get Contact Info
   */
  async getContactInfo(jid) {
    try {
      const contact = await this.session.socket.getContactInfo(jid);
      console.log(`👤 Contact info retrieved for ${jid}`);
      return contact;

    } catch (error) {
      console.error(`❌ Failed to get contact info for ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Get All Contacts
   */
  async getAllContacts() {
    try {
      const contacts = await this.session.socket.getContacts();
      console.log(`📋 Retrieved ${contacts.length} contacts`);
      return contacts;

    } catch (error) {
      console.error(`❌ Failed to get contacts:`, error);
      throw error;
    }
  }

  /**
   * Check if ID exists in WhatsApp
   */
  async checkIdExists(jid) {
    try {
      const exists = await this.session.socket.onWhatsApp(jid);
      console.log(`🔍 ID check for ${jid}:`, exists);
      return exists;

    } catch (error) {
      console.error(`❌ Failed to check ID ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Get Profile Picture
   */
  async getProfilePicture(jid, type = 'preview') {
    try {
      const profilePicUrl = await this.session.socket.profilePictureUrl(jid, type);
      console.log(`🖼️ Profile picture retrieved for ${jid}`);
      return profilePicUrl;

    } catch (error) {
      console.error(`❌ Failed to get profile picture for ${jid}:`, error);
      return null;
    }
  }

  /**
   * Get Business Profile
   */
  async getBusinessProfile(jid) {
    try {
      const businessProfile = await this.session.socket.getBusinessProfile(jid);
      console.log(`🏢 Business profile retrieved for ${jid}`);
      return businessProfile;

    } catch (error) {
      console.error(`❌ Failed to get business profile for ${jid}:`, error);
      return null;
    }
  }

  /**
   * Get User Presence (online, typing, etc.)
   */
  async getPresence(jid) {
    try {
      const presence = await this.session.socket.presenceSubscribe(jid);
      console.log(`👁️ Presence subscribed for ${jid}`);
      return presence;

    } catch (error) {
      console.error(`❌ Failed to subscribe to presence for ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Update Presence
   */
  async updatePresence(jid, presence) {
    try {
      await this.session.socket.sendPresenceUpdate(presence, jid);
      console.log(`👁️ Presence updated to ${presence} for ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to update presence for ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Send Payment Request
   */
  async sendPaymentRequest(jid, amount, currency = 'IDR', message = '') {
    try {
      const result = await this.session.socket.sendPaymentRequest(jid, amount, currency, message);
      console.log(`💳 Payment request sent to ${jid}: ${amount} ${currency}`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to send payment request to ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Block Contact
   */
  async blockContact(jid) {
    try {
      await this.session.socket.updateBlockStatus(jid, 'block');
      console.log(`🚫 Contact blocked: ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to block contact ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Unblock Contact
   */
  async unblockContact(jid) {
    try {
      await this.session.socket.updateBlockStatus(jid, 'unblock');
      console.log(`✅ Contact unblocked: ${jid}`);

    } catch (error) {
      console.error(`❌ Failed to unblock contact ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Get Blocked Contacts
   */
  async getBlockedContacts() {
    try {
      const blockedContacts = await this.session.socket.fetchBlocklist();
      console.log(`🚫 Retrieved ${blockedContacts.length} blocked contacts`);
      return blockedContacts;

    } catch (error) {
      console.error(`❌ Failed to get blocked contacts:`, error);
      throw error;
    }
  }

  // ==================== GROUP MANAGEMENT ====================

  /**
   * Create Group
   */
  async createGroup(groupName, participants) {
    try {
      const result = await this.session.socket.groupCreate(groupName, participants);
      console.log(`👥 Group created: ${groupName} with ${participants.length} participants`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to create group ${groupName}:`, error);
      throw error;
    }
  }

  /**
   * Get Group Info
   */
  async getGroupInfo(jid) {
    try {
      const groupInfo = await this.session.socket.groupMetadata(jid);
      console.log(`📋 Group info retrieved for ${jid}`);
      return groupInfo;

    } catch (error) {
      console.error(`❌ Failed to get group info for ${jid}:`, error);
      throw error;
    }
  }

  /**
   * Add Participants to Group
   */
  async addParticipants(groupJid, participants) {
    try {
      const result = await this.session.socket.groupParticipantsUpdate(groupJid, participants, 'add');
      console.log(`➕ Added ${participants.length} participants to group ${groupJid}`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to add participants to group ${groupJid}:`, error);
      throw error;
    }
  }

  /**
   * Remove Participants from Group
   */
  async removeParticipants(groupJid, participants) {
    try {
      const result = await this.session.socket.groupParticipantsUpdate(groupJid, participants, 'remove');
      console.log(`➖ Removed ${participants.length} participants from group ${groupJid}`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to remove participants from group ${groupJid}:`, error);
      throw error;
    }
  }

  /**
   * Promote Participants to Admin
   */
  async promoteParticipants(groupJid, participants) {
    try {
      const result = await this.session.socket.groupParticipantsUpdate(groupJid, participants, 'promote');
      console.log(`⬆️ Promoted ${participants.length} participants to admin in group ${groupJid}`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to promote participants in group ${groupJid}:`, error);
      throw error;
    }
  }

  /**
   * Demote Participants from Admin
   */
  async demoteParticipants(groupJid, participants) {
    try {
      const result = await this.session.socket.groupParticipantsUpdate(groupJid, participants, 'demote');
      console.log(`⬇️ Demoted ${participants.length} participants from admin in group ${groupJid}`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to demote participants in group ${groupJid}:`, error);
      throw error;
    }
  }

  /**
   * Update Group Subject (Name)
   */
  async updateGroupSubject(groupJid, subject) {
    try {
      await this.session.socket.groupUpdateSubject(groupJid, subject);
      console.log(`✏️ Group name updated to: ${subject}`);

    } catch (error) {
      console.error(`❌ Failed to update group name:`, error);
      throw error;
    }
  }

  /**
   * Update Group Description
   */
  async updateGroupDescription(groupJid, description) {
    try {
      await this.session.socket.groupUpdateDescription(groupJid, description);
      console.log(`📝 Group description updated`);

    } catch (error) {
      console.error(`❌ Failed to update group description:`, error);
      throw error;
    }
  }

  /**
   * Update Group Settings
   */
  async updateGroupSettings(groupJid, settings) {
    try {
      await this.session.socket.groupSettingUpdate(groupJid, settings);
      console.log(`⚙️ Group settings updated`);

    } catch (error) {
      console.error(`❌ Failed to update group settings:`, error);
      throw error;
    }
  }

  /**
   * Leave Group
   */
  async leaveGroup(groupJid) {
    try {
      await this.session.socket.groupLeave(groupJid);
      console.log(`👋 Left group: ${groupJid}`);

    } catch (error) {
      console.error(`❌ Failed to leave group ${groupJid}:`, error);
      throw error;
    }
  }

  /**
   * Get Group Invite Code
   */
  async getGroupInviteCode(groupJid) {
    try {
      const inviteCode = await this.session.socket.groupInviteCode(groupJid);
      console.log(`🔗 Group invite code retrieved for ${groupJid}`);
      return inviteCode;

    } catch (error) {
      console.error(`❌ Failed to get group invite code for ${groupJid}:`, error);
      throw error;
    }
  }

  /**
   * Revoke Group Invite Code
   */
  async revokeGroupInviteCode(groupJid) {
    try {
      const newCode = await this.session.socket.groupRevokeInvite(groupJid);
      console.log(`🔄 Group invite code revoked for ${groupJid}`);
      return newCode;

    } catch (error) {
      console.error(`❌ Failed to revoke group invite code for ${groupJid}:`, error);
      throw error;
    }
  }

  /**
   * Join Group Using Invite Code
   */
  async joinGroup(inviteCode) {
    try {
      const result = await this.session.socket.groupAcceptInvite(inviteCode);
      console.log(`✅ Joined group using invite code`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to join group with invite code:`, error);
      throw error;
    }
  }

  /**
   * Join Group Using Group Link
   */
  async joinGroupFromLink(groupLink) {
    try {
      const result = await this.session.socket.groupAcceptInvite(groupLink);
      console.log(`✅ Joined group from link`);
      return result;

    } catch (error) {
      console.error(`❌ Failed to join group from link:`, error);
      throw error;
    }
  }

  /**
   * Get Group Announce Mode
   */
  async getGroupAnnounce(groupJid) {
    try {
      const announce = await this.session.socket.groupGetAnnounce(groupJid);
      console.log(`📢 Group announce mode for ${groupJid}:`, announce);
      return announce;

    } catch (error) {
      console.error(`❌ Failed to get group announce mode:`, error);
      throw error;
    }
  }

  /**
   * Toggle Group Announce Mode
   */
  async toggleGroupAnnounce(groupJid, announce) {
    try {
      await this.session.socket.groupToggleAnnounce(groupJid, announce);
      console.log(`📢 Group announce mode ${announce ? 'enabled' : 'disabled'} for ${groupJid}`);

    } catch (error) {
      console.error(`❌ Failed to toggle group announce mode:`, error);
      throw error;
    }
  }

  /**
   * Get Group Participants List
   */
  async getGroupParticipants(groupJid) {
    try {
      const groupInfo = await this.session.socket.groupMetadata(groupJid);
      console.log(`👥 Retrieved ${groupInfo.participants.length} participants from group ${groupJid}`);
      return groupInfo.participants;

    } catch (error) {
      console.error(`❌ Failed to get group participants:`, error);
      throw error;
    }
  }

  /**
   * Get Group Admins
   */
  async getGroupAdmins(groupJid) {
    try {
      const participants = await this.getGroupParticipants(groupJid);
      const admins = participants.filter(p => p.admin !== null);
      console.log(`👑 Found ${admins.length} admins in group ${groupJid}`);
      return admins;

    } catch (error) {
      console.error(`❌ Failed to get group admins:`, error);
      throw error;
    }
  }

  /**
   * Mute Group
   */
  async muteGroup(groupJid, duration) {
    try {
      await this.session.socket.mute(groupJid, duration);
      console.log(`🔇 Group muted for ${duration} seconds`);

    } catch (error) {
      console.error(`❌ Failed to mute group:`, error);
      throw error;
    }
  }

  /**
   * Unmute Group
   */
  async unmuteGroup(groupJid) {
    try {
      await this.session.socket.unmute(groupJid);
      console.log(`🔊 Group unmuted`);

    } catch (error) {
      console.error(`❌ Failed to unmute group:`, error);
      throw error;
    }
  }

  /**
   * Get All Groups
   */
  async getAllGroups() {
    try {
      const chats = await this.session.socket.fetchAllChats();
      const groups = chats.filter(chat => chat.id.endsWith('@g.us'));
      console.log(`👥 Found ${groups.length} groups`);
      return groups;

    } catch (error) {
      console.error(`❌ Failed to get all groups:`, error);
      throw error;
    }
  }

  /**
   * Get Common Groups with Contact
   */
  async getCommonGroups(jid) {
    try {
      const commonGroups = await this.session.socket.getCommonGroups(jid);
      console.log(`👥 Found ${commonGroups.length} common groups with ${jid}`);
      return commonGroups;

    } catch (error) {
      console.error(`❌ Failed to get common groups:`, error);
      throw error;
    }
  }

  /**
   * Extract Group Members from Message
   */
  extractGroupMentions(message) {
    try {
      const msg = message.message;
      const mentions = [];

      if (msg.extendedTextMessage?.contextInfo?.mentionedJid) {
        mentions.push(...msg.extendedTextMessage.contextInfo.mentionedJid);
      }

      if (msg.conversation?.includes('@')) {
        // Parse mentions from text
        const words = msg.conversation.split(' ');
        words.forEach(word => {
          if (word.includes('@') && word.includes('.us')) {
            const jid = word.replace('@', '') + '@s.whatsapp.net';
            if (!mentions.includes(jid)) {
              mentions.push(jid);
            }
          }
        });
      }

      return mentions;

    } catch (error) {
      console.error(`❌ Failed to extract group mentions:`, error);
      return [];
    }
  }
}

export default ContactManager;