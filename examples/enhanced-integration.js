/**
 * Enhanced Baileys Gateway Integration Example
 * Demonstrates enterprise-ready WhatsApp integration with AI
 */

import { BaileysGateway, Utils, EVENTS } from '../src/index.js';
import Redis from 'ioredis';
import express from 'express';
import { WebSocketServer } from 'ws';
import http from 'http';

class EnhancedWhatsAppGateway {
  constructor(options = {}) {
    this.gateway = new BaileysGateway(options);
    this.redis = new Redis(options.redis || {});
    this.app = express();
    this.server = http.createServer(this.app);
    this.wss = new WebSocketServer({ server: this.server });

    // AI Integration (simulated)
    this.aiProcessor = options.aiProcessor || null;

    this.setupMiddleware();
    this.setupRoutes();
    this.setupWebSocket();
    this.setupEventHandlers();
  }

  setupMiddleware() {
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));

    // CORS
    this.app.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      if (req.method === 'OPTIONS') {
        res.sendStatus(200);
      } else {
        next();
      }
    });
  }

  setupRoutes() {
    const router = express.Router();

    // Enhanced session endpoints
    router.post('/sessions', this.createSession.bind(this));
    router.get('/sessions', this.listSessions.bind(this));
    router.get('/sessions/:id', this.getSessionInfo.bind(this));
    router.get('/sessions/:id/qr', this.getQRCode.bind(this));
    router.delete('/sessions/:id', this.deleteSession.bind(this));

    // AI-powered messaging
    router.post('/send/ai', this.sendAIMessage.bind(this));
    router.post('/send/smart', this.sendSmartMessage.bind(this));
    router.post('/send/batch', this.sendBatchMessage.bind(this));

    // Analytics endpoints
    router.get('/analytics', this.getAnalytics.bind(this));
    router.get('/analytics/conversations', this.getConversationAnalytics.bind(this));
    router.get('/analytics/performance', this.getPerformanceAnalytics.bind(this));

    // Workflow endpoints
    router.post('/workflows', this.createWorkflow.bind(this));
    router.post('/workflows/:id/execute', this.executeWorkflow.bind(this));

    // Template management
    router.get('/templates', this.getTemplates.bind(this));
    router.post('/templates', this.createTemplate.bind(this));
    router.put('/templates/:id', this.updateTemplate.bind(this));

    this.app.use('/api/v1', router);

    // Health check
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        gateway: this.gateway.getStatistics(),
        redis: this.redis.status === 'ready' ? 'connected' : 'disconnected'
      });
    });
  }

  setupWebSocket() {
    this.wss.on('connection', (ws, req) => {
      console.log('WebSocket client connected');

      // Send real-time updates
      const sendUpdate = (data) => {
        ws.send(JSON.stringify(data));
      };

      // Listen to gateway events
      this.gateway.on(EVENTS.MESSAGE_RECEIVED, sendUpdate);
      this.gateway.on(EVENTS.SESSION_READY, sendUpdate);
      this.gateway.on(EVENTS.CONNECTED, sendUpdate);
      this.gateway.on(EVENTS.DISCONNECTED, sendUpdate);

      ws.on('close', () => {
        console.log('WebSocket client disconnected');
      });
    });
  }

  setupEventHandlers() {
    // Enhanced message handling with AI
    this.gateway.on(EVENTS.MESSAGE_RECEIVED, async (data) => {
      try {
        // Store message in database/cache
        await this.storeMessage(data);

        // Process with AI if enabled
        if (this.aiProcessor) {
          const aiResponse = await this.processWithAI(data);
          if (aiResponse.shouldRespond) {
            await this.sendAIResponse(data.sessionId, data.key.remoteJid, aiResponse.response);
          }
        }

        // Trigger workflows
        await this.triggerWorkflows(data);

        // Update analytics
        await this.updateAnalytics(data);

      } catch (error) {
        console.error('Error handling message:', error);
      }
    });

    // Session events
    this.gateway.on(EVENTS.CONNECTED, async (data) => {
      await this.redis.hset('sessions', data.sessionId, JSON.stringify({
        status: 'connected',
        lastSeen: new Date().toISOString()
      }));
    });

    this.gateway.on(EVENTS.DISCONNECTED, async (data) => {
      await this.redis.hset('sessions', data.sessionId, JSON.stringify({
        status: 'disconnected',
        lastSeen: new Date().toISOString()
      }));
    });
  }

  // Enhanced Session Management
  async createSession(req, res) {
    try {
      const { sessionId, options = {} } = req.body;

      // Validate session limit
      const stats = this.gateway.getStatistics();
      if (stats.totalSessions >= 100) {
        return res.status(429).json({
          success: false,
          error: 'Session limit reached'
        });
      }

      const sessionInfo = await this.gateway.startSession(sessionId, options);

      // Store session metadata
      await this.redis.hset('session_metadata', sessionId, JSON.stringify({
        createdAt: new Date().toISOString(),
        createdBy: req.headers.authorization || 'anonymous',
        ...options
      }));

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
  }

  // AI-Powered Message Sending
  async sendAIMessage(req, res) {
    try {
      const { sessionId, recipient, message, aiOptions = {} } = req.body;

      // Process message with AI for optimization
      let optimizedMessage = message;
      if (this.aiProcessor) {
        optimizedMessage = await this.optimizeMessageWithAI(message, aiOptions);
      }

      const result = await this.gateway.sendMessage(sessionId, recipient, optimizedMessage);

      // Track AI optimization
      await this.trackAIOptimization(message, optimizedMessage, aiOptions);

      res.json({
        success: true,
        data: {
          ...result,
          aiOptimized: optimizedMessage !== message
        }
      });

    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }

  // Smart Message Routing
  async sendSmartMessage(req, res) {
    try {
      const { recipient, message, priority = 'normal', options = {} } = req.body;

      // Find best available session
      const bestSession = await this.findBestSession(recipient, priority);
      if (!bestSession) {
        return res.status(503).json({
          success: false,
          error: 'No available session'
        });
      }

      // Add to queue if needed
      if (priority === 'low' || this.shouldQueue(recipient)) {
        const queued = await this.queueMessage(bestSession, recipient, message, options);
        return res.json({
          success: true,
          data: { queued: true, messageId: queued.id }
        });
      }

      // Send immediately
      const result = await this.gateway.sendMessage(bestSession, recipient, message, options);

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
  }

  // Batch Message Processing
  async sendBatchMessage(req, res) {
    try {
      const { messages, batchOptions = {} } = req.body;

      if (!messages || !Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Invalid messages array'
        });
      }

      // Process in batches
      const batchSize = batchOptions.batchSize || 50;
      const delay = batchOptions.delay || 1000;
      const results = [];

      for (let i = 0; i < messages.length; i += batchSize) {
        const batch = messages.slice(i, i + batchSize);
        const batchResults = await Promise.allSettled(
          batch.map(msg => this.processBatchMessage(msg))
        );

        results.push(...batchResults);

        // Rate limiting delay
        if (i + batchSize < messages.length) {
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }

      res.json({
        success: true,
        data: {
          total: messages.length,
          processed: results.length,
          results: results.map(r => r.status === 'fulfilled' ? r.value : { error: r.reason.message })
        }
      });

    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }

  // Analytics Endpoints
  async getAnalytics(req, res) {
    try {
      const { period = '24h', sessionId } = req.query;

      const analytics = await this.redis.get(`analytics:${period}:${sessionId || 'all'}`);
      const data = analytics ? JSON.parse(analytics) : await this.generateAnalytics(period, sessionId);

      res.json({
        success: true,
        data
      });

    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }

  // AI Integration Methods
  async processWithAI(messageData) {
    if (!this.aiProcessor) return { shouldRespond: false };

    const text = Utils.extractText(messageData);
    const response = await this.aiProcessor.process({
      text,
      sessionId: messageData.sessionId,
      sender: messageData.key.remoteJid,
      context: await this.getMessageContext(messageData)
    });

    return response;
  }

  async optimizeMessageWithAI(message, options) {
    if (!this.aiProcessor) return message;

    return await this.aiProcessor.optimize({
      message,
      tone: options.tone || 'professional',
      length: options.length || 'medium',
      language: options.language || 'id'
    });
  }

  // Helper Methods
  async storeMessage(messageData) {
    const key = `messages:${messageData.sessionId}:${Date.now()}`;
    await this.redis.setex(key, 86400, JSON.stringify(messageData)); // 24h TTL
  }

  async findBestSession(recipient, priority) {
    const sessions = this.gateway.getConnectedSessions();
    if (sessions.length === 0) return null;

    // Simple round-robin for now, can be enhanced with load balancing
    const sessionIndex = Math.floor(Math.random() * sessions.length);
    return sessions[sessionIndex];
  }

  async shouldQueue(recipient) {
    const rateLimitKey = `rate_limit:${recipient}`;
    const currentCount = await this.redis.incr(rateLimitKey);

    if (currentCount === 1) {
      await this.redis.expire(rateLimitKey, 60); // 1 minute window
    }

    return currentCount > 10; // Queue if more than 10 messages per minute
  }

  async queueMessage(sessionId, recipient, message, options) {
    const queuedMessage = {
      id: `queue_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      sessionId,
      recipient,
      message,
      options,
      createdAt: new Date().toISOString(),
      status: 'queued'
    };

    await this.redis.lpush('message_queue', JSON.stringify(queuedMessage));
    return queuedMessage;
  }

  // Start the enhanced server
  start(port = 3000) {
    this.server.listen(port, () => {
      console.log(`🚀 Enhanced WhatsApp Gateway running on port ${port}`);
      console.log(`📊 Dashboard: http://localhost:${port}/health`);
      console.log(`🔌 WebSocket: ws://localhost:${port}`);
    });
  }

  // Graceful shutdown
  async shutdown() {
    console.log('🛑 Shutting down Enhanced Gateway...');

    await this.gateway.shutdown();
    await this.redis.quit();

    this.server.close(() => {
      console.log('✅ Enhanced Gateway shutdown complete');
    });
  }
}

// Export for use
export { EnhancedWhatsAppGateway };

// Example usage
if (import.meta.url === `file://${process.argv[1]}`) {
  const enhancedGateway = new EnhancedWhatsAppGateway({
    sessionFolder: './enhanced-sessions',
    redis: {
      host: 'localhost',
      port: 6379
    },
    aiProcessor: {
      // Mock AI processor - replace with actual AI integration
      process: async (data) => {
        console.log('🤖 Processing with AI:', data.text);
        return {
          shouldRespond: data.text.toLowerCase().includes('hello'),
          response: '🤖 Hello! This is an AI-powered response.'
        };
      },
      optimize: async (data) => {
        console.log('🔧 Optimizing message with AI:', data.message);
        return data.message; // Return optimized message
      }
    }
  });

  enhancedGateway.start(3002);

  // Graceful shutdown
  process.on('SIGINT', async () => {
    await enhancedGateway.shutdown();
    process.exit(0);
  });
}