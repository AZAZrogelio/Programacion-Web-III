const express = require('express');
const authController = require('../controllers/auth.controller');
const { autenticarToken } = require('../middleware/auth.middleware');
const { validarBody } = require('../middleware/validate.middleware');
const { validarDatosRegistro } = require('../utils/validators.util');

const router = express.Router();

router.get('/captcha', authController.obtenerCaptcha);
router.post('/evaluar-contrasena', authController.evaluarContrasena);
router.post('/register', validarBody(validarDatosRegistro), authController.registrar);
router.post('/login', authController.login);
router.post('/logout', autenticarToken, authController.logout);
router.get('/perfil', autenticarToken, authController.perfil);
router.post('/olvide-contrasena', authController.olvideContrasena);
router.post('/restablecer-contrasena', authController.restablecer);

module.exports = router;
