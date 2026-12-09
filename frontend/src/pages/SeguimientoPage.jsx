import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Truck, MapPin, Calendar, FileDown, Package, XCircle } from 'lucide-react';
import { apiRequest, descargarPdf } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatearFecha, formatearMoneda, obtenerColorEstado } from '../utils/formatters';
import Modal from '../components/common/Modal';

/**
 * Determina si un pedido aún puede cancelarse (no cancelado, enviado, en tránsito ni entregado).
 * @param {object|null} pedidoObj Objeto pedido.
 * @returns {boolean} True si puede cancelarse.
 */
function esPedidoCancelable(pedidoObj) {
  if (!pedidoObj) return false;
  const fab = String(pedidoObj.estado_fabricacion || '').toLowerCase();
  const env = String(pedidoObj.estado_envio || '').toLowerCase();
  const bloqueados = ['cancelado', 'enviado', 'en tránsito', 'en transito', 'entregado'];
  return !bloqueados.some((st) => fab.includes(st) || env.includes(st));
}

/**
 * Módulo 5: Seguimiento de Pedidos con rastreo por código, línea de tiempo, listado personal
 * y cancelación de pedidos antes del despacho.
 */
export default function SeguimientoPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const codigoInicial = searchParams.get('codigo') || '';

  const [codigo, setCodigo] = useState(codigoInicial);
  const [resultado, setResultado] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');

  const [misPedidos, setMisPedidos] = useState([]);
  const [loadingMis, setLoadingMis] = useState(false);

  const [pedidoACancelar, setPedidoACancelar] = useState(null);
  const [motivoCancelacion, setMotivoCancelacion] = useState('');
  const [cancelando, setCancelando] = useState(false);

  const { isAuthenticated, user, hasRole } = useAuth();

  const cargarMisPedidos = useCallback(async () => {
    if (!isAuthenticated) {
      setMisPedidos([]);
      return;
    }
    setLoadingMis(true);
    try {
      const data = await apiRequest('/api/pedidos', { method: 'GET', auth: true });
      const lista = Array.isArray(data) ? data : data.pedidos || [];
      setMisPedidos(lista);
    } catch {
      setMisPedidos([]);
    } finally {
      setLoadingMis(false);
    }
  }, [isAuthenticated]);

  const buscarPorCodigo = useCallback(
    async (codigoBuscar) => {
      const limpio = String(codigoBuscar || '').trim().toUpperCase();
      if (!limpio) {
        setError('Ingresa un código de rastreo válido (ej. ART-2026-1002).');
        return;
      }

      setLoading(true);
      setError('');
      try {
        const data = await apiRequest(`/api/pedidos/rastrear/${encodeURIComponent(limpio)}`, {
          method: 'GET',
          auth: false,
        });
        setResultado(data);
        setSearchParams({ codigo: limpio }, { replace: true });
      } catch (err) {
        setResultado(null);
        setError(err.message || `No se encontró ningún pedido con el código ${limpio}.`);
      } finally {
        setLoading(false);
      }
    },
    [setSearchParams]
  );

  useEffect(() => {
    if (codigoInicial) {
      buscarPorCodigo(codigoInicial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    cargarMisPedidos();
  }, [cargarMisPedidos]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setMensajeExito('');
    buscarPorCodigo(codigo);
  };

  const handleDescargarPdf = async (pedidoObj) => {
    try {
      const idOrCode = pedidoObj.id || pedidoObj.codigo_rastreo;
      await descargarPdf(
        `/api/reportes/pedidos/${idOrCode}/comprobante`,
        `comprobante-${pedidoObj.codigo_rastreo}.pdf`
      );
    } catch (err) {
      setError(err.message || 'No se pudo descargar el comprobante PDF.');
    }
  };

  const abrirModalCancelacion = (pedidoObj) => {
    setPedidoACancelar(pedidoObj);
    setMotivoCancelacion('');
    setError('');
    setMensajeExito('');
  };

  const handleConfirmarCancelacion = async (e) => {
    e.preventDefault();
    if (!pedidoACancelar) return;
    setCancelando(true);
    setError('');
    try {
      const res = await apiRequest(`/api/pedidos/${pedidoACancelar.id}/cancelar`, {
        method: 'PATCH',
        auth: true,
        body: { motivo: motivoCancelacion.trim() || undefined },
      });

      const codigoCancelado = pedidoACancelar.codigo_rastreo;
      setPedidoACancelar(null);
      setMotivoCancelacion('');
      setMensajeExito(
        `El pedido ${codigoCancelado} fue cancelado correctamente. El stock y reembolso han sido procesados.`
      );

      if (resultado?.pedido?.id === res?.pedido?.id || resultado?.pedido?.codigo_rastreo === codigoCancelado) {
        setResultado(res);
      }
      await cargarMisPedidos();
    } catch (err) {
      setError(err?.data?.error || err?.message || 'No se pudo cancelar el pedido.');
    } finally {
      setCancelando(false);
    }
  };

  const pedido = resultado?.pedido || resultado;
  const eventos =
    resultado?.historial ||
    resultado?.eventos ||
    resultado?.seguimiento_eventos ||
    pedido?.eventos ||
    [];
  const items = resultado?.items || resultado?.detalles || pedido?.items || pedido?.detalles || [];

  const pedidoPropioEnLista = pedido
    ? misPedidos.find((mp) => mp.codigo_rastreo === pedido.codigo_rastreo)
    : null;
  const puedeCancelarRastreado = Boolean(
    isAuthenticated &&
      pedido &&
      esPedidoCancelable(pedido) &&
      (hasRole('admin') ||
        (user?.id && Number(pedido.cliente_id) === Number(user.id)) ||
        Boolean(pedidoPropioEnLista))
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <span className="eyebrow">Atelier Logístico · Bolivia</span>
          <h1 className="page-title">Seguimiento de Pedidos</h1>
          <p className="page-subtitle">
            Consulta el avance artesanal en taller y la ruta logística de tu obra mediante su código
            único de seguimiento.
          </p>
        </div>
      </div>

      <form className="card" style={{ marginBottom: '1.5rem' }} onSubmit={handleSubmit}>
        <div className="card-body">
          <div
            style={{
              display: 'flex',
              gap: '0.75rem',
              alignItems: 'stretch',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ flex: '1 1 260px' }}>
              <input
                type="text"
                placeholder="Ingresa tu código de rastreo (ej. ART-2026-1002)"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                aria-label="Código de rastreo"
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Search size={18} /> {loading ? 'Buscando...' : 'Rastrear Pedido'}
            </button>
          </div>
          <p
            style={{
              marginTop: '0.6rem',
              marginBottom: 0,
              fontSize: '0.84rem',
              color: 'var(--texto-suave)',
            }}
          >
            Encuentra tu código de seguimiento en el comprobante de compra o en tu historial de pedidos.
          </p>
        </div>
      </form>

      {error && <div className="alert alert-error">{error}</div>}
      {mensajeExito && <div className="alert alert-success">{mensajeExito}</div>}

      {pedido && pedido.codigo_rastreo && (
        <div className="card" style={{ marginBottom: '2rem' }}>
          <div className="card-header">
            <h2>
              <Truck size={18} style={{ verticalAlign: 'text-bottom', marginRight: '8px' }} />
              Pedido {pedido.codigo_rastreo}
            </h2>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <span className={`badge ${obtenerColorEstado(pedido.estado_fabricacion)}`}>
                Taller: {pedido.estado_fabricacion}
              </span>
              <span className={`badge ${obtenerColorEstado(pedido.estado_envio)}`}>
                Envío: {pedido.estado_envio}
              </span>
              {puedeCancelarRastreado && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => abrirModalCancelacion(pedidoPropioEnLista || pedido)}
                >
                  <XCircle size={15} /> Cancelar Pedido
                </button>
              )}
            </div>
          </div>

          <div className="card-body">
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-label">
                  <MapPin size={14} style={{ verticalAlign: 'text-bottom' }} /> Destino
                </div>
                <div className="stat-value" style={{ fontSize: '1.15rem' }}>
                  {pedido.destino} ({pedido.tipo_envio})
                </div>
              </div>
              <div className="stat-card" style={{ borderLeftColor: 'var(--oro)' }}>
                <div className="stat-label">
                  <Calendar size={14} style={{ verticalAlign: 'text-bottom' }} /> Entrega Estimada
                </div>
                <div className="stat-value" style={{ fontSize: '1.15rem' }}>
                  {formatearFecha(pedido.fecha_estimada_entrega)}
                </div>
              </div>
              <div className="stat-card" style={{ borderLeftColor: 'var(--indigo)' }}>
                <div className="stat-label">Elaboración Artesanal</div>
                <div className="stat-value" style={{ fontSize: '1.15rem' }}>
                  {Number(pedido.dias_elaboracion_estimados) > 0
                    ? `${pedido.dias_elaboracion_estimados} días`
                    : 'Stock inmediato'}
                </div>
              </div>
              <div className="stat-card" style={{ borderLeftColor: 'var(--exito)' }}>
                <div className="stat-label">Total Pedido</div>
                <div className="stat-value" style={{ fontSize: '1.15rem' }}>
                  {formatearMoneda(pedido.total)}
                </div>
              </div>
            </div>

            {items.length > 0 && (
              <div style={{ marginBottom: '1.25rem' }}>
                <h3 style={{ fontSize: '1.05rem', color: 'var(--indigo)', marginBottom: '0.6rem' }}>
                  <Package size={16} style={{ verticalAlign: 'text-bottom', marginRight: '6px' }} />
                  Piezas del pedido
                </h3>
                <div className="table-responsive">
                  <table>
                    <thead>
                      <tr>
                        <th>Artesanía</th>
                        <th>Cantidad</th>
                        <th>Modalidad</th>
                        <th>Estado en taller</th>
                        <th>Precio unit.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((it, idx) => (
                        <tr key={it.id || idx}>
                          <td>
                            <strong>{it.artesania_nombre || it.nombre || `Pieza #${it.artesania_id}`}</strong>
                          </td>
                          <td>{it.cantidad}</td>
                          <td>
                            <span
                              className={`badge ${
                                Number(it.es_bajo_demanda) ? 'badge-demanda' : 'badge-stock'
                              }`}
                            >
                              {Number(it.es_bajo_demanda)
                                ? `Bajo demanda (${it.dias_elaboracion}d)`
                                : 'Stock'}
                            </span>
                          </td>
                          <td>
                            <span className={`badge ${obtenerColorEstado(it.estado_pieza)}`}>
                              {it.estado_pieza || pedido.estado_fabricacion}
                            </span>
                          </td>
                          <td>{formatearMoneda(it.precio_unitario)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <h3 style={{ fontSize: '1.05rem', color: 'var(--indigo)', marginBottom: '0.6rem' }}>
              Línea de Tiempo de Seguimiento
            </h3>
            {eventos.length === 0 ? (
              <p style={{ color: 'var(--texto-suave)' }}>Aún no hay eventos registrados.</p>
            ) : (
              <div className="timeline">
                {eventos.map((ev, index) => (
                  <div key={ev.id || index} className="timeline-item">
                    <span className="timeline-dot" aria-hidden="true" />
                    <div className="timeline-content">
                      <div className="timeline-head">
                        <span className={`badge ${obtenerColorEstado(ev.estado)}`}>
                          {ev.estado}
                        </span>
                        <span style={{ fontSize: '0.82rem', color: 'var(--texto-suave)' }}>
                          {formatearFecha(ev.fecha_hora)}
                        </span>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: '0.2rem' }}>
                        {ev.ubicacion}
                      </div>
                      <div style={{ fontSize: '0.9rem', color: 'var(--texto-suave)' }}>
                        {ev.descripcion}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {isAuthenticated && (
        <section className="card">
          <div className="card-header">
            <h2>Mis Pedidos Registrados</h2>
            {loadingMis && <span className="spinner" />}
          </div>
          <div className="card-body">
            {misPedidos.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--texto-suave)' }}>
                Aún no tienes pedidos asociados a tu cuenta.
              </p>
            ) : (
              <div className="table-responsive">
                <table>
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Tipo</th>
                      <th>Fabricación</th>
                      <th>Envío</th>
                      <th>Destino</th>
                      <th>Total</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {misPedidos.map((mp) => (
                      <tr key={mp.id}>
                        <td>
                          <strong>{mp.codigo_rastreo}</strong>
                        </td>
                        <td>{mp.tipo_pedido}</td>
                        <td>
                          <span className={`badge ${obtenerColorEstado(mp.estado_fabricacion)}`}>
                            {mp.estado_fabricacion}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${obtenerColorEstado(mp.estado_envio)}`}>
                            {mp.estado_envio}
                          </span>
                        </td>
                        <td>{mp.destino}</td>
                        <td>{formatearMoneda(mp.total)}</td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => {
                                setCodigo(mp.codigo_rastreo);
                                buscarPorCodigo(mp.codigo_rastreo);
                              }}
                            >
                              Rastrear
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleDescargarPdf(mp)}
                            >
                              <FileDown size={14} /> PDF
                            </button>
                            {esPedidoCancelable(mp) && (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => abrirModalCancelacion(mp)}
                              >
                                <XCircle size={14} /> Cancelar
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      <Modal
        isOpen={Boolean(pedidoACancelar)}
        onClose={() => !cancelando && setPedidoACancelar(null)}
        title={`Cancelar Pedido ${pedidoACancelar?.codigo_rastreo || ''}`}
      >
        <form onSubmit={handleConfirmarCancelacion}>
          <p style={{ marginTop: 0, color: 'var(--texto-suave)' }}>
            ¿Deseas cancelar el pedido <strong>{pedidoACancelar?.codigo_rastreo}</strong> por un
            total de <strong>{formatearMoneda(pedidoACancelar?.total)}</strong>? Se restaurará el
            stock disponible y se iniciará el reembolso correspondiente.
          </p>
          <div className="form-group">
            <label className="form-label" htmlFor="motivo-cancelacion">
              Motivo de cancelación (opcional)
            </label>
            <textarea
              id="motivo-cancelacion"
              rows={3}
              value={motivoCancelacion}
              onChange={(e) => setMotivoCancelacion(e.target.value)}
              placeholder="Ej. Cambio de dirección, ajuste en la pieza solicitada..."
              disabled={cancelando}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setPedidoACancelar(null)}
              disabled={cancelando}
            >
              Conservar pedido
            </button>
            <button type="submit" className="btn btn-danger" disabled={cancelando}>
              <XCircle size={16} />
              {cancelando ? 'Cancelando...' : 'Confirmar cancelación'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
