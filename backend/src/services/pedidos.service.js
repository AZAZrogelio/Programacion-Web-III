const { getDb, queryAll, queryOne, runQuery } = require('../db/connection');
const { AppError } = require('../middleware/error.middleware');
const { calcularCostoEnvio, calcularTiempoElaboracion } = require('../utils/shipping.util');
const { generarCodigoQRPago } = require('../utils/qr.util');

/**
 * Redondea un valor numérico a 2 decimales.
 * @param {number} valor Valor numérico.
 * @returns {number} Valor redondeado.
 */
function redondear2(valor) {
  return Math.round((Number(valor) + Number.EPSILON) * 100) / 100;
}

/**
 * Normaliza y agrupa ítems repetidos de un carrito/pedido sumando sus cantidades.
 * @param {Array<{ artesania_id: number, cantidad: number }>} items Lista de ítems.
 * @returns {Array<{ artesania_id: number, cantidad: number }>} Ítems consolidados.
 */
function consolidarItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError('Debe incluir al menos una artesanía en el pedido', 400);
  }

  const mapa = new Map();
  for (const item of items) {
    const artesaniaId = Number(item.artesania_id);
    const cantidad = Number(item.cantidad);
    if (!Number.isInteger(artesaniaId) || artesaniaId <= 0) {
      throw new AppError('Cada ítem debe tener un artesania_id válido', 400);
    }
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      throw new AppError('La cantidad de cada ítem debe ser un entero positivo', 400);
    }
    mapa.set(artesaniaId, (mapa.get(artesaniaId) || 0) + cantidad);
  }

  return Array.from(mapa.entries()).map(([artesania_id, cantidad]) => ({ artesania_id, cantidad }));
}

/**
 * Calcula cotización completa de ítems, tiempos bajo demanda y costo de envío.
 * @param {{ items: Array<{ artesania_id: number, cantidad: number }>, tipo_envio: string, destino: string }} params Datos de cotización.
 * @returns {object} Desglose de la cotización.
 */
function cotizarPedido({ items, tipo_envio = 'nacional', destino = 'La Paz' }) {
  const itemsConsolidados = consolidarItems(items);
  const tipoEnvioNorm = String(tipo_envio || 'nacional').trim().toLowerCase();
  if (tipoEnvioNorm !== 'nacional' && tipoEnvioNorm !== 'internacional') {
    throw new AppError('El tipo de envío debe ser "nacional" o "internacional"', 400);
  }
  if (!destino || String(destino).trim() === '') {
    throw new AppError('Debe especificar un destino de envío', 400);
  }

  let subtotal = 0;
  let pesoKgTotal = 0;
  const itemsCotizados = [];
  const itemsParaTiempo = [];

  for (const entrada of itemsConsolidados) {
    const pieza = queryOne(
      `SELECT
         a.*,
         u.nombre AS artesano_nombre,
         u.taller_nombre,
         u.dias_disponibilidad_extra
       FROM artesanias a
       JOIN usuarios u ON a.artesano_id = u.id
       WHERE a.id = ? AND a.eliminado = 0`,
      [entrada.artesania_id]
    );

    if (!pieza) {
      throw new AppError(`La artesanía con ID ${entrada.artesania_id} no existe o no está disponible`, 404);
    }

    if (entrada.cantidad > pieza.stock && pieza.bajo_demanda !== 1) {
      throw new AppError(
        `Stock insuficiente para "${pieza.nombre}" (disponible: ${pieza.stock}) y no admite elaboración bajo demanda`,
        400
      );
    }

    const esBajoDemanda = pieza.stock === 0 || entrada.cantidad > pieza.stock;
    const diasExtra = Number(pieza.dias_disponibilidad_extra || 0);
    const diasElaboracionItem = esBajoDemanda ? Number(pieza.dias_elaboracion) + diasExtra : 0;
    const subtotalItem = redondear2(pieza.precio * entrada.cantidad);
    const pesoItem = redondear2((pieza.peso_kg || 0.5) * entrada.cantidad);

    subtotal = redondear2(subtotal + subtotalItem);
    pesoKgTotal = redondear2(pesoKgTotal + pesoItem);

    itemsParaTiempo.push({
      cantidad: entrada.cantidad,
      stock: pieza.stock,
      dias_elaboracion: Number(pieza.dias_elaboracion),
      dias_disponibilidad_extra: diasExtra,
    });

    itemsCotizados.push({
      artesania_id: pieza.id,
      nombre: pieza.nombre,
      imagen_url: pieza.imagen_url,
      artesano_id: pieza.artesano_id,
      artesano_nombre: pieza.artesano_nombre,
      taller_nombre: pieza.taller_nombre,
      dias_disponibilidad_extra: diasExtra,
      precio_unitario: pieza.precio,
      cantidad: entrada.cantidad,
      stock: pieza.stock,
      peso_kg: pieza.peso_kg,
      subtotal_item: subtotalItem,
      es_bajo_demanda: esBajoDemanda,
      dias_elaboracion: diasElaboracionItem,
    });
  }

  const tiempos = calcularTiempoElaboracion(itemsParaTiempo, 0, tipoEnvioNorm);
  const envio = calcularCostoEnvio(tipoEnvioNorm, destino, pesoKgTotal, subtotal);
  const total = redondear2(subtotal + envio.costoEnvio);

  return {
    items: itemsCotizados,
    subtotal,
    pesoKgTotal,
    costoEnvio: envio.costoEnvio,
    moneda: envio.moneda,
    descripcionTarifa: envio.descripcionTarifa,
    total,
    ...tiempos,
  };
}

