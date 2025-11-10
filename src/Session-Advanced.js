/**
 * Advanced Session Management Features
 * Extension to WhatsAppSession with enhanced session capabilities
 */

/**
 * Add these advanced methods to WhatsAppSession class
 * Copy and paste these methods into the Session.js file
 */

export const ADVANCED_SESSION_METHODS = `
  // ==================== ADVANCED SESSION MANAGEMENT ====================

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

        console.warn(\`⚠️ Session \${this.sessionId} health check failed\`);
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
      console.error(\`❌ Health check error for session \${this.sessionId}:\`, error);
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
      console.error(\`Health check error for \${this.sessionId}:\`, error);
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
          return { valid: false, reason: \`Missing \${file}\` };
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
      console.log(\`🔄 Refreshing session: \${this.sessionId}\`);

      // Stop current session
      await this.stop();

      // Wait a moment before reconnecting
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Start session again
      await this.start();

      return { success: true, message: 'Session refreshed successfully' };

    } catch (error) {
      console.error(\`❌ Failed to refresh session \${this.sessionId}:\`, error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Enhanced message handling with tracking
   */
  handleMessage(m) {
    const message = m.messages[0];
    if (message && message.message) {
      // Update message counter
      this.connectionState.totalMessages++;
      this.updateConnectionState('message_received');

      // Add session info to message
      message.sessionId = this.sessionId;

      // Add utility methods
      message.saveImage = (savePath) => this.saveMedia(message, 'image', savePath);
      message.saveVideo = (savePath) => this.saveMedia(message, 'video', savePath);
      message.saveDocument = (savePath) => this.saveMedia(message, 'document', savePath);
      message.saveAudio = (savePath) => this.saveMedia(message, 'audio', savePath);

      console.log(\`📨 New message in session \${this.sessionId}:\`, {
        from: message.key.remoteJid,
        message: message.message.conversation || message.message.extendedTextMessage?.text || 'Media message',
        totalMessages: this.connectionState.totalMessages
      });

      this.emit(EVENTS.MESSAGE_RECEIVED, message);
    }
  }

  /**
   * Enhanced disconnect handling with better tracking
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

    console.log(\`❌ Session \${this.sessionId} disconnected:\`, lastDisconnect?.error?.message);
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
      console.log(\`🔄 Reconnecting session \${this.sessionId} in 5 seconds... (Attempt \${this.retryCount})\`);

      this.reconnectTimer = setTimeout(async () => {
        try {
          await this.start();
        } catch (error) {
          console.error(\`❌ Failed to reconnect session \${this.sessionId}:\`, error);
        }
      }, 5000);
    } else {
      console.log(\`🛑 Session \${this.sessionId} will not reconnect (max retries reached or logged out)\`);
      this.cleanup();
    }
  }
`;

// Export new events for advanced session management
export const ADVANCED_EVENTS = {
  SESSION_STATE_UPDATED: 'session.state.updated',
  SESSION_HEALTH_WARNING: 'session.health.warning'
};