const express = require('express');
const tallerController = require('../controllers/taller.controller');
const { autenticarToken, autorizarRoles } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(autenticarToken, autorizarRoles('artesano', 'admin'));

router.get('/resumen', tallerController.obtenerResumen);
router.patch('/notificaciones/:id/leer', tallerController.marcarNotificacionLeida);
router.patch('/disponibilidad', tallerController.actualizarDisponibilidad);

module.exports = router;
