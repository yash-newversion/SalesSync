const express = require('express');
const router = express.Router();
const queueController = require('../controllers/queue.controller');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);
router.get('/', queueController.getCallingQueue);
router.post('/claim', queueController.claimLeadForCalling);
router.post('/locks/:callId/release', queueController.releaseLeadLock);
router.get('/settings', queueController.getSettings);
router.put('/settings', queueController.updateSettings);

module.exports = router;

