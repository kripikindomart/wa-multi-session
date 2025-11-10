/**
 * User Queries Class
 * Handles all user-related queries like profile pictures, status, business profile, presence, etc.
 */
export class UserQueries {
  constructor(session) {
    this.session = session;
  }

  /**
   * Check if ID exists in WhatsApp
   * @param {string} jid - WhatsApp JID to check
   * @returns {Promise<Object>} Check result
   */
  async checkIdExists(jid) {
    if (!this.session || !this.session.isConnected()) {
      throw new Error('Session not connected');
    }

    try {
      const [result] = await this.session.socket.onWhatsApp(jid);

      console.log(`🔍 ID check result for ${jid}:`, result);

      return {
        success: true,
        sessionId: this.session.sessionId,
        jid: jid,
        exists: result ? result.exists : false,
        whatsappJid: result ? result.jid : null,
        isBusiness: result ? result.isBusiness : false,
        canReceiveMessage: result ? result.canReceiveMessage : false
      };

    } catch (error) {
      console.error(`❌ Error checking ID ${jid}:`, error);
      throw new Error(`Failed to check ID: ${error.message}`);
    }
  }

  /**
   * Fetch profile picture URL
   * @param {string} jid - WhatsApp JID
   * @param {string} type - 'preview' for low res, 'image' for high res
   * @returns {Promise<Object>} Profile picture info
   */
  async fetchProfilePicture(jid, type = 'preview') {
    if (!this.session || !this.session.isConnected()) {
      throw new Error('Session not connected');
    }

    try {
      const ppUrl = await this.session.socket.profilePictureUrl(jid, type);

      console.log(`📷 Profile picture fetched for ${jid} (${type})`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        jid: jid,
        profilePictureUrl: ppUrl || null,
        type: type,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Error fetching profile picture for ${jid}:`, error);
      return {
        success: false,
        sessionId: this.session.sessionId,
        jid: jid,
        error: error.message,
        profilePictureUrl: null
      };
    }
  }

  /**
   * Fetch user status
   * @param {string} jid - WhatsApp JID
   * @returns {Promise<Object>} Status info
   */
  async fetchStatus(jid) {
    if (!this.session || !this.session.isConnected()) {
      throw new Error('Session not connected');
    }

    try {
      const status = await this.session.socket.fetchStatus(jid);

      console.log(`📝 Status fetched for ${jid}:`, status);

      return {
        success: true,
        sessionId: this.session.sessionId,
        jid: jid,
        status: status || null,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Error fetching status for ${jid}:`, error);
      return {
        success: false,
        sessionId: this.session.sessionId,
        jid: jid,
        error: error.message,
        status: null
      };
    }
  }

  /**
   * Fetch business profile
   * @param {string} jid - WhatsApp JID
   * @returns {Promise<Object>} Business profile info
   */
  async fetchBusinessProfile(jid) {
    if (!this.session || !this.session.isConnected()) {
      throw new Error('Session not connected');
    }

    try {
      const profile = await this.session.socket.getBusinessProfile(jid);

      console.log(`💼 Business profile fetched for ${jid}:`, profile);

      return {
        success: true,
        sessionId: this.session.sessionId,
        jid: jid,
        businessProfile: profile || null,
        description: profile?.description || null,
        category: profile?.category || null,
        email: profile?.email || null,
        website: profile?.website || null,
        address: profile?.address || null,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Error fetching business profile for ${jid}:`, error);
      return {
        success: false,
        sessionId: this.session.sessionId,
        jid: jid,
        error: error.message,
        businessProfile: null
      };
    }
  }

  /**
   * Subscribe to presence updates for a user
   * @param {string} jid - WhatsApp JID
   * @returns {Promise<Object>} Subscribe result
   */
  async subscribePresence(jid) {
    if (!this.session || !this.session.isConnected()) {
      throw new Error('Session not connected');
    }

    try {
      await this.session.socket.presenceSubscribe(jid);

      console.log(`👁️ Subscribed to presence updates for ${jid}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        jid: jid,
        action: 'subscribed_presence',
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Error subscribing to presence for ${jid}:`, error);
      throw new Error(`Failed to subscribe to presence: ${error.message}`);
    }
  }

  /**
   * Fetch user information (combine multiple queries)
   * @param {string} jid - WhatsApp JID
   * @param {Object} options - Options for what to fetch
   * @returns {Promise<Object>} Complete user info
   */
  async fetchUserInfo(jid, options = {}) {
    const {
      checkId = true,
      profilePicture = true,
      profilePictureType = 'preview',
      status = true,
      businessProfile = true,
      subscribePresence = false
    } = options;

    if (!this.session || !this.session.isConnected()) {
      throw new Error('Session not connected');
    }

    console.log(`🔍 Fetching complete user info for ${jid}`);

    const userInfo = {
      sessionId: this.session.sessionId,
      jid: jid,
      timestamp: new Date().toISOString()
    };

    try {
      // Check if ID exists
      if (checkId) {
        const idCheck = await this.checkIdExists(jid);
        userInfo.idExists = idCheck;
      }

      // Fetch profile picture
      if (profilePicture) {
        const ppInfo = await this.fetchProfilePicture(jid, profilePictureType);
        userInfo.profilePicture = ppInfo;
      }

      // Fetch status
      if (status) {
        const statusInfo = await this.fetchStatus(jid);
        userInfo.status = statusInfo;
      }

      // Fetch business profile
      if (businessProfile) {
        const businessInfo = await this.fetchBusinessProfile(jid);
        userInfo.businessProfile = businessInfo;
      }

      // Subscribe to presence
      if (subscribePresence) {
        const presenceInfo = await this.subscribePresence(jid);
        userInfo.presenceSubscription = presenceInfo;
      }

      console.log(`✅ Complete user info fetched for ${jid}`);

      return {
        success: true,
        ...userInfo
      };

    } catch (error) {
      console.error(`❌ Error fetching user info for ${jid}:`, error);
      return {
        success: false,
        sessionId: this.session.sessionId,
        jid: jid,
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Block a user
   * @param {string} jid - WhatsApp JID to block
   * @returns {Promise<Object>} Block result
   */
  async blockUser(jid) {
    if (!this.session || !this.session.isConnected()) {
      throw new Error('Session not connected');
    }

    try {
      await this.session.socket.updateBlockStatus(jid, 'block');

      console.log(`🚫 User ${jid} blocked`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        jid: jid,
        action: 'blocked',
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Error blocking user ${jid}:`, error);
      throw new Error(`Failed to block user: ${error.message}`);
    }
  }

