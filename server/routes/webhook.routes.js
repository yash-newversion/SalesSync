const express = require('express');
const router = express.Router();
const callController = require('../controllers/call.controller');
const { verifyWebhookSecret } = require('../middleware/auth');

router.post('/ai-call', verifyWebhookSecret, callController.handleAiCallWebhook);

module.exports = router;

