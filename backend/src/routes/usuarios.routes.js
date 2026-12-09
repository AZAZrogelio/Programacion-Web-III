const express = require('express');
const usuariosController = require('../controllers/usuarios.controller');
const { autenticarToken, autorizarRoles } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(autenticarToken, autorizarRoles('admin'));

router.get('/', usuariosController.listar);
router.patch('/:id/rol', usuariosController.cambiarRol);
router.delete('/:id', usuariosController.eliminar);
router.patch('/:id/restaurar', usuariosController.restaurar);

module.exports = router;
