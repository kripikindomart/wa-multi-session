/**
 * Comprehensive WhatsApp Gateway Example
 * Demonstrates all features of the Baileys Gateway
 */

import { BaileysGateway, Utils, EVENTS } from '../src/index.js';

async function comprehensiveExample() {
  console.log('🚀 Starting Comprehensive WhatsApp Gateway Example...\n');

  try {
    // Create gateway with custom configuration
    const gateway = new BaileysGateway({
      sessionFolder: './example-sessions',
      autoLoad: false,
      maxSessions: 10,
      cleanupInterval: 60000
    });

    console.log('✅ Gateway created successfully');
    console.log('📊 Initial statistics:', gateway.getStatistics());

    // Setup comprehensive event listeners
    setupEventListeners(gateway);

    // Create a session
    const sessionId = 'comprehensive_session_' + Date.now();
    console.log(`\n📝 Creating session: ${sessionId}`);

    const sessionInfo = await gateway.startSession(sessionId, {
      printQR: true,
      syncFullHistory: true // Enable full history sync
    });

    console.log('✅ Session created:', sessionInfo);

    // Wait for connection and demonstrate features
    setTimeout(async () => {
      await demonstrateFeatures(gateway, sessionId);
    }, 5000);

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      console.log('\n🛑 Shutting down gateway...');
      await gateway.shutdown();
      console.log('✅ Gateway shutdown complete');
      process.exit(0);
    });

  } catch (error) {
    console.error('❌ Example failed:', error);
    process.exit(1);
  }
}

/**
 * Setup comprehensive event listeners
 */
function setupEventListeners(gateway) {
  console.log('\n📡 Setting up event listeners...');

  // Connection events
  gateway.on(EVENTS.CONNECTING, (data) => {
    console.log(`🔄 Session connecting: ${data.sessionId}`);
  });

  gateway.on(EVENTS.CONNECTED, (data) => {
    console.log(`✅ Session connected: ${data.sessionId}`);
    console.log('📊 Updated statistics:', gateway.getStatistics());
  });

  gateway.on(EVENTS.DISCONNECTED, (data) => {
    console.log(`❌ Session disconnected: ${data.sessionId} - Reason: ${data.reason}`);
  });

  // QR and Pairing Code events
  gateway.on(EVENTS.QR_UPDATED, (data) => {
    console.log(`📸 QR Code available for session: ${data.sessionId}`);
    console.log('📱 Scan the QR code with WhatsApp to connect');
  });

  gateway.on(EVENTS.PAIRING_CODE, (data) => {
    console.log(`📱 Pairing code for session ${data.sessionId}: ${data.pairingCode}`);
    console.log(`📲 Phone number: ${data.phoneNumber}`);
    console.log('📲 Open WhatsApp > Link Device > Link with phone number');
  });

  // Message events
  gateway.on(EVENTS.MESSAGE_RECEIVED, (data) => {
    console.log('\n' + '='.repeat(60));
    console.log('📨 MESSAGE RECEIVED');
    console.log('='.repeat(60));
    console.log('📅 Time:', Utils.formatTimestamp(new Date()));
    console.log('📱 Session ID:', data.sessionId);
    console.log('📋 From:', data.key.remoteJid);
    console.log('🏷️ Type:', Utils.getMessageType(data));
    console.log('💬 Content:', Utils.extractText(data) || 'Media message');

    // Extract media info if present
    const mediaInfo = Utils.extractMediaInfo(data);
    if (mediaInfo) {
      console.log('📎 Media Info:', mediaInfo);
    }

    console.log('='.repeat(60) + '\n');
  });

  gateway.on(EVENTS.MESSAGE_UPDATED, (data) => {
    console.log('📝 Message updated:', {
      sessionId: data.sessionId,
      messageId: data.key.id,
      status: data.messageStatus,
      timestamp: new Date().toISOString()
    });
  });

  // Poll events
  gateway.on(EVENTS.POLL_VOTES_DECRYPTED, (data) => {
    console.log('\n📊 POLL VOTES DECRYPTED');
    console.log('='.repeat(60));
    console.log('📱 Session:', data.sessionId);
    console.log('🗳️ Poll Name:', data.pollName);
    console.log('📈 Results:', JSON.stringify(data.pollResults, null, 2));
    console.log('⏰ Time:', data.updateTimestamp);
    console.log('='.repeat(60) + '\n');
  });

  // Group events
  gateway.on(EVENTS.GROUP_METADATA_CACHED, (data) => {
    console.log(`📁 Group metadata cached: ${data.groupId} (${data.action})`);
  });

  // History sync events
  gateway.on(EVENTS.FULL_HISTORY_LOADED, (data) => {
    console.log(`📚 Full history loaded for session ${data.sessionId}:`);
    console.log(`   - Total chats: ${data.totalChats}`);
    console.log(`   - Total messages: ${data.totalMessages}`);
    console.log(`   - Sync completed at: ${data.syncTimestamp}`);
  });

  // Error events
  gateway.on(EVENTS.ERROR, (data) => {
    console.error(`❌ Error in session ${data.sessionId}:`, data.error);
    if (data.type) {
      console.error(`   Type: ${data.type}`);
    }
  });

  // Session ready event
  gateway.on(EVENTS.SESSION_READY, (data) => {
    console.log(`🎉 Session ${data.sessionId} is ready for use!`);
  });
}

