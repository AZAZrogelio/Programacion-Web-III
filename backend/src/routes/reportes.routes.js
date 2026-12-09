const express = require('express');
const reportesController = require('../controllers/reportes.controller');
const { autenticarToken, autorizarRoles } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(autenticarToken);

router.get('/catalogo', autorizarRoles('admin'), reportesController.descargarCatalogo);
router.get('/pdf/catalogo', autorizarRoles('admin'), reportesController.descargarCatalogo);

router.get('/pedidos', autorizarRoles('admin'), reportesController.descargarPedidos);
router.get('/pdf/pedidos', autorizarRoles('admin'), reportesController.descargarPedidos);

router.get('/pedidos/:id/comprobante', reportesController.descargarComprobante);
router.get('/pdf/pedido/:id', reportesController.descargarComprobante);

router.get('/logs', autorizarRoles('admin'), reportesController.descargarLogs);
router.get('/pdf/logs', autorizarRoles('admin'), reportesController.descargarLogs);

module.exports = router;
