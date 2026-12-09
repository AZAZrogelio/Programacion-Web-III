const pedidosService = require('../services/pedidos.service');

/**
 * Calcula una cotización de pedido (subtotal, envío y tiempo bajo demanda).
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function cotizar(req, res, next) {
  try {
    const cotizacion = pedidosService.cotizarPedido(req.body || {});
    return res.status(200).json(cotizacion);
  } catch (err) {
    return next(err);
  }
}

/**
 * Crea un pedido nuevo con pago y generación opcional de código QR.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
async function crear(req, res, next) {
  try {
    const resultado = await pedidosService.crearPedido(req.body, req.usuario);
    return res.status(201).json({
      mensaje: 'Pedido registrado correctamente',
      ...resultado,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Lista los pedidos visibles según el rol del usuario autenticado.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function listar(req, res, next) {
  try {
    const pedidos = pedidosService.listarPedidos(req.usuario);
    return res.status(200).json({ pedidos });
  } catch (err) {
    return next(err);
  }
}

/**
 * Obtiene el detalle de un pedido por su ID.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
async function obtenerPorId(req, res, next) {
  try {
    const resultado = await pedidosService.obtenerPedidoPorId(req.params.id, req.usuario);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

/**
 * Rastrea públicamente el estado de un pedido por su código de rastreo.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function rastrear(req, res, next) {
  try {
    const resultado = pedidosService.rastrearPorCodigo(req.params.codigo);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

/**
 * Actualiza el estado de fabricación y/o envío de un pedido y añade evento al historial.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
async function actualizarEstado(req, res, next) {
  try {
    const resultado = await pedidosService.actualizarEstadoPedido(
      req.params.id,
      req.body || {},
      req.usuario
    );
    return res.status(200).json({
      mensaje: 'Estado del pedido actualizado correctamente',
      ...resultado,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Cancela un pedido aún no despachado ni entregado, restaurando stock e iniciando reembolso.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
async function cancelar(req, res, next) {
  try {
    const resultado = await pedidosService.cancelarPedido(
      req.params.id,
      req.body || {},
      req.usuario
    );
    return res.status(200).json({
      mensaje: 'Pedido cancelado correctamente',
      ...resultado,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  cotizar,
  crear,
  listar,
  obtenerPorId,
  rastrear,
  actualizarEstado,
  cancelar,
};
