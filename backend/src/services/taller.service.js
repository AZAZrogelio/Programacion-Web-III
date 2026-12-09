const { queryAll, queryOne, runQuery } = require('../db/connection');
const { AppError } = require('../middleware/error.middleware');

/**
 * Obtiene el resumen completo del panel del artesano (perfil, notificaciones, pedidos pendientes, piezas y métricas).
 * @param {object} usuario Usuario autenticado (artesano o admin).
 * @returns {object} Resumen operativo del taller.
 */
function obtenerResumenTaller(usuario) {
  const artesano = queryOne(
    `SELECT id, nombre, email, rol, taller_nombre, dias_disponibilidad_extra, creado_en
     FROM usuarios
     WHERE id = ? AND eliminado = 0`,
    [Number(usuario.id)]
  );

  if (!artesano) {
    throw new AppError('Usuario del taller no encontrado', 404);
  }

  const esAdmin = usuario.rol === 'admin';

  const notificaciones = esAdmin
    ? queryAll(
        `SELECT n.*, p.codigo_rastreo
         FROM notificaciones_taller n
         LEFT JOIN pedidos p ON n.pedido_id = p.id
         ORDER BY n.leida ASC, n.id DESC
         LIMIT 40`
      )
    : queryAll(
        `SELECT n.*, p.codigo_rastreo
         FROM notificaciones_taller n
         LEFT JOIN pedidos p ON n.pedido_id = p.id
         WHERE n.artesano_id = ?
         ORDER BY n.leida ASC, n.id DESC
         LIMIT 40`,
        [Number(usuario.id)]
      );

  const pedidosBase = esAdmin
    ? queryAll(
        `SELECT p.*, u.nombre AS cliente_nombre
         FROM pedidos p
         JOIN usuarios u ON p.cliente_id = u.id
         WHERE p.estado_envio != 'Entregado'
         ORDER BY p.id DESC`
      )
    : queryAll(
        `SELECT DISTINCT p.*, u.nombre AS cliente_nombre
         FROM pedidos p
         JOIN usuarios u ON p.cliente_id = u.id
         JOIN detalle_pedidos dp ON dp.pedido_id = p.id
         WHERE dp.artesano_id = ?
         ORDER BY p.id DESC`,
        [Number(usuario.id)]
      );

  const pedidosPendientes = pedidosBase.map((pedido) => {
    const items = esAdmin
      ? queryAll(
          `SELECT dp.*, a.nombre AS artesania_nombre, a.imagen_url
           FROM detalle_pedidos dp
           JOIN artesanias a ON dp.artesania_id = a.id
           WHERE dp.pedido_id = ?`,
          [pedido.id]
        )
      : queryAll(
          `SELECT dp.*, a.nombre AS artesania_nombre, a.imagen_url
           FROM detalle_pedidos dp
           JOIN artesanias a ON dp.artesania_id = a.id
           WHERE dp.pedido_id = ? AND dp.artesano_id = ?`,
          [pedido.id, Number(usuario.id)]
        );
    return { ...pedido, items };
  });

  const misArtesanias = esAdmin
    ? queryAll(
        `SELECT a.*, c.nombre AS categoria_nombre
         FROM artesanias a
         JOIN categorias c ON a.categoria_id = c.id
         WHERE a.eliminado = 0
         ORDER BY a.id DESC`
      )
    : queryAll(
        `SELECT a.*, c.nombre AS categoria_nombre
         FROM artesanias a
         JOIN categorias c ON a.categoria_id = c.id
         WHERE a.artesano_id = ? AND a.eliminado = 0
         ORDER BY a.id DESC`,
        [Number(usuario.id)]
      );

  const ingresosRow = esAdmin
    ? queryOne('SELECT COALESCE(SUM(cantidad * precio_unitario), 0) AS total FROM detalle_pedidos')
    : queryOne(
        'SELECT COALESCE(SUM(cantidad * precio_unitario), 0) AS total FROM detalle_pedidos WHERE artesano_id = ?',
        [Number(usuario.id)]
      );

  const estadisticasTaller = {
    totalPiezasActivas: misArtesanias.length,
    piezasBajoDemanda: misArtesanias.filter((a) => a.stock === 0 || a.bajo_demanda === 1).length,
    pedidosPendientesCount: pedidosPendientes.filter((p) => p.estado_envio !== 'Entregado').length,
    notificacionesNoLeidas: notificaciones.filter((n) => n.leida === 0).length,
    ingresosEstimadosTaller: Number(ingresosRow ? ingresosRow.total : 0),
  };

  return {
    artesano,
    notificaciones,
    pedidosPendientes,
    misArtesanias,
    estadisticasTaller,
  };
}

/**
 * Marca una notificación del taller como leída.
 * @param {number|string} notificacionId ID de la notificación.
 * @param {object} usuario Usuario autenticado.
 * @returns {object} Notificación actualizada.
 */
function marcarNotificacionLeida(notificacionId, usuario) {
  const numId = Number(notificacionId);
  if (!Number.isInteger(numId) || numId <= 0) {
    throw new AppError('ID de notificación inválido', 400);
  }

  const notif = queryOne('SELECT * FROM notificaciones_taller WHERE id = ?', [numId]);
  if (!notif) {
    throw new AppError('Notificación no encontrada', 404);
  }

  if (usuario.rol !== 'admin' && Number(notif.artesano_id) !== Number(usuario.id)) {
    throw new AppError('No tienes permisos para modificar esta notificación', 403);
  }

  runQuery('UPDATE notificaciones_taller SET leida = 1 WHERE id = ?', [numId]);

  return queryOne('SELECT * FROM notificaciones_taller WHERE id = ?', [numId]);
}

/**
 * Actualiza los días de disponibilidad extra y el nombre del taller del artesano.
 * @param {object} usuario Usuario autenticado.
 * @param {{ dias_disponibilidad_extra?: number, taller_nombre?: string }} datos Campos a actualizar.
 * @returns {object} Perfil actualizado del artesano.
 */
function actualizarDisponibilidadArtesano(usuario, { dias_disponibilidad_extra, taller_nombre }) {
  const actual = queryOne(
    'SELECT id, nombre, email, rol, taller_nombre, dias_disponibilidad_extra FROM usuarios WHERE id = ? AND eliminado = 0',
    [Number(usuario.id)]
  );

  if (!actual) {
    throw new AppError('Usuario no encontrado', 404);
  }

  let diasExtra = actual.dias_disponibilidad_extra;
  if (dias_disponibilidad_extra !== undefined) {
    const parsed = Number(dias_disponibilidad_extra);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 90) {
      throw new AppError('Los días de disponibilidad extra deben ser un entero entre 0 y 90', 400);
    }
    diasExtra = parsed;
  }

  const nombreTaller =
    taller_nombre !== undefined && String(taller_nombre).trim() !== ''
      ? String(taller_nombre).trim()
      : actual.taller_nombre;

  runQuery(
    `UPDATE usuarios
     SET dias_disponibilidad_extra = ?,
         taller_nombre = ?
     WHERE id = ?`,
    [diasExtra, nombreTaller, Number(usuario.id)]
  );

  return queryOne(
    'SELECT id, nombre, email, rol, taller_nombre, dias_disponibilidad_extra FROM usuarios WHERE id = ?',
    [Number(usuario.id)]
  );
}

module.exports = {
  obtenerResumenTaller,
  marcarNotificacionLeida,
  actualizarDisponibilidadArtesano,
};
