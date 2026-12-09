const reportesService = require('../services/reportes.service');

/**
 * Envía un Buffer PDF como descarga adjunta con los encabezados apropiados.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {Buffer} buffer Contenido binario del PDF.
 * @param {string} filename Nombre del archivo descargable.
 */
function enviarPdf(res, buffer, filename) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', buffer.length);
  return res.status(200).send(buffer);
}

/**
 * Descarga el reporte PDF del catálogo de artesanías activas.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
async function descargarCatalogo(req, res, next) {
  try {
    const buffer = await reportesService.generarPdfCatalogo();
    return enviarPdf(res, buffer, 'catalogo-artesanias.pdf');
  } catch (err) {
    return next(err);
  }
}

/**
 * Descarga el reporte PDF de pedidos visibles para el usuario autenticado.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
async function descargarPedidos(req, res, next) {
  try {
    const buffer = await reportesService.generarPdfPedidos(req.usuario);
    return enviarPdf(res, buffer, 'reporte-pedidos.pdf');
  } catch (err) {
    return next(err);
  }
}

/**
 * Descarga el comprobante PDF de un pedido específico.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
async function descargarComprobante(req, res, next) {
  try {
    const buffer = await reportesService.generarPdfComprobantePedido(req.params.id, req.usuario);
    return enviarPdf(res, buffer, `comprobante-pedido-${req.params.id}.pdf`);
  } catch (err) {
    return next(err);
  }
}

/**
 * Descarga el reporte PDF de logs de acceso (solo administrador).
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
async function descargarLogs(req, res, next) {
  try {
    const buffer = await reportesService.generarPdfLogs();
    return enviarPdf(res, buffer, 'reporte-logs-acceso.pdf');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  descargarCatalogo,
  descargarPedidos,
  descargarComprobante,
  descargarLogs,
};
