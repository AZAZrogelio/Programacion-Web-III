/**
 * Error operacional controlado para respuestas HTTP estructuradas.
 */
class AppError extends Error {
  /**
   * Crea una instancia de AppError.
   * @param {string} message Mensaje legible del error.
   * @param {number} [statusCode=500] Código de estado HTTP.
   * @param {Array|object|null} [detalles=null] Detalles adicionales (por ejemplo, errores de validación).
   * @param {object|null} [extra=null] Campos adicionales de nivel superior para la respuesta JSON.
   */
  constructor(message, statusCode = 500, detalles = null, extra = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.detalles = detalles;
    this.extra = extra;
  }
}

/**
 * Middleware global de manejo de errores de Express.
 * @param {Error|AppError} err Error capturado.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
// eslint-disable-next-line no-unused-vars
function manejadorErrores(err, req, res, next) {
  if (err instanceof AppError) {
    const payload = { error: err.message };
    if (err.detalles !== null && err.detalles !== undefined) {
      payload.detalles = err.detalles;
    }
    if (err.extra && typeof err.extra === 'object') {
      Object.assign(payload, err.extra);
    }
    return res.status(err.statusCode).json(payload);
  }

  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)) {
    return res.status(400).json({ error: 'JSON inválido en el cuerpo de la solicitud' });
  }

  if (err?.statusCode && Number.isInteger(err.statusCode)) {
    return res.status(err.statusCode).json({ error: err.message || 'Error en la solicitud' });
  }

  console.error('[Error no controlado]:', err);
  return res.status(500).json({ error: 'Error interno del servidor' });
}

/**
 * Middleware para rutas inexistentes (404).
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 */
function rutaNoEncontrada(req, res) {
  return res.status(404).json({ error: 'Ruta no encontrada' });
}

module.exports = {
  AppError,
  manejadorErrores,
  rutaNoEncontrada,
};
