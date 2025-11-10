/**
 * Enhanced Session Management Demo
 * Demonstrates the advanced session detection and health monitoring features
 * of the Baileys Gateway dependency
 */

import { BaileysGateway, EVENTS, Utils } from '../src/index.js';

console.log('🚀 Starting Enhanced Session Management Demo...\n');

// Create gateway with advanced settings
const gateway = new BaileysGateway({
  sessionFolder: './enhanced-sessions',
  maxSessions: 5
});

// Setup comprehensive listeners for advanced session events
console.log('📡 Setting up advanced session listeners...\n');

// 1. Session state updates - provides detailed connection tracking
gateway.on(EVENTS.SESSION_STATE_UPDATED, (data) => {
  console.log('📊 Session State Updated:', {
    sessionId: data.sessionId,
    quality: data.state.connectionQuality,
    uptime: Math.floor(data.state.uptime / 1000) + 's',
    lastActivity: new Date(data.state.lastActivity).toLocaleTimeString(),
    totalMessages: data.state.totalMessages,
    errors: data.state.errors.length
  });
});

// 2. Health warnings - alerts when session health degrades
gateway.on(EVENTS.SESSION_HEALTH_WARNING, (data) => {
  console.log('⚠️ Session Health Warning:', {
    sessionId: data.sessionId,
    error: data.error,
    recommendation: 'Consider checking connection or refreshing session'
  });
});

// 3. Standard events with enhanced logging
gateway.on(EVENTS.CONNECTED, (data) => {
  const session = gateway.getSession(data.sessionId);
  const sessionInfo = session.getSessionInfo();
  console.log('✅ Session Connected with Health Monitoring:', {
    sessionId: data.sessionId,
    healthCheckInterval: session.options.healthCheckInterval + 'ms',
    initialUptime: sessionInfo.uptime + 'ms'
  });
});

gateway.on(EVENTS.DISCONNECTED, (data) => {
  const session = gateway.getSession(data.sessionId);
  if (session) {
    const needsReconnection = session.needsReconnection();
    console.log('❌ Session Disconnected:', {
      sessionId: data.sessionId,
      reason: data.reason,
      needsReconnection: needsReconnection.needed,
      reconnectionReason: needsReconnection.reason
    });
  }
});

gateway.on(EVENTS.MESSAGE_RECEIVED, (data) => {
  const session = gateway.getSession(data.sessionId);
  const info = session ? session.getSessionInfo() : null;
  console.log('📨 Enhanced Message Tracking:', {
    sessionId: data.sessionId,
    from: Utils.extractPhoneNumber(data.key.remoteJid),
    message: Utils.extractText(data),
    totalMessages: info?.connectionState.totalMessages || 0,
    connectionQuality: info?.connectionState.connectionQuality || 'unknown'
  });
});

// Demo function to showcase advanced session management
async function demonstrateAdvancedFeatures() {
  try {
    console.log('🎯 Creating session with enhanced monitoring...\n');

    // Start a session with custom health check interval
    const sessionInfo = await gateway.startSession('enhanced-demo', {
      printQR: true,
      healthCheckInterval: 10000, // 10 seconds for demo purposes
      connectTimeoutMs: 30000,
      maxRetries: 5
    });

    console.log('📝 Session Info:', sessionInfo);
    console.log('\n⏳ Waiting for QR scan to demonstrate advanced features...\n');

    // Start periodic monitoring demo
    const monitoringInterval = setInterval(() => {
      const session = gateway.getSession('enhanced-demo');
      if (session && session.isConnected()) {
        const info = session.getSessionInfo();
        console.log('🔍 Live Session Monitoring:', {
          status: info.status,
          uptime: Math.floor(info.uptime / 1000) + 's',
          connectionQuality: info.connectionState.connectionQuality,
          totalMessages: info.connectionState.totalMessages,
          lastPing: info.connectionState.lastPing ?
            new Date(info.connectionState.lastPing).toLocaleTimeString() : 'never',
          errorCount: info.connectionState.errors.length,
          socketReadyState: info.socketState?.readyState,
          healthStatus: 'Monitored every 10 seconds'
        });
      }
    }, 15000); // Show monitoring info every 15 seconds

    // Demo session validation after 2 minutes
    setTimeout(async () => {
      console.log('\n🔐 Demonstrating Session Validation...');
      const session = gateway.getSession('enhanced-demo');
      if (session) {
        const validation = await session.validateSession();
        console.log('Session Validation Result:', validation);

        // Show comprehensive session info
        const info = session.getSessionInfo();
        console.log('📊 Comprehensive Session Info:', {
          ...info,
          connectionState: {
            ...info.connectionState,
            errors: info.connectionState.errors.slice(-3) // Show last 3 errors
          }
        });
      }
    }, 120000);

    // Demo session refresh capability after 3 minutes
    setTimeout(async () => {
      console.log('\n🔄 Demonstrating Session Refresh Capability...');
      const session = gateway.getSession('enhanced-demo');
      if (session && session.isConnected()) {
        console.log('Before refresh:', session.getSessionInfo());
        const refreshResult = await session.refreshSession();
        console.log('Refresh Result:', refreshResult);
      }
    }, 180000);

    // Graceful shutdown after 5 minutes
    setTimeout(async () => {
      clearInterval(monitoringInterval);
      console.log('\n🛑 Demo completed. Shutting down gracefully...');
      await gateway.shutdown();
      process.exit(0);
    }, 300000);

  } catch (error) {
    console.error('❌ Demo Error:', error.message);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n\n🛑 Received SIGINT, shutting down demo...');
  await gateway.shutdown();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n\n🛑 Received SIGTERM, shutting down demo...');
  await gateway.shutdown();
  process.exit(0);
});

console.log('🎛️ Available Commands in this demo:');
console.log('- The session will be monitored every 10 seconds for health');
console.log('- Session validation will be tested after 2 minutes');
console.log('- Session refresh will be demonstrated after 3 minutes');
console.log('- All session state changes will be logged in detail');
console.log('- Press Ctrl+C to stop the demo\n');

// Start the demonstration
demonstrateAdvancedFeatures();