/**
 * Test file for Baileys Gateway
 * Demonstrates basic usage of the custom WhatsApp gateway
 */

import { BaileysGateway, Utils, EVENTS } from '../src/index.js';

async function testBaileysGateway() {
  console.log('🚀 Testing Baileys Gateway...\n');

  try {
    // Create gateway instance
    const gateway = new BaileysGateway({
      sessionFolder: './test-sessions',
      autoLoad: false, // Don't auto-load for testing
      maxSessions: 5
    });

    console.log('✅ Gateway created successfully');
    console.log('📊 Initial statistics:', gateway.getStatistics());

    // Setup global message listener
    gateway.setGlobalListener(EVENTS.MESSAGE_RECEIVED, (data) => {
      console.log('\n' + '='.repeat(60));
      console.log('📨 GLOBAL MESSAGE RECEIVED');
      console.log('='.repeat(60));
      console.log('📅 Time:', Utils.formatTimestamp(new Date()));
      console.log('📱 Session ID:', data.sessionId);
      console.log('📋 From:', data.key.remoteJid);
      console.log('💬 Message:', Utils.extractText(data));
      console.log('🏷️ Type:', Utils.getMessageType(data));
      console.log('='.repeat(60) + '\n');
    });

    // Setup other event listeners
    gateway.on(EVENTS.QR_UPDATED, (data) => {
      console.log('📸 QR Code updated for session:', data.sessionId);
    });

    gateway.on(EVENTS.CONNECTED, (data) => {
      console.log('✅ Session connected:', data.sessionId);
      console.log('📊 Updated statistics:', gateway.getStatistics());
    });

    gateway.on(EVENTS.DISCONNECTED, (data) => {
      console.log('❌ Session disconnected:', data.sessionId);
      console.log('📊 Updated statistics:', gateway.getStatistics());
    });

    gateway.on(EVENTS.CONNECTING, (data) => {
      console.log('🔄 Session connecting:', data.sessionId);
    });

    // Test 1: Create a new session
    console.log('\n📝 Test 1: Creating new session...');
    const sessionId = 'test_session_' + Date.now();

    try {
      const sessionInfo = await gateway.startSession(sessionId, {
        printQR: true
      });
      console.log('✅ Session created:', sessionInfo);
    } catch (error) {
      console.log('⚠️ Session creation error:', error.message);
    }

    // Test 2: Try to create duplicate session (should fail)
    console.log('\n📝 Test 2: Testing duplicate session...');
    try {
      await gateway.startSession(sessionId);
      console.log('❌ This should not print!');
    } catch (error) {
      console.log('✅ Correctly caught duplicate session error:', error.message);
    }

    // Test 3: Get session info
    console.log('\n📝 Test 3: Getting session info...');
    const session = gateway.getSession(sessionId);
    if (session) {
      console.log('✅ Session found');
      console.log('📊 Status:', session.getStatus());
      console.log('📸 QR Available:', session.getQRCode() !== null);
    } else {
      console.log('❌ Session not found');
    }

    // Test 4: Get all sessions
    console.log('\n📝 Test 4: Getting all sessions...');
    const allSessions = gateway.getAllSessions();
    console.log('✅ All sessions:', allSessions);

    // Test 5: Test utility functions
    console.log('\n📝 Test 5: Testing utility functions...');

    // Phone number formatting
    const phoneNumber = '08123456789';
    const formattedJid = Utils.formatPhoneNumber(phoneNumber);
    console.log('📱 Phone formatting:');
    console.log(`   Original: ${phoneNumber}`);
    console.log(`   Formatted: ${formattedJid}`);

    // Session ID generation
    const generatedId = Utils.generateSessionId('test');
    console.log('🔑 Generated session ID:', generatedId);

    // Timestamp formatting
    const formattedTime = Utils.formatTimestamp(new Date());
    console.log('⏰ Formatted time:', formattedTime);

    // Test 6: Test messenger (if session is connected)
    console.log('\n📝 Test 6: Testing messenger...');

    // Wait a bit and check if session is connected
    setTimeout(async () => {
      const connectedSessions = gateway.getConnectedSessions();
      console.log('📊 Connected sessions:', connectedSessions);

      if (connectedSessions.length > 0) {
        console.log('✅ Testing messenger with connected session...');

        try {
          const messenger = gateway.getMessenger(connectedSessions[0]);
          if (messenger) {
            console.log('✅ Messenger retrieved successfully');

            // Test message sending (commented out to avoid actual sending)
            /*
            const result = await messenger.sendText(
              Utils.formatPhoneNumber('08123456789'),
              '🤖 Test message from Baileys Gateway!'
            );
            console.log('📤 Message sent:', result);
            */
          } else {
            console.log('❌ Messenger not found');
          }
        } catch (error) {
          console.log('⚠️ Messenger test error:', error.message);
        }
      } else {
        console.log('ℹ️ No connected sessions available for messenger test');
        console.log('💡 Please scan the QR code to connect a session');
      }

      // Final statistics
      console.log('\n📊 Final Statistics:');
      console.log(gateway.getStatistics());

      console.log('\n🎯 Test completed! Gateway is running...');
      console.log('📱 Scan the QR code above with WhatsApp to connect');
      console.log('💬 Send messages to test the global listener');
      console.log('⏹️ Press Ctrl+C to stop the gateway');

    }, 3000);

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      console.log('\n🛑 Shutting down gateway...');
      await gateway.shutdown();
      console.log('✅ Gateway shutdown complete');
      process.exit(0);
    });

    // Keep the process running
    console.log('\n⏳ Keeping gateway alive for testing...\n');

  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run the test
testBaileysGateway();