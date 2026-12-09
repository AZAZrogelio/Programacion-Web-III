import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  FileDown,
  Package,
  ShoppingBag,
  Coins,
  Hammer,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { apiRequest, descargarPdf } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatearMoneda } from '../utils/formatters';

const COLORES_GRAFICOS = ['#8B3A1D', '#D97706', '#2563EB', '#059669', '#7C3AED', '#DC2626'];

/**
 * Normaliza la respuesta de /api/estadisticas para soportar variaciones de nombres de campos.
 * @param {object} raw Respuesta JSON cruda del backend.
 * @returns {object} Estructura normalizada con KPIs y series para gráficos.
 */
function normalizarEstadisticas(raw) {
  const data = raw?.data || raw || {};
  const k = data.kpis || data.resumen || data;

  const ventasRaw = data.ventasPorCategoria || data.ventas_por_categoria || [];
  const pedidosRaw = data.pedidosPorEstado || data.pedidos_por_estado || [];
  const ingresosRaw = data.ingresosMensuales || data.ingresos_mensuales || [];
  const accesosRaw = data.accesosPorEvento || data.accesos_por_evento || [];

  return {
    kpis: {
      totalArtesanias: Number(k.totalArtesanias ?? k.total_artesanias ?? 0),
      totalPedidos: Number(k.totalPedidos ?? k.total_pedidos ?? 0),
      ingresosTotales: Number(k.ingresosTotales ?? k.ingresos_totales ?? k.totalIngresos ?? 0),
      pedidosBajoDemanda: Number(k.pedidosBajoDemanda ?? k.pedidos_bajo_demanda ?? k.bajoDemanda ?? 0),
    },
    ventasPorCategoria: ventasRaw.map((item) => ({
      nombre: item.categoria || item.nombre || 'Sin categoría',
      total: Number(item.total_ventas ?? item.ingresos ?? item.total ?? item.monto ?? 0),
      cantidad: Number(item.cantidad ?? item.unidades ?? 0),
    })),
    pedidosPorEstado: pedidosRaw.map((item) => ({
      nombre: item.estado || item.nombre || 'Otro',
      cantidad: Number(item.cantidad ?? item.total ?? 0),
    })),
    ingresosMensuales: ingresosRaw.map((item) => ({
      mes: item.mes || item.periodo || item.fecha || 'Sin fecha',
      ingresos: Number(item.ingresos ?? item.total ?? item.monto ?? 0),
    })),
    accesosPorEvento: accesosRaw.map((item) => ({
      evento: item.evento || item.nombre || 'Otro',
      cantidad: Number(item.cantidad ?? item.total ?? 0),
    })),
  };
}

/**
 * Página de Estadísticas, Gráficos interactivos (Recharts) y descarga de Reportes en PDF.
 * @returns {JSX.Element}
 */
