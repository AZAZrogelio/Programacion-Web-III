const estadisticasService = require('../services/estadisticas.service');

/**
 * Retorna KPIs generales y series estadísticas para gráficos del dashboard.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function obtenerGenerales(req, res, next) {
  try {
    const estadisticas = estadisticasService.obtenerEstadisticasGenerales();
    return res.status(200).json(estadisticas);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  obtenerGenerales,
};
