const logsService = require('../services/logs.service');

/**
 * Lista los logs de acceso filtrados por evento, correo o rango de fechas.
 * Usuarios no administradores únicamente visualizan sus propios registros.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function listarLogs(req, res, next) {
  try {
    const { evento, usuario_email, desde, hasta } = req.query;
    const logs = logsService.listarLogsAcceso({
      usuario: req.usuario,
      evento,
      usuario_email,
      desde,
      hasta,
    });
    return res.status(200).json({ logs });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listarLogs,
};
