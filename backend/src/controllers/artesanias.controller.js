const artesaniasService = require('../services/artesanias.service');

/**
 * Lista todas las categorías activas del catálogo.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function listarCategorias(req, res, next) {
  try {
    const categorias = artesaniasService.listarCategorias();
    return res.status(200).json({ categorias });
  } catch (err) {
    return next(err);
  }
}

/**
 * Lista artesanías con soporte de filtros y visibilidad condicional de eliminados.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function listar(req, res, next) {
  try {
    const esAdminOArtesano = Boolean(
      req.usuario && ['admin', 'artesano'].includes(req.usuario.rol)
    );
    const soloMias = req.query.solo_mias === 'true' || req.query.solo_mias === '1';
    const artesanoIdFiltro =
      soloMias && req.usuario && req.usuario.rol === 'artesano' ? req.usuario.id : null;

    const artesanias = artesaniasService.listarArtesanias({
      busqueda: req.query.busqueda,
      categoria_id: req.query.categoria_id,
      solo_stock: req.query.solo_stock,
      bajo_demanda: req.query.bajo_demanda,
      incluir_eliminados: req.query.incluir_eliminados ?? req.query.incluirEliminados,
      esAdminOArtesano,
      artesano_id_filtro: artesanoIdFiltro,
    });
    return res.status(200).json({ artesanias });
  } catch (err) {
    return next(err);
  }
}

/**
 * Obtiene el detalle de una artesanía por su identificador.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function obtenerPorId(req, res, next) {
  try {
    const artesania = artesaniasService.obtenerArtesaniaPorId(req.params.id);
    return res.status(200).json({ artesania });
  } catch (err) {
    return next(err);
  }
}

/**
 * Crea una nueva pieza artesanal en el catálogo.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function crear(req, res, next) {
  try {
    const artesania = artesaniasService.crearArtesania(req.body, req.usuario);
    return res.status(201).json({
      mensaje: 'Artesanía creada correctamente',
      artesania,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Actualiza una pieza artesanal existente.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function actualizar(req, res, next) {
  try {
    const artesania = artesaniasService.actualizarArtesania(req.params.id, req.body, req.usuario);
    return res.status(200).json({
      mensaje: 'Artesanía actualizada correctamente',
      artesania,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Elimina lógicamente una artesanía (soft delete).
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function eliminar(req, res, next) {
  try {
    const resultado = artesaniasService.eliminarArtesaniaLogica(req.params.id, req.usuario);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

/**
 * Restaura una artesanía eliminada lógicamente.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function restaurar(req, res, next) {
  try {
    const resultado = artesaniasService.restaurarArtesania(req.params.id, req.usuario);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listarCategorias,
  listar,
  obtenerPorId,
  crear,
  actualizar,
  eliminar,
  restaurar,
};
