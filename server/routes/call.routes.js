const express = require('express');
const router = express.Router();
const callController = require('../controllers/call.controller');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);
router.get('/', callController.listCalls);
router.get('/integration-status', callController.getIntegrationStatus);
router.post('/initiate', callController.initiateCall);
router.post('/:id/recording', callController.attachRecording);
router.post('/:id/transcript', callController.attachTranscript);

module.exports = router;

