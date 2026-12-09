const { AppError } = require('./error.middleware');

/**
 * Genera un middleware que valida `req.body` usando la función validadora provista.
 * @param {(body: object) => { valido: boolean, errores: Array }} validadorFn Función validadora.
 * @returns {import('express').RequestHandler} Middleware de validación.
 */
function validarBody(validadorFn) {
  return (req, res, next) => {
    const { valido, errores } = validadorFn(req.body || {});
    if (!valido) {
      return next(new AppError('Errores de validación en los datos enviados', 400, errores));
    }
    return next();
  };
}

module.exports = {
  validarBody,
};