/**
 * Demonstrate all gateway features
 */
async function demonstrateFeatures(gateway, sessionId) {
  console.log('\n🎯 Demonstrating Gateway Features...\n');

  const connectedSessions = gateway.getConnectedSessions();
  if (connectedSessions.length === 0) {
    console.log('⏳ No connected sessions available. Please scan the QR code first.');
    return;
  }

  const messenger = gateway.getMessenger(sessionId);
  const userQueries = gateway.getUserQueries(sessionId);

  // 1. Get session info
  console.log('1️⃣ Session Information:');
  const session = gateway.getSession(sessionId);
  console.log('   - Status:', session.getStatus());
  console.log('   - Connected:', session.isConnected());
  console.log('   - Session Info:', session.getSessionInfo());

  // 2. Gateway statistics
  console.log('\n2️⃣ Gateway Statistics:');
  console.log('   - Total Sessions:', gateway.getStatistics().totalSessions);
  console.log('   - Connected Sessions:', gateway.getStatistics().connectedSessions);
  console.log('   - All Sessions:', gateway.getAllSessions());

  // 3. Message Store Statistics
  console.log('\n3️⃣ Message Store Statistics:');
  console.log('   - Store Stats:', gateway.getMessageStoreStats(sessionId));

  // 4. Group Cache Statistics
  console.log('\n4️⃣ Group Cache Statistics:');
  console.log('   - Cache Stats:', gateway.getGroupCacheStats(sessionId));

  // 5. User Queries Demo (commented out to avoid actual API calls)
  console.log('\n5️⃣ User Queries Examples (commented out):');
  console.log('   // Check if ID exists:');
  console.log('   // const exists = await gateway.checkIdExists(sessionId, "1234567890@s.whatsapp.net")');
  console.log('   ');
  console.log('   // Get profile picture:');
  console.log('   // const pp = await gateway.fetchProfilePicture(sessionId, "1234567890@s.whatsapp.net")');
  console.log('   ');
  console.log('   // Get user status:');
  console.log('   // const status = await gateway.fetchStatus(sessionId, "1234567890@s.whatsapp.net")');
  console.log('   ');
  console.log('   // Get business profile:');
  console.log('   // const business = await gateway.fetchBusinessProfile(sessionId, "1234567890@s.whatsapp.net")');
  console.log('   ');
  console.log('   // Get complete user info:');
  console.log('   // const userInfo = await gateway.fetchUserInfo(sessionId, "1234567890@s.whatsapp.net", {');
  console.log('   //   profilePicture: true,');
  console.log('   //   status: true,');
  console.log('   //   businessProfile: true');
  console.log('   // })');

  // 6. Message sending examples (commented out to avoid actual sending)
  console.log('\n6️⃣ Message Sending Examples (commented out):');
  console.log('   // Send text message:');
  console.log('   // const result = await gateway.sendMessage(sessionId, "1234567890@s.whatsapp.net", "Hello from Baileys Gateway!")');
  console.log('   ');
  console.log('   // Send image message:');
  console.log('   // const imageResult = await gateway.sendMessage(sessionId, "1234567890@s.whatsapp.net", {');
  console.log('   //   type: "image",');
  console.log('   //   image: "./path/to/image.jpg",');
  console.log('   //   caption: "Check out this image!"');
  console.log('   // });');
  console.log('   ');
  console.log('   // Send poll message:');
  console.log('   // const pollResult = await gateway.sendMessage(sessionId, "1234567890@s.whatsapp.net", {');
  console.log('   //   type: "poll",');
  console.log('   //   poll: {');
  console.log('   //     name: "What is your favorite color?",');
  console.log('   //     values: ["Red", "Blue", "Green", "Yellow"]');
  console.log('   //   }');
  console.log('   // });');

  // 7. Presence updates examples (commented out)
  console.log('\n7️⃣ Presence Updates Examples (commented out):');
  console.log('   // Send typing indicator:');
  console.log('   // await gateway.sendTyping(sessionId, "1234567890@s.whatsapp.net");');
  console.log('   ');
  console.log('   // Send available presence:');
  console.log('   // await gateway.sendAvailable(sessionId, "1234567890@s.whatsapp.net");');
  console.log('   ');
  console.log('   // Mark messages as read:');
  console.log('   // await gateway.readMessages(sessionId, [messageKey1, messageKey2]);');

  // 8. Profile management examples (commented out)
  console.log('\n8️⃣ Profile Management Examples (commented out):');
  console.log('   // Update profile name:');
  console.log('   // await gateway.updateProfileName(sessionId, "My New Name");');
  console.log('   ');
  console.log('   // Update profile status:');
  console.log('   // await gateway.updateProfileStatus(sessionId, "Living my best life 🌟");');
  console.log('   ');
  console.log('   // Update profile picture:');
  console.log('   // await gateway.updateProfilePicture(sessionId, "./path/to/new-profile.jpg");');

  // 9. Privacy settings examples (commented out)
  console.log('\n9️⃣ Privacy Settings Examples (commented out):');
  console.log('   // Block user:');
  console.log('   // await gateway.blockUser(sessionId, "1234567890@s.whatsapp.net");');
  console.log('   ');
  console.log('   // Unblock user:');
  console.log('   // await gateway.unblockUser(sessionId, "1234567890@s.whatsapp.net");');
  console.log('   ');
  console.log('   // Get blocklist:');
  console.log('   // const blocklist = await gateway.getBlocklist(sessionId);');

  // 10. Utility functions demo
  console.log('\n🔟 Utility Functions Demo:');
  const phoneNumber = '08123456789';
  const formattedJid = Utils.formatPhoneNumber(phoneNumber);
  console.log('   - Phone formatting:', `${phoneNumber} -> ${formattedJid}`);
  console.log('   - Generate session ID:', Utils.generateSessionId('demo'));
  console.log('   - Format timestamp:', Utils.formatTimestamp(new Date()));
  console.log('   - Format bytes:', Utils.formatBytes(1024 * 1024));

  console.log('\n✅ Feature demonstration completed!');
  console.log('\n💡 Tips:');
  console.log('   - Uncomment the examples above to test actual functionality');
  console.log('   - Make sure to replace phone numbers with actual ones');
  console.log('   - Test with a real WhatsApp number for best results');
  console.log('   - Check the console logs for detailed event information');
}

// Run the example
comprehensiveExample();