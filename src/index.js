/**
 * Baileys Gateway - Advanced WhatsApp Multi-Session Library
 * A comprehensive WhatsApp gateway built on Baileys with multi-session support,
 * group metadata caching, poll decryption, user queries, and more.
 */

// Export main classes
export { BaileysGateway } from './Gateway.js';
export { WhatsAppSession } from './Session.js';
export { Messenger } from './Messenger.js';
export { Utils } from './Utils.js';
export { UserQueries } from './UserQueries.js';
export { GroupMetadataCache } from './GroupMetadataCache.js';
export { MessageStore } from './MessageStore.js';

// Export constants
export {
  CONFIG,
  EVENTS,
  ERRORS,
  SESSION_STATUS
} from './Constants.js';

// Export Baileys directly for advanced usage
export * from '@whiskeysockets/baileys';

/**
 * Convenience function to create a new gateway
 * @param {Object} options - Gateway options
 * @returns {BaileysGateway} Gateway instance
 */
export function createGateway(options = {}) {
  return new BaileysGateway(options);
}

/**
 * Convenience function to create a new session
 * @param {string} sessionId - Session ID
 * @param {Object} options - Session options
 * @returns {WhatsAppSession} Session instance
 */
export function createSession(sessionId, options = {}) {
  return new WhatsAppSession(sessionId, options);
}

/**
 * Quick start function for simple usage
 * @param {string} sessionId - Session ID
 * @param {Object} options - Options
 * @returns {Promise<{gateway: BaileysGateway, session: WhatsAppSession}>}
 */
export async function quickStart(sessionId = 'default', options = {}) {
  const gateway = new BaileysGateway(options);
  const session = await gateway.startSession(sessionId, options);

  return {
    gateway,
    session: gateway.getSession(sessionId)
  };
}

/**
 * Quick start with pairing code
 * @param {string} sessionId - Session ID
 * @param {string} phoneNumber - Phone number for pairing
 * @param {Object} options - Options
 * @returns {Promise<{gateway: BaileysGateway, session: WhatsAppSession, pairingCode: string}>}
 */
export async function quickStartWithPairingCode(sessionId = 'default', phoneNumber, options = {}) {
  const gateway = new BaileysGateway(options);
  const session = await gateway.startSession(sessionId, {
    ...options,
    printQR: false,
    printPairingCode: true
  });

  // Request pairing code
  const pairingCode = await gateway.requestPairingCode(sessionId, phoneNumber);

  return {
    gateway,
    session: gateway.getSession(sessionId),
    pairingCode
  };
}

/**
 * Create gateway with database integration ready
 * @param {Object} dbConfig - Database configuration
 * @param {Object} options - Gateway options
 * @returns {BaileysGateway} Gateway instance
 */
export function createGatewayWithDB(dbConfig, options = {}) {
  return new BaileysGateway({
    ...options,
    dbConfig
  });
}

// Import classes for default export
import { BaileysGateway } from './Gateway.js';
import { WhatsAppSession } from './Session.js';
import { Messenger } from './Messenger.js';
import { Utils } from './Utils.js';
import { UserQueries } from './UserQueries.js';
import { GroupMetadataCache } from './GroupMetadataCache.js';
import { MessageStore } from './MessageStore.js';
import { CONFIG, EVENTS, ERRORS, SESSION_STATUS } from './Constants.js';

// Default export
export default {
  BaileysGateway,
  WhatsAppSession,
  Messenger,
  Utils,
  UserQueries,
  GroupMetadataCache,
  MessageStore,
  CONFIG,
  EVENTS,
  ERRORS,
  SESSION_STATUS,
  createGateway,
  createSession,
  quickStart,
  quickStartWithPairingCode,
  createGatewayWithDB
};