export default function EstadisticasReportesPage() {
  const { hasRole } = useAuth();
  const esAdmin = hasRole('admin');

  const [stats, setStats] = useState(() => normalizarEstadisticas({}));
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [descargandoKey, setDescargandoKey] = useState('');

  const cargarEstadisticas = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const res = await apiRequest('/api/estadisticas', { auth: true });
      setStats(normalizarEstadisticas(res));
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      setError(payload?.message || err?.message || 'No se pudieron cargar las estadísticas.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarEstadisticas();
  }, [cargarEstadisticas]);

  const handleDescargar = async (key, path, filename) => {
    setError('');
    setDescargandoKey(key);
    try {
      await descargarPdf(path, filename);
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      setError(payload?.message || err?.message || `Error al descargar ${filename}.`);
    } finally {
      setDescargandoKey('');
    }
  };

  return (
    <div>
      <div
        className="page-header"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <BarChart3 size={26} />
            Estadísticas y Reportes PDF
          </h1>
          <p style={{ color: '#6b7280', marginTop: '0.25rem' }}>
            Indicadores clave de ventas, fabricación artesanal, accesos y reportes descargables.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={cargarEstadisticas}
          disabled={cargando}
        >
          <RefreshCw size={16} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
          Actualizar datos
        </button>
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Tarjetas KPI */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: '#6b7280', fontSize: '0.9rem' }}>Total Artesanías</span>
            <Package size={20} color="#8B3A1D" />
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.4rem' }}>
            {cargando ? '...' : stats.kpis.totalArtesanias}
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: '#6b7280', fontSize: '0.9rem' }}>Total Pedidos</span>
            <ShoppingBag size={20} color="#2563EB" />
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.4rem' }}>
            {cargando ? '...' : stats.kpis.totalPedidos}
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: '#6b7280', fontSize: '0.9rem' }}>Ingresos Totales</span>
            <Coins size={20} color="#059669" />
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.4rem' }}>
            {cargando ? '...' : formatearMoneda(stats.kpis.ingresosTotales)}
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: '#6b7280', fontSize: '0.9rem' }}>Pedidos Bajo Demanda</span>
            <Hammer size={20} color="#D97706" />
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.4rem' }}>
            {cargando ? '...' : stats.kpis.pedidosBajoDemanda}
          </div>
        </div>
      </div>

      {/* Gráficos Recharts */}
      <div className="grid-2" style={{ gap: '1.25rem', marginBottom: '1.5rem' }}>
        <div className="card">
          <h2 style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>Ventas por Categoría (Bs.)</h2>
          {stats.ventasPorCategoria.length === 0 ? (
            <p style={{ color: '#6b7280', padding: '2rem 0', textAlign: 'center' }}>
              Sin datos de ventas por categoría todavía.
            </p>
          ) : (
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.ventasPorCategoria} margin={{ top: 10, right: 16, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="nombre" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value) => formatearMoneda(value)} />
                  <Legend />
                  <Bar dataKey="total" name="Ventas (Bs.)" fill="#8B3A1D" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <h2 style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>Pedidos por Estado</h2>
          {stats.pedidosPorEstado.length === 0 ? (
            <p style={{ color: '#6b7280', padding: '2rem 0', textAlign: 'center' }}>
              Sin datos de pedidos por estado todavía.
            </p>
          ) : (
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.pedidosPorEstado}
                    dataKey="cantidad"
                    nameKey="nombre"
                    cx="50%"
                    cy="50%"
                    outerRadius={95}
                    label={({ nombre, cantidad }) => `${nombre}: ${cantidad}`}
                  >
                    {stats.pedidosPorEstado.map((entry, idx) => (
                      <Cell
                        key={`${entry.nombre}-${idx}`}
                        fill={COLORES_GRAFICOS[idx % COLORES_GRAFICOS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="grid-2" style={{ gap: '1.25rem', marginBottom: '1.5rem' }}>
        <div className="card">
          <h2 style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>Ingresos Mensuales (Bs.)</h2>
          {stats.ingresosMensuales.length === 0 ? (
            <p style={{ color: '#6b7280', padding: '2rem 0', textAlign: 'center' }}>
              Sin ingresos mensuales registrados todavía.
            </p>
          ) : (
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.ingresosMensuales} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value) => formatearMoneda(value)} />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="ingresos"
                    name="Ingresos (Bs.)"
                    stroke="#059669"
                    fill="#a7f3d0"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <h2 style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>Accesos al Sistema por Evento</h2>
          {stats.accesosPorEvento.length === 0 ? (
            <p style={{ color: '#6b7280', padding: '2rem 0', textAlign: 'center' }}>
              Sin registros de acceso disponibles.
            </p>
          ) : (
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.accesosPorEvento} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="evento" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="cantidad" name="Eventos" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Sección Reportes en PDF */}
      <div className="card">
        <h2 style={{ fontSize: '1.15rem', marginBottom: '0.35rem' }}>Reportes en PDF</h2>
        <p style={{ color: '#6b7280', marginBottom: '1rem', fontSize: '0.92rem' }}>
          Genera y descarga documentos PDF listos para impresión y auditoría.
        </p>

        <div className="grid-3" style={{ gap: '1rem' }}>
          <div
            style={{
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '0.75rem',
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem' }}>Catálogo Completo</h3>
              <p style={{ color: '#6b7280', fontSize: '0.85rem', marginTop: '0.35rem' }}>
                Listado oficial de artesanías activas, precios, regiones y tiempos de elaboración.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                handleDescargar('catalogo', '/api/reportes/pdf/catalogo', 'reporte-catalogo-artesanias.pdf')
              }
              disabled={descargandoKey === 'catalogo'}
            >
              <FileDown size={16} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
              {descargandoKey === 'catalogo' ? 'Descargando...' : 'Descargar Catálogo PDF'}
            </button>
          </div>

          <div
            style={{
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '0.75rem',
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem' }}>Pedidos y Ventas</h3>
              <p style={{ color: '#6b7280', fontSize: '0.85rem', marginTop: '0.35rem' }}>
                Detalle de órdenes en stock y bajo demanda, estados de entrega y totales recaudados.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                handleDescargar('pedidos', '/api/reportes/pdf/pedidos', 'reporte-pedidos-ventas.pdf')
              }
              disabled={descargandoKey === 'pedidos'}
            >
              <FileDown size={16} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
              {descargandoKey === 'pedidos' ? 'Descargando...' : 'Descargar Pedidos PDF'}
            </button>
          </div>

          {esAdmin && (
            <div
              style={{
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
                padding: '1rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '0.75rem',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem' }}>Logs de Acceso</h3>
                <p style={{ color: '#6b7280', fontSize: '0.85rem', marginTop: '0.35rem' }}>
                  Bitácora completa de ingresos, salidas, intentos fallidos y bloqueos (solo Admin).
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  handleDescargar('logs', '/api/reportes/pdf/logs', 'reporte-logs-acceso.pdf')
                }
                disabled={descargandoKey === 'logs'}
              >
                <FileDown size={16} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
                {descargandoKey === 'logs' ? 'Descargando...' : 'Descargar Logs PDF'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
