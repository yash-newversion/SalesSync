const express = require('express');
const router = express.Router();
const conversationController = require('../controllers/conversation.controller');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);
router.get('/', conversationController.listConversations);
router.post('/', conversationController.createConversation);
router.delete('/:id', conversationController.deleteConversation);

module.exports = router;