  /**
   * Unblock a user
   * @param {string} jid - WhatsApp JID to unblock
   * @returns {Promise<Object>} Unblock result
   */
  async unblockUser(jid) {
    if (!this.session || !this.session.isConnected()) {
      throw new Error('Session not connected');
    }

    try {
      await this.session.socket.updateBlockStatus(jid, 'unblock');

      console.log(`✅ User ${jid} unblocked`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        jid: jid,
        action: 'unblocked',
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Error unblocking user ${jid}:`, error);
      throw new Error(`Failed to unblock user: ${error.message}`);
    }
  }

  /**
   * Get blocklist
   * @returns {Promise<Object>} Blocklist result
   */
  async getBlocklist() {
    if (!this.session || !this.session.isConnected()) {
      throw new Error('Session not connected');
    }

    try {
      const blocklist = await this.session.socket.fetchBlocklist();

      console.log(`🚫 Blocklist fetched: ${blocklist.length} users blocked`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        blocklist: blocklist || [],
        count: blocklist ? blocklist.length : 0,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Error fetching blocklist:`, error);
      throw new Error(`Failed to fetch blocklist: ${error.message}`);
    }
  }

  /**
   * Fetch privacy settings
   * @returns {Promise<Object>} Privacy settings
   */
  async fetchPrivacySettings() {
    if (!this.session || !this.session.isConnected()) {
      throw new Error('Session not connected');
    }

    try {
      const privacySettings = await this.session.socket.fetchPrivacySettings();

      console.log(`🔒 Privacy settings fetched`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        privacySettings: privacySettings || {},
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Error fetching privacy settings:`, error);
      throw new Error(`Failed to fetch privacy settings: ${error.message}`);
    }
  }

  /**
   * Update profile name
   * @param {string} name - New profile name
   * @returns {Promise<Object>} Update result
   */
  async updateProfileName(name) {
    if (!this.session || !this.session.isConnected()) {
      throw new Error('Session not connected');
    }

    try {
      await this.session.socket.updateProfileName(name);

      console.log(`✏️ Profile name updated to: ${name}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        name: name,
        action: 'profile_name_updated',
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Error updating profile name:`, error);
      throw new Error(`Failed to update profile name: ${error.message}`);
    }
  }

  /**
   * Update profile status/bio
   * @param {string} status - New profile status
   * @returns {Promise<Object>} Update result
   */
  async updateProfileStatus(status) {
    if (!this.session || !this.session.isConnected()) {
      throw new Error('Session not connected');
    }

    try {
      await this.session.socket.updateProfileStatus(status);

      console.log(`📝 Profile status updated to: ${status}`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        status: status,
        action: 'profile_status_updated',
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Error updating profile status:`, error);
      throw new Error(`Failed to update profile status: ${error.message}`);
    }
  }

  /**
   * Update profile picture
   * @param {string} imagePath - Path to new profile picture
   * @returns {Promise<Object>} Update result
   */
  async updateProfilePicture(imagePath) {
    if (!this.session || !this.session.isConnected()) {
      throw new Error('Session not connected');
    }

    try {
      await this.session.socket.updateProfilePicture(this.session.socket.user.id, {
        url: imagePath
      });

      console.log(`📷 Profile picture updated`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        imagePath: imagePath,
        action: 'profile_picture_updated',
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Error updating profile picture:`, error);
      throw new Error(`Failed to update profile picture: ${error.message}`);
    }
  }

  /**
   * Remove profile picture
   * @returns {Promise<Object>} Remove result
   */
  async removeProfilePicture() {
    if (!this.session || !this.session.isConnected()) {
      throw new Error('Session not connected');
    }

    try {
      await this.session.socket.removeProfilePicture(this.session.socket.user.id);

      console.log(`🗑️ Profile picture removed`);

      return {
        success: true,
        sessionId: this.session.sessionId,
        action: 'profile_picture_removed',
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error(`❌ Error removing profile picture:`, error);
      throw new Error(`Failed to remove profile picture: ${error.message}`);
    }
  }
}