/**
 * Genera un código de rastreo único con formato ART-2026-XXXX.
 * @returns {string} Código de rastreo único.
 */
function generarCodigoRastreoUnico() {
  const maxRow = queryOne('SELECT COALESCE(MAX(id), 0) AS maxId FROM pedidos');
  let seq = 1001 + Number(maxRow ? maxRow.maxId : 0);
  let codigo = `ART-2026-${seq}`;
  while (queryOne('SELECT id FROM pedidos WHERE codigo_rastreo = ?', [codigo])) {
    seq += 1;
    codigo = `ART-2026-${seq}`;
  }
  return codigo;
}

/**
 * Obtiene ítems e historial asociados a un pedido.
 * @param {number} pedidoId ID del pedido.
 * @returns {{ items: Array<object>, historial: Array<object> }} Detalles e historial.
 */
function obtenerDetallesYHistorialPedido(pedidoId) {
  const items = queryAll(
    `SELECT
       dp.*,
       a.nombre AS artesania_nombre,
       a.imagen_url,
       a.region,
       u.nombre AS artesano_nombre,
       u.taller_nombre
     FROM detalle_pedidos dp
     JOIN artesanias a ON dp.artesania_id = a.id
     JOIN usuarios u ON dp.artesano_id = u.id
     WHERE dp.pedido_id = ?
     ORDER BY dp.id ASC`,
    [pedidoId]
  );

  const historial = queryAll(
    `SELECT id, pedido_id, estado, ubicacion, descripcion, fecha_hora
     FROM seguimiento_eventos
     WHERE pedido_id = ?
     ORDER BY id ASC`,
    [pedidoId]
  );

  return { items, historial };
}

/**
 * Crea un nuevo pedido dentro de una transacción SQLite, actualiza stock,
 * genera seguimiento y notifica a los talleres de los artesanos involucrados.
 * @param {object} datos Datos validados del pedido.
 * @param {object} usuario Cliente o usuario autenticado que realiza el pedido.
 * @returns {Promise<{ pedido: object, items: Array<object>, historial: Array<object>, qrSvg: string|null }>} Pedido creado.
 */
