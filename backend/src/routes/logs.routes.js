const express = require('express');
const logsController = require('../controllers/logs.controller');
const { autenticarToken, autorizarRoles } = require('../middleware/auth.middleware');

const router = express.Router();

router.get('/', autenticarToken, autorizarRoles('admin'), logsController.listarLogs);

module.exports = router;
