const usuariosService = require('../services/usuarios.service');

/**
 * Lista todos los usuarios activos o incluyendo los eliminados lógicamente.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function listar(req, res, next) {
  try {
    const rawIncluir = req.query.incluir_eliminados ?? req.query.incluirEliminados;
    const incluirEliminados = rawIncluir === 'true' || rawIncluir === '1';
    const usuarios = usuariosService.listarUsuarios({ incluirEliminados });
    return res.status(200).json({ usuarios });
  } catch (err) {
    return next(err);
  }
}

/**
 * Cambia el rol de un usuario existente.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function cambiarRol(req, res, next) {
  try {
    const usuario = usuariosService.cambiarRolUsuario(req.params.id, req.body?.rol);
    return res.status(200).json({
      mensaje: 'Rol actualizado correctamente',
      usuario,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Realiza el borrado lógico de un usuario (prohibido auto-eliminarse).
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function eliminar(req, res, next) {
  try {
    const resultado = usuariosService.eliminarUsuarioLogica(req.params.id, req.usuario.id);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

/**
 * Restaura un usuario eliminado lógicamente.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function restaurar(req, res, next) {
  try {
    const resultado = usuariosService.restaurarUsuario(req.params.id);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listar,
  cambiarRol,
  eliminar,
  restaurar,
};
