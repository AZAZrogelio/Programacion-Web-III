const { queryAll, queryOne } = require('../db/connection');

/**
 * Calcula estadísticas y métricas generales para el panel administrativo y gráficos.
 * @returns {object} KPIs y series agregadas de ventas, pedidos y accesos.
 */
function obtenerEstadisticasGenerales() {
  const totalArtesaniasRow = queryOne('SELECT COUNT(*) AS total FROM artesanias');
  const artesaniasActivasRow = queryOne('SELECT COUNT(*) AS total FROM artesanias WHERE eliminado = 0');
  const totalPedidosRow = queryOne('SELECT COUNT(*) AS total FROM pedidos');
  const ingresosTotalesRow = queryOne('SELECT COALESCE(SUM(total), 0) AS total FROM pedidos');
  const pedidosBajoDemandaRow = queryOne(
    "SELECT COUNT(*) AS total FROM pedidos WHERE tipo_pedido IN ('bajo_demanda', 'mixto')"
  );
  const clientesRegistradosRow = queryOne(
    "SELECT COUNT(*) AS total FROM usuarios WHERE rol = 'cliente' AND eliminado = 0"
  );

  const ventasPorCategoria = queryAll(
    `SELECT
       c.nombre AS categoria,
       COALESCE(SUM(dp.cantidad), 0) AS unidades,
       COALESCE(SUM(dp.cantidad * dp.precio_unitario), 0) AS ingresos
     FROM categorias c
     LEFT JOIN artesanias a ON a.categoria_id = c.id
     LEFT JOIN detalle_pedidos dp ON dp.artesania_id = a.id
     WHERE c.eliminado = 0
     GROUP BY c.id, c.nombre
     ORDER BY ingresos DESC, c.nombre ASC`
  );

  const pedidosPorEstado = queryAll(
    `SELECT
       estado_fabricacion AS estado,
       COUNT(*) AS cantidad
     FROM pedidos
     GROUP BY estado_fabricacion
     ORDER BY cantidad DESC`
  );

  const ingresosMensuales = queryAll(
    `SELECT
       strftime('%Y-%m', creado_en) AS mes,
       COUNT(*) AS pedidos,
       COALESCE(SUM(total), 0) AS ingresos
     FROM pedidos
     GROUP BY strftime('%Y-%m', creado_en)
     ORDER BY mes ASC`
  );

  const distribucionTipoPedido = queryAll(
    `SELECT
       tipo_pedido AS tipo,
       COUNT(*) AS cantidad
     FROM pedidos
     GROUP BY tipo_pedido
     ORDER BY cantidad DESC`
  );

  const accesosPorEvento = queryAll(
    `SELECT
       evento,
       COUNT(*) AS cantidad
     FROM logs_acceso
     GROUP BY evento
     ORDER BY cantidad DESC`
  );

  return {
    kpis: {
      totalArtesanias: Number(totalArtesaniasRow ? totalArtesaniasRow.total : 0),
      artesaniasActivas: Number(artesaniasActivasRow ? artesaniasActivasRow.total : 0),
      totalPedidos: Number(totalPedidosRow ? totalPedidosRow.total : 0),
      ingresosTotales: Number(ingresosTotalesRow ? ingresosTotalesRow.total : 0),
      pedidosBajoDemanda: Number(pedidosBajoDemandaRow ? pedidosBajoDemandaRow.total : 0),
      clientesRegistrados: Number(clientesRegistradosRow ? clientesRegistradosRow.total : 0),
    },
    ventasPorCategoria,
    pedidosPorEstado,
    ingresosMensuales,
    distribucionTipoPedido,
    accesosPorEvento,
  };
}

module.exports = {
  obtenerEstadisticasGenerales,
};
