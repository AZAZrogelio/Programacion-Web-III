const express = require('express');
const estadisticasController = require('../controllers/estadisticas.controller');
const { autenticarToken, autorizarRoles } = require('../middleware/auth.middleware');

const router = express.Router();

router.get(
  '/',
  autenticarToken,
  autorizarRoles('admin'),
  estadisticasController.obtenerGenerales
);

module.exports = router;