async function crearPedido(datos, usuario) {
  const metodoPago = String(datos.metodo_pago || '').trim().toLowerCase();
  if (!['tarjeta', 'transferencia', 'qr'].includes(metodoPago)) {
    throw new AppError('El método de pago debe ser tarjeta, transferencia o qr', 400);
  }

  if (!datos.direccion_envio || String(datos.direccion_envio).trim().length < 5) {
    throw new AppError('Debe indicar una dirección de envío válida', 400);
  }

  const db = getDb();
  let pedidoId = null;
  let codigoRastreo = '';
  let referenciaPago = '';
  let montoTotal = 0;

  db.exec('BEGIN IMMEDIATE');
  try {
    const cotizacion = cotizarPedido({
      items: datos.items,
      tipo_envio: datos.tipo_envio || 'nacional',
      destino: datos.destino,
    });

    codigoRastreo = generarCodigoRastreoUnico();
    montoTotal = cotizacion.total;

    const sufijo = String(Date.now()).slice(-6);
    const prefijos = { qr: 'QR-BOL', transferencia: 'TRF-BOL', tarjeta: 'CARD-BOL' };
    const dp = datos.datos_pago || {};
    let refExtraida = datos.referencia_pago;
    if (!refExtraida) {
      if (metodoPago === 'tarjeta' && (dp.numero || dp.numero_tarjeta)) {
        const digitos = String(dp.numero || dp.numero_tarjeta).replace(/\D/g, '');
        refExtraida = `TARJ-****-${digitos.slice(-4) || sufijo}`;
      } else if (metodoPago === 'transferencia') {
        refExtraida = dp.comprobante || dp.numero_comprobante || dp.referencia || dp.numero_operacion;
      } else if (metodoPago === 'qr') {
        refExtraida = dp.referencia || dp.codigo_transaccion || dp.comprobante;
      }
    }
    referenciaPago = refExtraida && String(refExtraida).trim() !== ''
      ? String(refExtraida).trim()
      : `${prefijos[metodoPago]}-${sufijo}`;

    const estadoFabricacion = cotizacion.esBajoDemanda ? 'Pendiente' : 'Terminado';
    const estadoEnvio = cotizacion.esBajoDemanda ? 'En taller artesanal' : 'Preparando pedido';

    const resPedido = runQuery(
      `INSERT INTO pedidos (
         codigo_rastreo, cliente_id, tipo_pedido, estado_fabricacion, estado_envio,
         tipo_envio, destino, direccion_envio, subtotal, costo_envio, total,
         dias_elaboracion_estimados, fecha_estimada_entrega, metodo_pago, referencia_pago,
         estado_pago, notas_personalizacion
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pagado', ?)`,
      [
        codigoRastreo,
        Number(usuario.id),
        cotizacion.tipoPedido,
        estadoFabricacion,
        estadoEnvio,
        String(datos.tipo_envio || 'nacional').trim().toLowerCase(),
        String(datos.destino).trim(),
        String(datos.direccion_envio).trim(),
        cotizacion.subtotal,
        cotizacion.costoEnvio,
        cotizacion.total,
        cotizacion.diasElaboracion,
        cotizacion.fechaEstimadaEntrega,
        metodoPago,
        referenciaPago,
        datos.notas_personalizacion ? String(datos.notas_personalizacion).trim() : null,
      ]
    );

    pedidoId = Number(resPedido.lastInsertRowid);

    const artesanosNotificar = new Map();

    for (const item of cotizacion.items) {
      runQuery(
        `UPDATE artesanias
         SET stock = MAX(0, stock - ?),
             actualizado_en = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [item.cantidad, item.artesania_id]
      );

      const estadoPieza = item.es_bajo_demanda ? 'Pendiente' : 'Terminado';
      runQuery(
        `INSERT INTO detalle_pedidos (
           pedido_id, artesania_id, artesano_id, cantidad, precio_unitario,
           es_bajo_demanda, dias_elaboracion, estado_pieza
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          pedidoId,
          item.artesania_id,
          item.artesano_id,
          item.cantidad,
          item.precio_unitario,
          item.es_bajo_demanda ? 1 : 0,
          item.dias_elaboracion,
          estadoPieza,
        ]
      );

      if (!artesanosNotificar.has(item.artesano_id)) {
        artesanosNotificar.set(item.artesano_id, []);
      }
      artesanosNotificar.get(item.artesano_id).push(`${item.nombre} (x${item.cantidad})`);
    }

    const descEvento = cotizacion.esBajoDemanda
      ? `Pago verificado (${metodoPago.toUpperCase()}). Pedido bajo demanda asignado al taller (${cotizacion.diasElaboracion} días est.).`
      : `Pago verificado (${metodoPago.toUpperCase()}). Piezas en stock listas para despacho.`;

    runQuery(
      `INSERT INTO seguimiento_eventos (pedido_id, estado, ubicacion, descripcion)
       VALUES (?, ?, ?, ?)`,
      [
        pedidoId,
        cotizacion.esBajoDemanda ? 'En preparación de material' : 'Confirmado',
        'Plataforma Artesanías Online - Bolivia',
        descEvento,
      ]
    );

    for (const [artesanoId, nombresPiezas] of artesanosNotificar.entries()) {
      runQuery(
        `INSERT INTO notificaciones_taller (artesano_id, pedido_id, mensaje, leida)
         VALUES (?, ?, ?, 0)`,
        [
          artesanoId,
          pedidoId,
          `Nuevo pedido ${codigoRastreo} (${cotizacion.tipoPedido.replace('_', ' ')}): ${nombresPiezas.join(', ')}.`,
        ]
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  let qrSvg = null;
  if (metodoPago === 'qr') {
    qrSvg = await generarCodigoQRPago(referenciaPago, montoTotal, `Pedido ${codigoRastreo}`);
  }

  const pedido = queryOne(
    `SELECT p.*, u.nombre AS cliente_nombre, u.email AS cliente_email
     FROM pedidos p
     JOIN usuarios u ON p.cliente_id = u.id
     WHERE p.id = ?`,
    [pedidoId]
  );
  const { items, historial } = obtenerDetallesYHistorialPedido(pedidoId);

  return { pedido, items, historial, qrSvg };
}

/**
 * Lista pedidos visibles según el rol del usuario autenticado.
 * @param {object} usuario Usuario autenticado.
 * @returns {Array<object>} Lista de pedidos con sus ítems.
 */
function listarPedidos(usuario) {
  let pedidos = [];

  if (usuario.rol === 'admin') {
    pedidos = queryAll(
      `SELECT p.*, u.nombre AS cliente_nombre, u.email AS cliente_email
       FROM pedidos p
       JOIN usuarios u ON p.cliente_id = u.id
       ORDER BY p.id DESC`
    );
  } else if (usuario.rol === 'artesano') {
    pedidos = queryAll(
      `SELECT DISTINCT p.*, u.nombre AS cliente_nombre, u.email AS cliente_email
       FROM pedidos p
       JOIN usuarios u ON p.cliente_id = u.id
       JOIN detalle_pedidos dp ON dp.pedido_id = p.id
       WHERE dp.artesano_id = ?
       ORDER BY p.id DESC`,
      [Number(usuario.id)]
    );
  } else {
    pedidos = queryAll(
      `SELECT p.*, u.nombre AS cliente_nombre, u.email AS cliente_email
       FROM pedidos p
       JOIN usuarios u ON p.cliente_id = u.id
       WHERE p.cliente_id = ?
       ORDER BY p.id DESC`,
      [Number(usuario.id)]
    );
  }

  return pedidos.map((pedido) => {
    const { items } = obtenerDetallesYHistorialPedido(pedido.id);
    return { ...pedido, items };
  });
}

/**
 * Obtiene un pedido específico verificando permisos del usuario.
 * @param {number|string} id ID del pedido.
 * @param {object} usuario Usuario autenticado.
 * @returns {Promise<{ pedido: object, items: Array<object>, historial: Array<object>, qrSvg: string|null }>} Detalle del pedido.
 */
async function obtenerPedidoPorId(id, usuario) {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    throw new AppError('ID de pedido inválido', 400);
  }

  const pedido = queryOne(
    `SELECT p.*, u.nombre AS cliente_nombre, u.email AS cliente_email
     FROM pedidos p
     JOIN usuarios u ON p.cliente_id = u.id
     WHERE p.id = ?`,
    [numId]
  );

  if (!pedido) {
    throw new AppError('Pedido no encontrado', 404);
  }

  const { items, historial } = obtenerDetallesYHistorialPedido(numId);

  if (usuario.rol === 'cliente' && Number(pedido.cliente_id) !== Number(usuario.id)) {
    throw new AppError('No tienes permisos para ver este pedido', 403);
  }

  if (usuario.rol === 'artesano') {
    const participa = items.some((it) => Number(it.artesano_id) === Number(usuario.id));
    if (!participa && Number(pedido.cliente_id) !== Number(usuario.id)) {
      throw new AppError('No tienes permisos para ver este pedido', 403);
    }
  }

  let qrSvg = null;
  if (pedido.metodo_pago === 'qr') {
    qrSvg = await generarCodigoQRPago(pedido.referencia_pago, pedido.total, `Pedido ${pedido.codigo_rastreo}`);
  }

  return { pedido, items, historial, qrSvg };
}

/**
 * Rastrea un pedido públicamente mediante su código de rastreo sin exponer datos sensibles.
 * @param {string} codigo Código de rastreo (ej. ART-2026-1001).
 * @returns {{ pedido: object, items: Array<object>, historial: Array<object> }} Información pública de seguimiento.
 */
function rastrearPorCodigo(codigo) {
  const codigoLimpio = String(codigo || '').trim();
  if (!codigoLimpio) {
    throw new AppError('Debe proporcionar un código de rastreo', 400);
  }

  const pedido = queryOne(
    `SELECT
       id, codigo_rastreo, tipo_pedido, estado_fabricacion, estado_envio,
       tipo_envio, destino, dias_elaboracion_estimados, fecha_estimada_entrega,
       creado_en, actualizado_en
     FROM pedidos
     WHERE UPPER(codigo_rastreo) = UPPER(?)`,
    [codigoLimpio]
  );

  if (!pedido) {
    throw new AppError(`No se encontró ningún pedido con el código "${codigoLimpio}"`, 404);
  }

  const items = queryAll(
    `SELECT
       dp.id, dp.artesania_id, dp.cantidad, dp.es_bajo_demanda,
       dp.dias_elaboracion, dp.estado_pieza,
       a.nombre AS artesania_nombre, a.imagen_url,
       u.taller_nombre
     FROM detalle_pedidos dp
     JOIN artesanias a ON dp.artesania_id = a.id
     JOIN usuarios u ON dp.artesano_id = u.id
     WHERE dp.pedido_id = ?
     ORDER BY dp.id ASC`,
    [pedido.id]
  );

  const historial = queryAll(
    `SELECT id, estado, ubicacion, descripcion, fecha_hora
     FROM seguimiento_eventos
     WHERE pedido_id = ?
     ORDER BY id ASC`,
    [pedido.id]
  );

  return { pedido, items, historial };
}

/**
 * Actualiza el estado de fabricación/envío de un pedido y registra un evento de seguimiento.
 * @param {number|string} id ID del pedido.
 * @param {object} datos Nuevos estados y detalle del evento.
 * @param {object} usuario Usuario autenticado (admin o artesano participante).
 * @returns {Promise<{ pedido: object, items: Array<object>, historial: Array<object>, qrSvg: string|null }>} Pedido actualizado.
 */
async function actualizarEstadoPedido(
  id,
  { estado_fabricacion, estado_envio, ubicacion, descripcion },
  usuario
) {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    throw new AppError('ID de pedido inválido', 400);
  }

  const pedido = queryOne('SELECT * FROM pedidos WHERE id = ?', [numId]);
  if (!pedido) {
    throw new AppError('Pedido no encontrado', 404);
  }

  if (usuario.rol !== 'admin') {
    const participa = queryOne(
      'SELECT id FROM detalle_pedidos WHERE pedido_id = ? AND artesano_id = ?',
      [numId, Number(usuario.id)]
    );
    if (!participa) {
      throw new AppError('No tienes permisos para actualizar este pedido', 403);
    }
  }

  const nuevoEstadoFab = estado_fabricacion ? String(estado_fabricacion).trim() : pedido.estado_fabricacion;
  const nuevoEstadoEnv = estado_envio ? String(estado_envio).trim() : pedido.estado_envio;

  runQuery(
    `UPDATE pedidos
     SET estado_fabricacion = ?,
         estado_envio = ?,
         actualizado_en = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [nuevoEstadoFab, nuevoEstadoEnv, numId]
  );

  if (estado_fabricacion) {
    if (usuario.rol === 'admin') {
      runQuery('UPDATE detalle_pedidos SET estado_pieza = ? WHERE pedido_id = ?', [nuevoEstadoFab, numId]);
    } else {
      runQuery(
        'UPDATE detalle_pedidos SET estado_pieza = ? WHERE pedido_id = ? AND artesano_id = ?',
        [nuevoEstadoFab, numId, Number(usuario.id)]
      );
    }
  }

  const estadoEvento = String(estado_fabricacion || estado_envio || 'Actualización').trim();
  const ubicacionEvento = ubicacion && String(ubicacion).trim() !== ''
    ? String(ubicacion).trim()
    : (usuario.taller_nombre || 'Taller Artesanal');
  const descripcionEvento = descripcion && String(descripcion).trim() !== ''
    ? String(descripcion).trim()
    : `Estado actualizado a "${nuevoEstadoFab}" (${nuevoEstadoEnv}).`;

  runQuery(
    `INSERT INTO seguimiento_eventos (pedido_id, estado, ubicacion, descripcion)
     VALUES (?, ?, ?, ?)`,
    [numId, estadoEvento, ubicacionEvento, descripcionEvento]
  );

  return obtenerPedidoPorId(numId, usuario);
}

/**
 * Cancela un pedido antes de que sea despachado/entregado, restaura el stock de piezas en inventario,
 * actualiza su estado de pago a Reembolsado, registra el evento de seguimiento y notifica a los talleres.
 * @param {number|string} id ID del pedido.
 * @param {{ motivo?: string }} datos Motivo opcional de cancelación.
 * @param {object} usuario Usuario autenticado (dueño del pedido, artesano participante o admin).
 * @returns {Promise<{ pedido: object, items: Array<object>, historial: Array<object>, qrSvg: string|null }>} Pedido cancelado.
 */
async function cancelarPedido(id, { motivo } = {}, usuario) {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    throw new AppError('ID de pedido inválido', 400);
  }

  const pedido = queryOne('SELECT * FROM pedidos WHERE id = ?', [numId]);
  if (!pedido) {
    throw new AppError('Pedido no encontrado', 404);
  }

  const esAdmin = usuario.rol === 'admin';
  const esDueno = Number(pedido.cliente_id) === Number(usuario.id);
  let esArtesanoParticipante = false;
  if (usuario.rol === 'artesano') {
    const participa = queryOne(
      'SELECT id FROM detalle_pedidos WHERE pedido_id = ? AND artesano_id = ?',
      [numId, Number(usuario.id)]
    );
    esArtesanoParticipante = Boolean(participa);
  }

  if (!esAdmin && !esDueno && !esArtesanoParticipante) {
    throw new AppError('No tienes permisos para cancelar este pedido', 403);
  }

  const estadoFab = String(pedido.estado_fabricacion || '').toLowerCase();
  const estadoEnv = String(pedido.estado_envio || '').toLowerCase();

  if (estadoFab === 'cancelado' || estadoEnv === 'cancelado') {
    throw new AppError('Este pedido ya se encuentra cancelado', 400);
  }

  const estadosNoCancelables = ['enviado', 'en tránsito', 'en transito', 'entregado'];
  if (estadosNoCancelables.some((st) => estadoFab.includes(st) || estadoEnv.includes(st))) {
    throw new AppError(
      'No es posible cancelar un pedido que ya fue despachado, está en tránsito o fue entregado',
      400
    );
  }

  const motivoLimpio =
    motivo && String(motivo).trim() !== ''
      ? String(motivo).trim().slice(0, 300)
      : `Pedido cancelado por ${usuario.nombre} (${usuario.rol}). Reembolso en proceso.`;

  const detalles = queryAll('SELECT * FROM detalle_pedidos WHERE pedido_id = ?', [numId]);
  const db = getDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    runQuery(
      `UPDATE pedidos
       SET estado_fabricacion = 'Cancelado',
           estado_envio = 'Cancelado',
           estado_pago = 'Reembolsado',
           actualizado_en = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [numId]
    );

    runQuery("UPDATE detalle_pedidos SET estado_pieza = 'Cancelado' WHERE pedido_id = ?", [numId]);

    const artesanosNotificados = new Set();
    for (const det of detalles) {
      if (Number(det.es_bajo_demanda) === 0) {
        runQuery(
          `UPDATE artesanias
           SET stock = stock + ?,
               actualizado_en = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [Number(det.cantidad), Number(det.artesania_id)]
        );
      }
      artesanosNotificados.add(Number(det.artesano_id));
    }

    runQuery(
      `INSERT INTO seguimiento_eventos (pedido_id, estado, ubicacion, descripcion)
       VALUES (?, 'Cancelado', 'Atención al Cliente - Artesanías Online', ?)`,
      [numId, motivoLimpio]
    );

    for (const artesanoId of artesanosNotificados) {
      runQuery(
        `INSERT INTO notificaciones_taller (artesano_id, pedido_id, mensaje, leida)
         VALUES (?, ?, ?, 0)`,
        [
          artesanoId,
          numId,
          `Pedido ${pedido.codigo_rastreo} cancelado: ${motivoLimpio}`,
        ]
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return obtenerPedidoPorId(numId, usuario);
}

module.exports = {
  cotizarPedido,
  crearPedido,
  listarPedidos,
  obtenerPedidoPorId,
  rastrearPorCodigo,
  actualizarEstadoPedido,
  cancelarPedido,
};
