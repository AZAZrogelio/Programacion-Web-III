const express = require('express');
const authRoutes = require('./auth.routes');
const artesaniasRoutes = require('./artesanias.routes');
const pedidosRoutes = require('./pedidos.routes');
const tallerRoutes = require('./taller.routes');
const logsRoutes = require('./logs.routes');
const usuariosRoutes = require('./usuarios.routes');
const estadisticasRoutes = require('./estadisticas.routes');
const reportesRoutes = require('./reportes.routes');

const router = express.Router();

/**
 * Endpoint de verificación de salud del servidor API.
 */
router.get('/health', (req, res) => {
  return res.status(200).json({
    ok: true,
    servicio: 'Artesanías Online Bolivia API',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/artesanias', artesaniasRoutes);
router.use('/pedidos', pedidosRoutes);
router.use('/taller', tallerRoutes);
router.use('/logs', logsRoutes);
router.use('/usuarios', usuariosRoutes);
router.use('/estadisticas', estadisticasRoutes);
router.use('/reportes', reportesRoutes);

module.exports = router;
