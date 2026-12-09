import React, { useState, useEffect, useCallback } from 'react';
import { ShieldAlert, FileDown, Search, RotateCcw, RefreshCw } from 'lucide-react';
import { apiRequest, descargarPdf } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatearFecha, obtenerColorEstado } from '../utils/formatters';
import FormField from '../components/common/FormField';

const EVENTO_BADGE_MAP = {
  ingreso: { label: 'Ingreso', className: 'badge badge-success', bg: '#dcfce7', color: '#166534' },
  salida: { label: 'Salida', className: 'badge badge-info', bg: '#dbeafe', color: '#1e40af' },
  intento_fallido: {
    label: 'Intento fallido',
    className: 'badge badge-warning',
    bg: '#fef3c7',
    color: '#92400e',
  },
  bloqueo: { label: 'Bloqueo', className: 'badge badge-danger', bg: '#fee2e2', color: '#991b1b' },
};

/**
 * Resuelve la clase CSS y estilo para el badge de evento de acceso.
 * @param {string} evento Nombre del evento ('ingreso', 'salida', 'intento_fallido', 'bloqueo').
 * @returns {{ label: string, className: string, style: React.CSSProperties }}
 */
function obtenerEstiloEvento(evento) {
  const conf = EVENTO_BADGE_MAP[evento];
  const colorFmt = typeof obtenerColorEstado === 'function' ? obtenerColorEstado(evento) : '';

  if (conf) {
    return {
      label: conf.label,
      className: conf.className,
      style: {
        backgroundColor: conf.bg,
        color: conf.color,
        fontWeight: 600,
      },
    };
  }

  return {
    label: evento || 'Desconocido',
    className: typeof colorFmt === 'string' && colorFmt.startsWith('badge-') ? `badge ${colorFmt}` : 'badge',
    style: {},
  };
}

/**
 * Página de visualización y filtrado de logs de acceso del sistema
 * (ingreso, salida, intento_fallido, bloqueo) con exportación a PDF para administradores.
 * @returns {JSX.Element}
 */
export default function LogsAccesoPage() {
  const { hasRole } = useAuth();
  const esAdmin = hasRole('admin');

  const [logs, setLogs] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [descargando, setDescargando] = useState(false);
  const [error, setError] = useState('');

  const [filtros, setFiltros] = useState({
    evento: '',
    usuario_email: '',
    desde: '',
    hasta: '',
  });

  const cargarLogs = useCallback(async (filtrosActuales) => {
    setCargando(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (filtrosActuales.evento) params.set('evento', filtrosActuales.evento);
      if (filtrosActuales.usuario_email.trim()) {
        params.set('usuario_email', filtrosActuales.usuario_email.trim());
      }
      if (filtrosActuales.desde) params.set('desde', filtrosActuales.desde);
      if (filtrosActuales.hasta) params.set('hasta', filtrosActuales.hasta);

      const query = params.toString();
      const res = await apiRequest(`/api/logs${query ? `?${query}` : ''}`, { auth: true });
      const lista = Array.isArray(res) ? res : res?.logs || res?.data || [];
      setLogs(lista);
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      setError(payload?.message || err?.message || 'No se pudieron cargar los logs de acceso.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarLogs({ evento: '', usuario_email: '', desde: '', hasta: '' });
  }, [cargarLogs]);

  const handleFiltrar = (e) => {
    e.preventDefault();
    cargarLogs(filtros);
  };

  const handleLimpiar = () => {
    const limpios = { evento: '', usuario_email: '', desde: '', hasta: '' };
    setFiltros(limpios);
    cargarLogs(limpios);
  };

  const handleDescargarPdf = async () => {
    setDescargando(true);
    setError('');
    try {
      await descargarPdf('/api/reportes/pdf/logs', 'reporte-logs-acceso.pdf');
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      setError(payload?.message || err?.message || 'No se pudo descargar el reporte PDF de logs.');
    } finally {
      setDescargando(false);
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
            <ShieldAlert size={26} />
            Logs de Acceso y Seguridad
          </h1>
          <p style={{ color: '#6b7280', marginTop: '0.25rem' }}>
            Auditoría de ingresos, salidas, intentos fallidos y bloqueos temporales.
          </p>
        </div>

        {esAdmin && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleDescargarPdf}
            disabled={descargando}
          >
            <FileDown size={18} style={{ marginRight: '0.4rem', verticalAlign: 'text-bottom' }} />
            {descargando ? 'Generando PDF...' : 'Descargar Reporte PDF'}
          </button>
        )}
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <form onSubmit={handleFiltrar}>
          <div className="grid-2" style={{ gap: '0.85rem' }}>
            <FormField label="Tipo de evento">
              <select
                value={filtros.evento}
                onChange={(e) => setFiltros((prev) => ({ ...prev, evento: e.target.value }))}
              >
                <option value="">Todos los eventos</option>
                <option value="ingreso">Ingreso</option>
                <option value="salida">Salida</option>
                <option value="intento_fallido">Intento fallido</option>
                <option value="bloqueo">Bloqueo</option>
              </select>
            </FormField>

            <FormField label="Correo del usuario">
              <input
                type="text"
                value={filtros.usuario_email}
                onChange={(e) => setFiltros((prev) => ({ ...prev, usuario_email: e.target.value }))}
                placeholder="Ej. admin@artesanias.bo"
              />
            </FormField>

            <FormField label="Desde (fecha)">
              <input
                type="date"
                value={filtros.desde}
                onChange={(e) => setFiltros((prev) => ({ ...prev, desde: e.target.value }))}
              />
            </FormField>

            <FormField label="Hasta (fecha)">
              <input
                type="date"
                value={filtros.hasta}
                onChange={(e) => setFiltros((prev) => ({ ...prev, hasta: e.target.value }))}
              />
            </FormField>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
            <button type="submit" className="btn btn-primary" disabled={cargando}>
              <Search size={16} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
              Filtrar logs
            </button>
            <button type="button" className="btn btn-outline" onClick={handleLimpiar} disabled={cargando}>
              <RotateCcw size={16} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
              Limpiar filtros
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => cargarLogs(filtros)}
              disabled={cargando}
            >
              <RefreshCw size={16} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
              Actualizar
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.85rem',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Registros encontrados ({logs.length})</h2>
        </div>

        {cargando ? (
          <p style={{ color: '#6b7280', padding: '1rem 0' }}>Cargando registros de acceso...</p>
        ) : logs.length === 0 ? (
          <p style={{ color: '#6b7280', padding: '1rem 0' }}>
            No se encontraron logs de acceso con los filtros seleccionados.
          </p>
        ) : (
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Email</th>
                  <th>IP</th>
                  <th>Evento</th>
                  <th>Navegador</th>
                  <th>Fecha y Hora</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const badgeInfo = obtenerEstiloEvento(log.evento);
                  return (
                    <tr key={log.id}>
                      <td style={{ fontWeight: 600 }}>{log.usuario_nombre || 'Sin nombre'}</td>
                      <td>{log.usuario_email}</td>
                      <td>
                        <code>{log.ip}</code>
                      </td>
                      <td>
                        <span className={badgeInfo.className} style={badgeInfo.style}>
                          {badgeInfo.label}
                        </span>
                      </td>
                      <td>{log.browser || 'Desconocido'}</td>
                      <td>{formatearFecha(log.fecha_hora)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
