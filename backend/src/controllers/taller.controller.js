const tallerService = require('../services/taller.service');

/**
 * Obtiene el resumen operativo del panel del artesano.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function obtenerResumen(req, res, next) {
  try {
    const resumen = tallerService.obtenerResumenTaller(req.usuario);
    return res.status(200).json(resumen);
  } catch (err) {
    return next(err);
  }
}

/**
 * Marca una notificación del taller como leída.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function marcarNotificacionLeida(req, res, next) {
  try {
    const notificacion = tallerService.marcarNotificacionLeida(req.params.id, req.usuario);
    return res.status(200).json({
      mensaje: 'Notificación marcada como leída',
      notificacion,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Actualiza los días de disponibilidad extra y el nombre del taller del artesano.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function actualizarDisponibilidad(req, res, next) {
  try {
    const artesano = tallerService.actualizarDisponibilidadArtesano(req.usuario, req.body || {});
    return res.status(200).json({
      mensaje: 'Disponibilidad del taller actualizada correctamente',
      artesano,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  obtenerResumen,
  marcarNotificacionLeida,
  actualizarDisponibilidad,
};
