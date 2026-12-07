const express = require('express');
const router = express.Router();
const followupController = require('../controllers/followup.controller');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);
router.get('/', followupController.listFollowups);
router.post('/', followupController.createFollowup);
router.put('/:id', followupController.updateFollowup);
router.delete('/:id', followupController.deleteFollowup);

module.exports = router;

