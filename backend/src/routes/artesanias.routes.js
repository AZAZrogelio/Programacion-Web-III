const express = require('express');
const artesaniasController = require('../controllers/artesanias.controller');
const { autenticarToken, autorizarRoles, autenticarOpcional } = require('../middleware/auth.middleware');
const { validarBody } = require('../middleware/validate.middleware');
const { validarDatosArtesania } = require('../utils/validators.util');

const router = express.Router();

router.get('/categorias', artesaniasController.listarCategorias);
router.get('/', autenticarOpcional, artesaniasController.listar);
router.get('/:id', artesaniasController.obtenerPorId);

router.post(
  '/',
  autenticarToken,
  autorizarRoles('admin', 'artesano'),
  validarBody(validarDatosArtesania),
  artesaniasController.crear
);

router.put(
  '/:id',
  autenticarToken,
  autorizarRoles('admin', 'artesano'),
  validarBody(validarDatosArtesania),
  artesaniasController.actualizar
);

router.delete(
  '/:id',
  autenticarToken,
  autorizarRoles('admin', 'artesano'),
  artesaniasController.eliminar
);

router.patch(
  '/:id/restaurar',
  autenticarToken,
  autorizarRoles('admin', 'artesano'),
  artesaniasController.restaurar
);

module.exports = router;
