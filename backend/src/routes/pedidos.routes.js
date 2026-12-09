const express = require('express');
const pedidosController = require('../controllers/pedidos.controller');
const { autenticarToken, autorizarRoles } = require('../middleware/auth.middleware');
const { validarBody } = require('../middleware/validate.middleware');
const { validarDatosPedido } = require('../utils/validators.util');

const router = express.Router();

router.post('/cotizar', pedidosController.cotizar);
router.get('/rastrear/:codigo', pedidosController.rastrear);

router.post('/', autenticarToken, validarBody(validarDatosPedido), pedidosController.crear);
router.get('/', autenticarToken, pedidosController.listar);
router.get('/:id', autenticarToken, pedidosController.obtenerPorId);

router.patch(
  '/:id/estado',
  autenticarToken,
  autorizarRoles('admin', 'artesano'),
  pedidosController.actualizarEstado
);

router.patch('/:id/cancelar', autenticarToken, pedidosController.cancelar);

module.exports = router;
