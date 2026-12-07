const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const db = require('./config/db');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const dsaRoutes = require('./routes/dsa.routes');
const conversationRoutes = require('./routes/conversation.routes');
const demoRoutes = require('./routes/demo.routes');
const followupRoutes = require('./routes/followup.routes');
const callRoutes = require('./routes/call.routes');
const webhookRoutes = require('./routes/webhook.routes');
const queueRoutes = require('./routes/queue.routes');

const app = express();

app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', database: 'disconnected', message: err.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/dsas', dsaRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/demos', demoRoutes);
app.use('/api/followups', followupRoutes);
app.use('/api/calls', callRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/calling-queue', queueRoutes);

app.use('/api/*', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

// Serve built React frontend when dist/ exists (single-port production mode)
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use(errorHandler);

module.exports = app;
