// Configuration Constants
export const CONFIG = {
  // Default session configuration
  SESSION_FOLDER: './sessions',
  CREDENTIALS_SUFFIX: '_credentials',

  // WhatsApp connection settings
  CONNECTION_TIMEOUT: 60000,
  RETRY_REQUEST_DELAY: 2000,
  MAX_RETRIES: 10,

  // Browser configuration
  DEFAULT_BROWSER: ['Baileys Gateway', 'Chrome', '10.0'],

  // Message settings
  MESSAGE_TIMEOUT: 30000,

  // Logging
  LOG_LEVEL: 'silent'
};

// Event Types
export const EVENTS = {
  QR_UPDATED: 'qr-updated',
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  MESSAGE_RECEIVED: 'message-received',
  MESSAGE_UPDATED: 'message-updated',
  PAIRING_CODE: 'pairing-code',
  SESSION_READY: 'session-ready',
  SESSION_STATE_UPDATED: 'session.state.updated',
  SESSION_HEALTH_WARNING: 'session.health.warning',
  CALL_RECEIVED: 'call-received',
  CALL_ENDED: 'call-ended',
  GROUP_INVITE: 'group.invite',
  GROUP_LEAVE: 'group.leave',
  GROUP_JOIN: 'group.join',
  GROUP_UPDATE: 'group.update',
  CHAT_ARCHIVED: 'chat.archived',
  CHAT_UNARCHIVED: 'chat.unarchived',
  CHAT_MUTED: 'chat.muted',
  CHAT_UNMUTED: 'chat.unmuted',
  PROFILE_PICTURE_UPDATED: 'profile.picture.updated',
  PROFILE_STATUS_UPDATED: 'profile.status.updated',
  STATUS_UPLOADED: 'status.uploaded',
  CONTACT_BLOCKED: 'contact.blocked',
  CONTACT_UNBLOCKED: 'contact.unblocked',
  FULL_HISTORY_LOADED: 'full.history.loaded',
  GROUP_METADATA_CACHED: 'group.metadata.cached',
  POLL_VOTES_DECRYPTED: 'poll.votes.decrypted',
  ERROR: 'error'
};

// Error Messages
export const ERRORS = {
  SESSION_EXISTS: (sessionId) => `Session '${sessionId}' already exists`,
  SESSION_NOT_FOUND: (sessionId) => `Session '${sessionId}' not found`,
  SESSION_NOT_CONNECTED: (sessionId) => `Session '${sessionId}' is not connected`,
  INVALID_PARAMETERS: (params) => `Required parameters missing: ${Array.isArray(params) ? params.join(', ') : params}`,
  CONNECTION_FAILED: 'WhatsApp connection failed',
  MESSAGE_SEND_FAILED: 'Failed to send message',
  AUTH_FILE_MISSING: 'Authentication files not found'
};

// Session Status
export const SESSION_STATUS = {
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  QR: 'qr',
  ERROR: 'error',
  RECONNECTING: 'reconnecting'
};