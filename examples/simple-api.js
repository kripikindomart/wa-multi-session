/**
 * Simple WhatsApp API using Baileys Gateway
 * This is an example of how to use the baileys-gateway dependency
 */

import express from 'express';
import { BaileysGateway, Utils, EVENTS } from '../src/index.js';

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
});

// Create gateway instance
const gateway = new BaileysGateway({
  sessionFolder: './api-sessions',
  maxSessions: 10
});

// Setup global message listener
gateway.setGlobalListener(EVENTS.MESSAGE_RECEIVED, (data) => {
  console.log('\n📨 Incoming Message:');
  console.log('Session:', data.sessionId);
  console.log('From:', data.key.remoteJid);
  console.log('Message:', Utils.extractText(data));
  console.log('Type:', Utils.getMessageType(data));
});

// API Routes

/**
 * Root endpoint - API info
 */
app.get('/', (req, res) => {
  res.json({
    name: 'Simple WhatsApp API',
    version: '1.0.0',
    description: 'Simple REST API built with baileys-gateway dependency',
    endpoints: {
      'GET /': 'API Information',
      'GET /status': 'Gateway Status',
      'GET /sessions': 'List All Sessions',
      'POST /sessions': 'Create New Session',
      'GET /sessions/:id': 'Get Session Info',
      'GET /sessions/:id/qr': 'Get QR Code',
      'DELETE /sessions/:id': 'Delete Session',
      'POST /send/:sessionId': 'Send Message'
    }
  });
});

/**
 * Get gateway status
 */
app.get('/status', (req, res) => {
  res.json({
    success: true,
    data: {
      gateway: 'running',
      statistics: gateway.getStatistics(),
      uptime: process.uptime(),
      memory: process.memoryUsage()
    }
  });
});

/**
 * List all sessions
 */
app.get('/sessions', (req, res) => {
  try {
    const sessions = gateway.getAllSessions();
    const connected = gateway.getConnectedSessions();

    res.json({
      success: true,
      data: {
        sessions,
        connectedSessions: connected,
        totalSessions: Object.keys(sessions).length,
        statistics: gateway.getStatistics()
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Create new session
 */
app.post('/sessions', async (req, res) => {
  try {
    const { sessionId, options = {} } = req.body;

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        error: 'Session ID is required'
      });
    }

    const sessionInfo = await gateway.startSession(sessionId, {
      printQR: true,
      ...options
    });

    res.json({
      success: true,
      data: sessionInfo
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get session info
 */
app.get('/sessions/:sessionId', (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = gateway.getSession(sessionId);

    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    res.json({
      success: true,
      data: {
        sessionId: sessionId,
        status: session.getStatus(),
        qrAvailable: session.getQRCode() !== null,
        connected: session.isConnected()
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get QR code for session
 */
app.get('/sessions/:sessionId/qr', (req, res) => {
  try {
    const { sessionId } = req.params;
    const qr = gateway.getQRCode(sessionId);
    const session = gateway.getSession(sessionId);

    if (!qr || !session || session.getStatus() !== 'qr') {
      return res.status(404).json({
        success: false,
        error: 'QR Code not available',
        sessionId: sessionId,
        status: session?.getStatus() || 'not_found'
      });
    }

    res.json({
      success: true,
      data: {
        sessionId: sessionId,
        qr: qr,
        status: session.getStatus()
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Delete session
 */
app.delete('/sessions/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const success = await gateway.deleteSession(sessionId);

    res.json({
      success: success,
      data: {
        sessionId: sessionId,
        deleted: success
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Send message via specific session
 */
app.post('/send/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { number, message, type = 'text' } = req.body;

    if (!number || !message) {
      return res.status(400).json({
        success: false,
        error: 'Number and message are required'
      });
    }

    // Check if session exists and is connected
    const session = gateway.getSession(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    if (!session.isConnected()) {
      return res.status(400).json({
        success: false,
        error: 'Session is not connected'
      });
    }

    // Format phone number
    const jid = Utils.formatPhoneNumber(number);

    let result;
    if (type === 'text') {
      result = await gateway.sendMessage(sessionId, jid, message);
    } else {
      // For other message types
      result = await gateway.sendMessage(sessionId, jid, {
        type: type,
        ...message
      });
    }

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Send text message (simplified endpoint)
 */
app.post('/send-text/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { number, message } = req.body;

    if (!number || !message) {
      return res.status(400).json({
        success: false,
        error: 'Number and message are required'
      });
    }

    const jid = Utils.formatPhoneNumber(number);
    const result = await gateway.sendMessage(sessionId, jid, message);

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Send image message
 */
app.post('/send-image/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { number, image, caption } = req.body;

    if (!number || !image) {
      return res.status(400).json({
        success: false,
        error: 'Number and image are required'
      });
    }

    const jid = Utils.formatPhoneNumber(number);
    const result = await gateway.sendMessage(sessionId, jid, {
      type: 'image',
      image: image,
      caption: caption || ''
    });

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Error handler
app.use((error, req, res, next) => {
  console.error('API Error:', error);
  res.status(500).json({
    success: false,
    error: 'Internal server error'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Simple WhatsApp API running on port ${PORT}`);
  console.log(`📱 Visit http://localhost:${PORT} for API info`);
  console.log('📊 Gateway Statistics:', gateway.getStatistics());
  console.log('\n🎯 Quick Start:');
  console.log('1. Create a session: POST /sessions');
  console.log('2. Get QR code: GET /sessions/{sessionId}/qr');
  console.log('3. Scan QR with WhatsApp');
  console.log('4. Send message: POST /send/{sessionId}');
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down API and Gateway...');
  await gateway.shutdown();
  console.log('✅ Shutdown complete');
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Received SIGTERM, shutting down...');
  await gateway.shutdown();
  console.log('✅ Shutdown complete');
  process.exit(0);
});

export default app;