const express = require('express');
const router = express.Router();
const demoController = require('../controllers/demo.controller');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);
router.get('/', demoController.listDemos);
router.post('/', demoController.createDemo);
router.put('/:id', demoController.updateDemo);
router.delete('/:id', demoController.deleteDemo);

module.exports = router;

