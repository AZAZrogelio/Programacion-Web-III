import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Calculator, ShoppingCart, Hammer, CheckCircle2, Info } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useCart } from '../context/CartContext';
import { formatearFecha, formatearMoneda } from '../utils/formatters';
import FormField from '../components/common/FormField';

const DESTINOS_NACIONALES = [
  'La Paz',
  'Cochabamba',
  'Santa Cruz',
  'Oruro',
  'Potosí',
  'Chuquisaca',
  'Tarija',
  'Beni',
  'Pando',
];

const DESTINOS_INTERNACIONALES = [
  'Sudamérica / Mercosur',
  'Norteamérica',
  'Europa',
  'Resto del Mundo',
];

/**
 * Módulo 2: Explicador interactivo y calculadora de tiempos para Pedidos Bajo Demanda.
 */
export default function PedidosBajoDemandaPage() {
  const [artesanias, setArtesanias] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [tipoEnvio, setTipoEnvio] = useState('nacional');
  const [destino, setDestino] = useState('La Paz');

  const [cotizacion, setCotizacion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cotizando, setCotizando] = useState(false);
  const [error, setError] = useState('');

  const { agregarItem } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    apiRequest('/api/artesanias', { method: 'GET', auth: false })
      .then((data) => {
        if (!active) return;
        const lista = Array.isArray(data) ? data : data.artesanias || [];
        setArtesanias(lista);
        if (lista.length > 0) {
          const preferida = lista.find((a) => Number(a.stock) === 0) || lista[0];
          setSelectedId(String(preferida.id));
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Error al cargar artesanías.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setDestino(tipoEnvio === 'nacional' ? DESTINOS_NACIONALES[0] : DESTINOS_INTERNACIONALES[0]);
  }, [tipoEnvio]);

  const piezaActual = useMemo(
    () => artesanias.find((a) => String(a.id) === String(selectedId)) || null,
    [artesanias, selectedId]
  );

  const handleCotizar = async (e) => {
    if (e) e.preventDefault();
    if (!selectedId) return;

    setCotizando(true);
    setError('');
    try {
      const res = await apiRequest('/api/pedidos/cotizar', {
        method: 'POST',
        auth: false,
        body: {
          items: [{ artesania_id: Number(selectedId), cantidad: Math.max(1, Number(cantidad) || 1) }],
          tipo_envio: tipoEnvio,
          destino,
        },
      });
      setCotizacion(res);
    } catch (err) {
      setError(err.message || 'No se pudo calcular la cotización.');
    } finally {
      setCotizando(false);
    }
  };

  useEffect(() => {
    if (selectedId) {
      handleCotizar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, cantidad, tipoEnvio, destino]);

  const handleEnviarAlCarrito = () => {
    if (!piezaActual) return;
    agregarItem(piezaActual, Math.max(1, Number(cantidad) || 1));
    navigate('/carrito');
  };

  const diasElaboracion = cotizacion?.dias_elaboracion_estimados ?? 0;
  const semanasElaboracion =
    diasElaboracion > 0 ? (diasElaboracion / 7).toFixed(1).replace(/\.0$/, '') : 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pedidos Bajo Demanda y Tiempos de Elaboración</h1>
          <p className="page-subtitle">
            Esencial para el trabajo artesanal: cuando una obra no está en stock inmediato (o
            solicitas varias unidades), el sistema calcula los días o semanas reales que requiere el
            taller antes del envío.
          </p>
        </div>
      </div>

      <div className="grid-4" style={{ marginBottom: '1.75rem' }}>
        <div className="card">
          <div className="card-body">
            <span className="badge badge-warning">Paso 1</span>
            <h3 style={{ margin: '0.5rem 0 0.35rem', color: 'var(--indigo)', fontSize: '1rem' }}>
              Selección de materia prima
            </h3>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--texto-suave)' }}>
              El artesano prepara lana hilada, madera estacionada, arcilla o plata 925 según tu
              solicitud.
            </p>
          </div>
        </div>
        <div className="card">
          <div className="card-body">
            <span className="badge badge-warning">Paso 2</span>
            <h3 style={{ margin: '0.5rem 0 0.35rem', color: 'var(--indigo)', fontSize: '1rem' }}>
              Elaboración manual
            </h3>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--texto-suave)' }}>
              Tejido, tallado o fundición respetando los días de oficio y la carga actual del taller.
            </p>
          </div>
        </div>
        <div className="card">
          <div className="card-body">
            <span className="badge badge-info">Paso 3</span>
            <h3 style={{ margin: '0.5rem 0 0.35rem', color: 'var(--indigo)', fontSize: '1rem' }}>
              Actualización en vivo
            </h3>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--texto-suave)' }}>
              El creador actualiza el avance desde su Panel de Taller y recibes trazabilidad por
              código.
            </p>
          </div>
        </div>
        <div className="card">
          <div className="card-body">
            <span className="badge badge-success">Paso 4</span>
            <h3 style={{ margin: '0.5rem 0 0.35rem', color: 'var(--indigo)', fontSize: '1rem' }}>
              Despacho asegurado
            </h3>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--texto-suave)' }}>
              Empaque protector y envío nacional o internacional hasta la fecha estimada de entrega.
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ padding: '2rem', textAlign: 'center' }}>
          <div className="spinner" />
        </div>
      ) : (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <form className="card" onSubmit={handleCotizar}>
            <div className="card-header">
              <h2>
                <Calculator size={18} style={{ verticalAlign: 'text-bottom', marginRight: '6px' }} />
                Calculadora de Tiempos y Cotización
              </h2>
            </div>
            <div className="card-body">
              {error && <div className="alert alert-error">{error}</div>}

              <FormField label="Selecciona la artesanía" required>
                <select
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                >
                  {artesanias.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre} — {Number(a.stock) > 0 ? `Stock: ${a.stock}` : `Bajo demanda (${a.dias_elaboracion}d)`}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField
                label="Cantidad de piezas"
                required
                hint={
                  piezaActual
                    ? Number(piezaActual.stock) >= cantidad
                      ? `Actualmente hay ${piezaActual.stock} en stock inmediato.`
                      : `Supera el stock inmediato (${piezaActual.stock}): se elaborará bajo demanda.`
                    : ''
                }
              >
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={cantidad}
                  onChange={(e) => setCantidad(Math.max(1, Number(e.target.value) || 1))}
                />
              </FormField>

              <div className="grid-2">
                <FormField label="Modalidad de envío" required>
                  <select value={tipoEnvio} onChange={(e) => setTipoEnvio(e.target.value)}>
                    <option value="nacional">Nacional (Bolivia)</option>
                    <option value="internacional">Internacional</option>
                  </select>
                </FormField>

                <FormField label="Destino" required>
                  <select value={destino} onChange={(e) => setDestino(e.target.value)}>
                    {(tipoEnvio === 'nacional' ? DESTINOS_NACIONALES : DESTINOS_INTERNACIONALES).map(
                      (d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      )
                    )}
                  </select>
                </FormField>
              </div>

              <button type="submit" className="btn btn-secondary btn-block" disabled={cotizando}>
                {cotizando ? 'Calculando...' : 'Recalcular tiempo y envío'}
              </button>
            </div>
          </form>

          <div className="card">
            <div className="card-header">
              <h2>
                <Clock size={18} style={{ verticalAlign: 'text-bottom', marginRight: '6px' }} />
                Resultado de Tiempo Artesanal
              </h2>
              {cotizacion?.tipo_pedido && (
                <span
                  className={`badge ${
                    cotizacion.tipo_pedido === 'stock' ? 'badge-stock' : 'badge-demanda'
                  }`}
                >
                  Modalidad: {cotizacion.tipo_pedido.replace('_', ' ')}
                </span>
              )}
            </div>
            <div className="card-body">
              {piezaActual && (
                <div
                  style={{
                    display: 'flex',
                    gap: '1rem',
                    alignItems: 'center',
                    marginBottom: '1rem',
                    paddingBottom: '1rem',
                    borderBottom: '1px solid var(--borde)',
                  }}
                >
                  <img
                    src={piezaActual.imagen_url}
                    alt={piezaActual.nombre}
                    style={{
                      width: '88px',
                      height: '66px',
                      objectFit: 'cover',
                      borderRadius: '8px',
                      border: '1px solid var(--borde)',
                    }}
                  />
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--indigo)' }}>
                      {piezaActual.nombre}
                    </h3>
                    <div style={{ fontSize: '0.88rem', color: 'var(--texto-suave)' }}>
                      {piezaActual.region} · Base taller: {piezaActual.dias_elaboracion} días
                    </div>
                  </div>
                </div>
              )}

              {cotizacion ? (
                <div>
                  <div className="alert alert-info">
                    <Info size={18} />
                    <div>
                      {diasElaboracion > 0 ? (
                        <>
                          <strong>Tiempo de elaboración estimado:</strong> {diasElaboracion} días (
                          aprox. <strong>{semanasElaboracion} semanas</strong>) incluyendo
                          disponibilidad del taller antes del despacho.
                        </>
                      ) : (
                        <>
                          <strong>Despacho inmediato:</strong> Las piezas están disponibles en stock
                          listo para embalaje.
                        </>
                      )}
                    </div>
                  </div>

                  <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: '1rem' }}>
                    <div className="stat-card">
                      <div className="stat-label">Entrega Estimada</div>
                      <div className="stat-value" style={{ fontSize: '1.15rem' }}>
                        {formatearFecha(cotizacion.fecha_estimada_entrega)}
                      </div>
                    </div>
                    <div className="stat-card" style={{ borderLeftColor: 'var(--ocre)' }}>
                      <div className="stat-label">Total Estimado</div>
                      <div className="stat-value" style={{ fontSize: '1.25rem' }}>
                        {formatearMoneda(cotizacion.total)}
                      </div>
                    </div>
                  </div>

                  <div style={{ fontSize: '0.92rem', marginBottom: '1.15rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span>Subtotal ({cantidad} u.):</span>
                      <strong>{formatearMoneda(cotizacion.subtotal)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span>Envío ({tipoEnvio} → {destino}):</span>
                      <strong>{formatearMoneda(cotizacion.costo_envio)}</strong>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        paddingTop: '0.45rem',
                        borderTop: '1px solid var(--borde)',
                      }}
                    >
                      <span>Elaboración artesanal:</span>
                      <strong>
                        {diasElaboracion > 0 ? `${diasElaboracion} días` : 'En stock (0 días)'}
                      </strong>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary btn-block"
                    onClick={handleEnviarAlCarrito}
                  >
                    <ShoppingCart size={18} /> Agregar al carrito e iniciar pedido
                  </button>
                </div>
              ) : (
                <div style={{ color: 'var(--texto-suave)' }}>
                  <Hammer size={20} /> Selecciona una pieza para calcular el tiempo de elaboración.
                </div>
              )}

              {cotizacion?.detalles && Array.isArray(cotizacion.detalles) && cotizacion.detalles.length > 0 && (
                <div style={{ marginTop: '1rem', fontSize: '0.84rem', color: 'var(--texto-suave)' }}>
                  <CheckCircle2 size={14} style={{ verticalAlign: 'text-bottom', marginRight: '4px' }} />
                  Cotización validada en tiempo real con disponibilidad de taller.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
