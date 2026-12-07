const express = require('express');
const router = express.Router();
const dsaController = require('../controllers/dsa.controller');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);
router.get('/', dsaController.listDsas);
router.get('/:id', dsaController.getDsaById);
router.post('/', dsaController.createDsa);
router.put('/:id', dsaController.updateDsa);
router.patch('/:id/status', dsaController.updateDsaStatus);
router.patch('/:id/calling-controls', dsaController.updateCallingControls);
router.post('/:id/reactivate', dsaController.reactivateDsa);
router.delete('/:id', dsaController.deleteDsa);

module.exports = router;
