const PDFDocument = require('pdfkit');
const { queryAll } = require('../db/connection');
const pedidosService = require('./pedidos.service');

/**
 * Construye un documento PDF en memoria usando PDFKit y devuelve su Buffer.
 * @param {(doc: PDFKit.PDFDocument) => void} renderFn Función encargada de dibujar el contenido.
 * @returns {Promise<Buffer>} Buffer del archivo PDF generado.
 */
function construirPdfBuffer(renderFn) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4', bufferPages: true });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err) => reject(err));

    try {
      renderFn(doc);
      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Dibuja el encabezado institucional estándar en la parte superior del PDF.
 * @param {PDFKit.PDFDocument} doc Instancia del documento PDF.
 * @param {string} tituloReporte Título específico del reporte.
 */
function dibujarEncabezado(doc, tituloReporte) {
  const fechaStr = new Date().toLocaleString('es-BO', { hour12: false });

  doc
    .rect(40, 35, doc.page.width - 80, 56)
    .fill('#7C2D12');

  doc
    .fillColor('#FFFFFF')
    .fontSize(14)
    .font('Helvetica-Bold')
    .text('Sistema Web para Tienda de Artesanías Online', 52, 46);

  doc
    .fontSize(9)
    .font('Helvetica')
    .text(`${tituloReporte}   |   Generado: ${fechaStr}`, 52, 67);

  doc.fillColor('#1F2937');
  doc.y = 108;
}

/**
 * Dibuja una tabla formateada con salto automático de página.
 * @param {PDFKit.PDFDocument} doc Instancia PDFKit.
 * @param {Array<{ header: string, width: number, align?: string }>} columnas Definición de columnas.
 * @param {Array<Array<string|number>>} filas Filas de datos.
 */
function dibujarTabla(doc, columnas, filas) {
  const startX = 40;
  const pageBottom = doc.page.height - 55;

  const dibujarCabeceraTabla = (y) => {
    const totalWidth = columnas.reduce((acc, c) => acc + c.width, 0);
    doc.rect(startX, y, totalWidth, 20).fill('#F3E8E2');
    doc.fillColor('#7C2D12').font('Helvetica-Bold').fontSize(8.5);
    let x = startX + 4;
    for (const col of columnas) {
      doc.text(col.header, x, y + 6, { width: col.width - 8, align: col.align || 'left', ellipsis: true });
      x += col.width;
    }
    doc.fillColor('#1F2937').font('Helvetica').fontSize(8.5);
    return y + 22;
  };

  let currentY = dibujarCabeceraTabla(doc.y);

  for (let i = 0; i < filas.length; i += 1) {
    const fila = filas[i];
    const rowHeight = 20;

    if (currentY + rowHeight > pageBottom) {
      doc.addPage();
      currentY = dibujarCabeceraTabla(45);
    }

    if (i % 2 === 1) {
      const totalWidth = columnas.reduce((acc, c) => acc + c.width, 0);
      doc.rect(startX, currentY, totalWidth, rowHeight).fill('#FAF7F5');
      doc.fillColor('#1F2937');
    }

    let x = startX + 4;
    for (let j = 0; j < columnas.length; j += 1) {
      const col = columnas[j];
      const val = fila[j] !== undefined && fila[j] !== null ? String(fila[j]) : '';
      doc.text(val, x, currentY + 5, {
        width: col.width - 8,
        height: 14,
        align: col.align || 'left',
        ellipsis: true,
      });
      x += col.width;
    }
    currentY += rowHeight;
  }

  doc.y = currentY + 10;
}

/**
 * Agrega numeración de páginas al pie de cada página del documento.
 * @param {PDFKit.PDFDocument} doc Instancia PDFKit.
 */
function agregarPiePaginas(doc) {
  const rango = doc.bufferedPageRange();
  for (let i = rango.start; i < rango.start + rango.count; i += 1) {
    doc.switchToPage(i);
    doc
      .fontSize(8)
      .fillColor('#6B7280')
      .text(
        `Artesanías Online Bolivia — Página ${i + 1} de ${rango.count}`,
        40,
        doc.page.height - 32,
        { align: 'center', width: doc.page.width - 80 }
      );
  }
}

/**
 * Genera el reporte PDF del catálogo de artesanías activas.
 * @returns {Promise<Buffer>} Buffer del PDF.
 */
function generarPdfCatalogo() {
  const artesanias = queryAll(
    `SELECT a.id, a.nombre, c.nombre AS categoria, a.region, a.precio, a.stock, a.bajo_demanda, a.dias_elaboracion
     FROM artesanias a
     JOIN categorias c ON a.categoria_id = c.id
     WHERE a.eliminado = 0
     ORDER BY a.id ASC`
  );

  return construirPdfBuffer((doc) => {
    dibujarEncabezado(doc, 'Reporte de Catálogo de Artesanías Activas');
    doc
      .fontSize(10)
      .font('Helvetica')
      .text(`Total de piezas activas en catálogo: ${artesanias.length}`, 40, doc.y);
    doc.moveDown(0.7);

    const columnas = [
      { header: 'ID', width: 28 },
      { header: 'Nombre de la Pieza', width: 155 },
      { header: 'Categoría', width: 95 },
      { header: 'Región', width: 85 },
      { header: 'Precio (Bs.)', width: 62, align: 'right' },
      { header: 'Stock', width: 38, align: 'right' },
      { header: 'Demanda', width: 52, align: 'center' },
    ];

    const filas = artesanias.map((a) => [
      a.id,
      a.nombre,
      a.categoria,
      a.region,
      Number(a.precio).toFixed(2),
      a.stock,
      a.stock > 0 ? 'Stock' : `${a.dias_elaboracion}d`,
    ]);

    dibujarTabla(doc, columnas, filas);
    agregarPiePaginas(doc);
  });
}

/**
 * Genera el reporte PDF de pedidos visibles para el usuario autenticado.
 * @param {object} usuario Usuario autenticado.
 * @returns {Promise<Buffer>} Buffer del PDF.
 */
function generarPdfPedidos(usuario) {
  const pedidos = pedidosService.listarPedidos(usuario);

  return construirPdfBuffer((doc) => {
    dibujarEncabezado(doc, 'Reporte General de Pedidos');
    doc
      .fontSize(10)
      .font('Helvetica')
      .text(`Generado para: ${usuario.nombre} (${usuario.rol}) — Total pedidos: ${pedidos.length}`, 40, doc.y);
    doc.moveDown(0.7);

    const columnas = [
      { header: 'Código', width: 82 },
      { header: 'Cliente', width: 105 },
      { header: 'Tipo', width: 68 },
      { header: 'Fabricación', width: 85 },
      { header: 'Envío', width: 70 },
      { header: 'Destino', width: 55 },
      { header: 'Total Bs.', width: 50, align: 'right' },
    ];

    const filas = pedidos.map((p) => [
      p.codigo_rastreo,
      p.cliente_nombre || '-',
      p.tipo_pedido,
      p.estado_fabricacion,
      p.estado_envio,
      p.destino,
      Number(p.total).toFixed(2),
    ]);

    dibujarTabla(doc, columnas, filas);
    agregarPiePaginas(doc);
  });
}

/**
 * Genera un comprobante PDF detallado de un pedido específico.
 * @param {number|string} pedidoId ID del pedido.
 * @param {object} usuario Usuario autenticado.
 * @returns {Promise<Buffer>} Buffer del PDF.
 */
async function generarPdfComprobantePedido(pedidoId, usuario) {
  const { pedido, items, historial } = await pedidosService.obtenerPedidoPorId(pedidoId, usuario);

  return construirPdfBuffer((doc) => {
    dibujarEncabezado(doc, `Comprobante de Pedido ${pedido.codigo_rastreo}`);

    doc.fontSize(11).font('Helvetica-Bold').text('Datos del Pedido', 40, doc.y);
    doc.moveDown(0.3);
    doc.fontSize(9.5).font('Helvetica');
    doc.text(`Código de Rastreo: ${pedido.codigo_rastreo}`);
    doc.text(`Cliente: ${pedido.cliente_nombre} (${pedido.cliente_email})`);
    doc.text(`Modalidad: ${pedido.tipo_pedido}   |   Envío: ${pedido.tipo_envio} (${pedido.destino})`);
    doc.text(`Dirección: ${pedido.direccion_envio}`);
    doc.text(`Estado Fabricación: ${pedido.estado_fabricacion}   |   Estado Envío: ${pedido.estado_envio}`);
    doc.text(`Fecha Estimada Entrega: ${pedido.fecha_estimada_entrega} (${pedido.dias_elaboracion_estimados} días elab.)`);
    doc.text(`Método de Pago: ${pedido.metodo_pago.toUpperCase()}   |   Ref.: ${pedido.referencia_pago} (${pedido.estado_pago})`);
    if (pedido.notas_personalizacion) {
      doc.text(`Notas de Personalización: ${pedido.notas_personalizacion}`);
    }

    doc.moveDown(0.8);
    doc.fontSize(11).font('Helvetica-Bold').text('Detalle de Piezas Artesanales', 40, doc.y);
    doc.moveDown(0.3);

    const columnasItems = [
      { header: 'Pieza Artesanal', width: 195 },
      { header: 'Taller / Artesano', width: 120 },
      { header: 'Cant.', width: 40, align: 'right' },
      { header: 'Modalidad', width: 70, align: 'center' },
      { header: 'Subtotal Bs.', width: 90, align: 'right' },
    ];

    const filasItems = items.map((it) => [
      it.artesania_nombre,
      it.taller_nombre || it.artesano_nombre,
      it.cantidad,
      it.es_bajo_demanda ? `Demanda (${it.dias_elaboracion}d)` : 'En stock',
      Number(it.cantidad * it.precio_unitario).toFixed(2),
    ]);

    dibujarTabla(doc, columnasItems, filasItems);

    doc.fontSize(10).font('Helvetica-Bold');
    doc.text(`Subtotal: Bs. ${Number(pedido.subtotal).toFixed(2)}`, { align: 'right' });
    doc.text(`Costo de Envío: Bs. ${Number(pedido.costo_envio).toFixed(2)}`, { align: 'right' });
    doc.fontSize(12).fillColor('#7C2D12').text(`TOTAL PAGADO: Bs. ${Number(pedido.total).toFixed(2)}`, { align: 'right' });
    doc.fillColor('#1F2937');

    doc.moveDown(0.8);
    doc.fontSize(11).font('Helvetica-Bold').text('Historial de Seguimiento', 40, doc.y);
    doc.moveDown(0.3);

    const columnasHist = [
      { header: 'Fecha / Hora', width: 115 },
      { header: 'Estado', width: 115 },
      { header: 'Ubicación', width: 120 },
      { header: 'Descripción', width: 165 },
    ];

    const filasHist = historial.map((h) => [h.fecha_hora, h.estado, h.ubicacion, h.descripcion]);
    dibujarTabla(doc, columnasHist, filasHist);

    agregarPiePaginas(doc);
  });
}

/**
 * Genera el reporte PDF de auditoría de logs de acceso al sistema.
 * @returns {Promise<Buffer>} Buffer del PDF.
 */
function generarPdfLogs() {
  const logs = queryAll(
    `SELECT id, usuario_nombre, usuario_email, ip, evento, browser, fecha_hora
     FROM logs_acceso
     ORDER BY id DESC
     LIMIT 300`
  );

  return construirPdfBuffer((doc) => {
    dibujarEncabezado(doc, 'Reporte de Auditoría — Logs de Acceso');
    doc
      .fontSize(10)
      .font('Helvetica')
      .text(`Registros incluidos: ${logs.length}`, 40, doc.y);
    doc.moveDown(0.7);

    const columnas = [
      { header: 'ID', width: 28 },
      { header: 'Fecha / Hora', width: 105 },
      { header: 'Usuario', width: 105 },
      { header: 'Email', width: 110 },
      { header: 'Evento', width: 65 },
      { header: 'IP', width: 55 },
      { header: 'Navegador', width: 47 },
    ];

    const filas = logs.map((l) => [
      l.id,
      l.fecha_hora,
      l.usuario_nombre,
      l.usuario_email,
      l.evento,
      l.ip,
      l.browser,
    ]);

    dibujarTabla(doc, columnas, filas);
    agregarPiePaginas(doc);
  });
}

module.exports = {
  generarPdfCatalogo,
  generarPdfPedidos,
  generarPdfComprobantePedido,
  generarPdfLogs,
};
