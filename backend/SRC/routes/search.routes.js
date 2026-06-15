const express = require('express');

const controller = require('../controllers/search.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireRole('admin', 'super_admin'));

router.get('/global', controller.globalSearch);

module.exports = router;
