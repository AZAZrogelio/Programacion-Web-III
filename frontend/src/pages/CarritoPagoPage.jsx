import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Trash2,
  CreditCard,
  Landmark,
  QrCode,
  ShoppingBag,
  FileDown,
  Truck,
  CheckCircle2,
  Clock,
  Lock,
  XCircle,
} from 'lucide-react';
import { apiRequest, descargarPdf } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatearFecha, formatearMoneda } from '../utils/formatters';
import { validarRequerido } from '../utils/validators';
import FormField from '../components/common/FormField';

const DEPARTAMENTOS_BOLIVIA = [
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

const REGIONES_INTERNACIONALES = [
  'Sudamérica / Mercosur',
  'Norteamérica',
  'Europa',
  'Resto del Mundo',
];

/**
 * Genera un SVG determinístico de código QR visual cuando el backend no retorna uno propio.
 * @param {string} valor Texto a representar en la matriz QR.
 * @returns {React.ReactNode} Elemento SVG.
 */
function QrSvgFallback({ valor }) {
  const size = 21;
  const cells = [];
  let hash = 2166136261;
  for (let i = 0; i < valor.length; i += 1) {
    hash ^= valor.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinder = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      let filled = false;
      if (isFinder(r, c)) {
        const lr = r >= size - 7 ? r - (size - 7) : r;
        const lc = c >= size - 7 ? c - (size - 7) : c;
        filled =
          lr === 0 ||
          lr === 6 ||
          lc === 0 ||
          lc === 6 ||
          (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
      } else {
        const seed = (hash ^ (r * 31 + c * 17)) >>> 0;
        filled = seed % 2 === 0;
      }
      if (filled) {
        cells.push(<rect key={`${r}-${c}`} x={c + 2} y={r + 2} width="1" height="1" fill="#1F365C" />);
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${size + 4} ${size + 4}`}
      width="170"
      height="170"
      role="img"
      aria-label={`Código QR de pago ${valor}`}
      style={{ background: '#FFFFFF', border: '1px solid var(--borde)', borderRadius: '10px' }}
    >
      <rect width={size + 4} height={size + 4} fill="#FFFFFF" />
      {cells}
    </svg>
  );
}

/**
 * Valida una fecha de expiración MM/AA asegurándose que no esté vencida.
 * @param {string} mmYy Texto en formato MM/AA.
 * @returns {boolean} True si es válida y vigente.
 */
function validarVencimientoTarjeta(mmYy) {
  const match = String(mmYy || '').trim().match(/^(\d{2})\/(\d{2})$/);
  if (!match) return false;
  const mes = Number(match[1]);
  const anio = 2000 + Number(match[2]);
  if (mes < 1 || mes > 12) return false;
  const ahora = new Date();
  const finMes = new Date(anio, mes, 0, 23, 59, 59);
  return finMes >= ahora;
}

/**
 * Módulo 4: Carrito de Compras, Cotización Nacional/Internacional, Pago Validado y Comprobante PDF.
 */
export default function CarritoPagoPage() {
  const { isAuthenticated } = useAuth();
  const {
    items,
    actualizarCantidad,
    eliminarItem,
    vaciarCarrito,
    subtotal,
    tieneBajoDemanda,
  } = useCart();

  const [tipoEnvio, setTipoEnvio] = useState('nacional');
  const [destino, setDestino] = useState('La Paz');
  const [direccionEnvio, setDireccionEnvio] = useState('');
  const [notasPersonalizacion, setNotasPersonalizacion] = useState('');

  const [metodoPago, setMetodoPago] = useState('tarjeta');
  const [tarjetaTitular, setTarjetaTitular] = useState('');
  const [tarjetaNumero, setTarjetaNumero] = useState('');
  const [tarjetaVencimiento, setTarjetaVencimiento] = useState('');
  const [tarjetaCvv, setTarjetaCvv] = useState('');

  const [bancoTransferencia, setBancoTransferencia] = useState('Banco Nacional de Bolivia (BNB)');
  const [referenciaTransferencia, setReferenciaTransferencia] = useState('');
  const [referenciaQr, setReferenciaQr] = useState(() => `QR-BOL-${Math.floor(100000 + Math.random() * 900000)}`);

  const [cotizacion, setCotizacion] = useState(null);
  const [cotizando, setCotizando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [pedidoConfirmado, setPedidoConfirmado] = useState(null);
  const [descargandoPdf, setDescargandoPdf] = useState(false);
  const [cancelandoConfirmado, setCancelandoConfirmado] = useState(false);

  useEffect(() => {
    setDestino(tipoEnvio === 'nacional' ? DEPARTAMENTOS_BOLIVIA[0] : REGIONES_INTERNACIONALES[0]);
  }, [tipoEnvio]);

  useEffect(() => {
    if (items.length === 0) {
      setCotizacion(null);
      return;
    }

    let active = true;
    setCotizando(true);
    apiRequest('/api/pedidos/cotizar', {
      method: 'POST',
      auth: false,
      body: {
        items: items.map((i) => ({ artesania_id: i.id, cantidad: i.cantidad })),
        tipo_envio: tipoEnvio,
        destino,
      },
    })
      .then((res) => {
        if (active) setCotizacion(res);
      })
      .catch(() => {
        // Fallback silencioso si la API está temporalmente no disponible
      })
      .finally(() => {
        if (active) setCotizando(false);
      });

    return () => {
      active = false;
    };
  }, [items, tipoEnvio, destino]);

  const formatCardNumber = (val) => {
    const digits = val.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
  };

  const formatExpiry = (val) => {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) {
      return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    }
    return digits;
  };

  const validarFormulario = () => {
    const nextErrors = {};
    if (!validarRequerido(direccionEnvio, 8)) {
      nextErrors.direccionEnvio = 'Ingresa una dirección completa de entrega (mínimo 8 caracteres).';
    }

    if (metodoPago === 'tarjeta') {
      if (!validarRequerido(tarjetaTitular, 3)) {
        nextErrors.tarjetaTitular = 'Ingresa el nombre del titular de la tarjeta.';
      }
      const digits = tarjetaNumero.replace(/\s/g, '');
      if (!/^\d{16}$/.test(digits)) {
        nextErrors.tarjetaNumero = 'El número de tarjeta debe contener 16 dígitos.';
      }
      if (!validarVencimientoTarjeta(tarjetaVencimiento)) {
        nextErrors.tarjetaVencimiento = 'Ingresa una fecha válida vigente (MM/AA).';
      }
      if (!/^\d{3,4}$/.test(tarjetaCvv.trim())) {
        nextErrors.tarjetaCvv = 'El CVV debe tener 3 o 4 dígitos.';
      }
    } else if (metodoPago === 'transferencia') {
      if (!validarRequerido(referenciaTransferencia, 5)) {
        nextErrors.referenciaTransferencia = 'Ingresa el número de comprobante o referencia bancaria.';
      }
    } else if (metodoPago === 'qr') {
      if (!validarRequerido(referenciaQr, 5)) {
        nextErrors.referenciaQr = 'La referencia de pago QR es requerida.';
      }
    }

    setErrores(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const construirDatosPago = () => {
    if (metodoPago === 'tarjeta') {
      return {
        numero: tarjetaNumero.replace(/\s/g, ''),
        titular: tarjetaTitular.trim(),
        expiracion: tarjetaVencimiento.trim(),
        cvv: tarjetaCvv.trim(),
      };
    }
    if (metodoPago === 'transferencia') {
      return {
        comprobante: `${bancoTransferencia.split(' ')[0].toUpperCase()}-${referenciaTransferencia.trim()}`,
      };
    }
    return {
      referencia: referenciaQr.trim(),
      confirmado: true,
    };
  };

  const handleConfirmarCompra = async (e) => {
    e.preventDefault();
    setErrorGeneral('');

    if (!isAuthenticated) {
      setErrorGeneral('Debes iniciar sesión para confirmar y registrar tu pedido.');
      return;
    }

    if (!validarFormulario()) {
      return;
    }

    setEnviando(true);
    try {
      const payload = {
        items: items.map((i) => ({ artesania_id: i.id, cantidad: i.cantidad })),
        tipo_envio: tipoEnvio,
        destino,
        direccion_envio: direccionEnvio.trim(),
        metodo_pago: metodoPago,
        datos_pago: construirDatosPago(),
        notas_personalizacion: notasPersonalizacion.trim(),
      };

      const res = await apiRequest('/api/pedidos', {
        method: 'POST',
        auth: true,
        body: payload,
      });

      const pedido = res.pedido || res;
      setPedidoConfirmado({
        ...pedido,
        qrSvg: res.qrSvg || pedido.qrSvg || null,
      });
      vaciarCarrito();
    } catch (err) {
      const detalleMsg = Array.isArray(err.data?.detalles)
        ? err.data.detalles.map((d) => d.mensaje || d.message || d).join(' | ')
        : '';
      setErrorGeneral(
        detalleMsg ? `${err.message}: ${detalleMsg}` : err.message || 'No se pudo procesar el pedido.'
      );
    } finally {
      setEnviando(false);
    }
  };

  const handleDescargarComprobante = async () => {
    if (!pedidoConfirmado) return;
    setDescargandoPdf(true);
    try {
      const idOrCode = pedidoConfirmado.id || pedidoConfirmado.codigo_rastreo;
      await descargarPdf(
        `/api/reportes/pedidos/${idOrCode}/comprobante`,
        `comprobante-${pedidoConfirmado.codigo_rastreo || idOrCode}.pdf`
      );
    } catch (err) {
      setErrorGeneral(err.message || 'No se pudo descargar el comprobante PDF.');
    } finally {
      setDescargandoPdf(false);
    }
  };

  const handleCancelarRecienCreado = async () => {
    if (!pedidoConfirmado?.id) return;
    setCancelandoConfirmado(true);
    setErrorGeneral('');
    try {
      const res = await apiRequest(`/api/pedidos/${pedidoConfirmado.id}/cancelar`, {
        method: 'PATCH',
        auth: true,
        body: { motivo: 'Cancelado por el cliente tras la confirmación.' },
      });
      setPedidoConfirmado((prev) => ({
        ...prev,
        ...(res.pedido || {}),
      }));
    } catch (err) {
      setErrorGeneral(err?.data?.error || err?.message || 'No se pudo cancelar el pedido.');
    } finally {
      setCancelandoConfirmado(false);
    }
  };

  if (pedidoConfirmado) {
    const estaCancelado = String(pedidoConfirmado.estado_fabricacion || '').toLowerCase() === 'cancelado';
    return (
      <div className="card" style={{ maxWidth: '760px', margin: '1rem auto' }}>
        <div className="card-header">
          <h2>
            {estaCancelado ? (
              <XCircle size={20} color="var(--peligro)" style={{ verticalAlign: 'text-bottom', marginRight: '6px' }} />
            ) : (
              <CheckCircle2 size={20} color="var(--exito)" style={{ verticalAlign: 'text-bottom', marginRight: '6px' }} />
            )}
            {estaCancelado ? 'Pedido Cancelado' : 'Pedido Confirmado Exitosamente'}
          </h2>
          <span className={`badge ${estaCancelado ? 'badge-danger' : 'badge-success'}`}>
            {pedidoConfirmado.estado_pago || (estaCancelado ? 'Reembolsado' : 'Pagado')}
          </span>
        </div>
        <div className="card-body">
          <div className="alert alert-success">
            <div>
              Tu compra ha sido registrada con el código de rastreo{' '}
              <strong style={{ fontSize: '1.1rem' }}>{pedidoConfirmado.codigo_rastreo}</strong>.
            </div>
          </div>

          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
            <div className="stat-card">
              <div className="stat-label">Código de Rastreo</div>
              <div className="stat-value" style={{ fontSize: '1.15rem' }}>
                {pedidoConfirmado.codigo_rastreo}
              </div>
            </div>
            <div className="stat-card" style={{ borderLeftColor: 'var(--ocre)' }}>
              <div className="stat-label">Total Pagado</div>
              <div className="stat-value" style={{ fontSize: '1.2rem' }}>
                {formatearMoneda(pedidoConfirmado.total)}
              </div>
            </div>
            <div className="stat-card" style={{ borderLeftColor: 'var(--indigo)' }}>
              <div className="stat-label">Entrega Estimada</div>
              <div className="stat-value" style={{ fontSize: '1.05rem' }}>
                {formatearFecha(pedidoConfirmado.fecha_estimada_entrega)}
              </div>
            </div>
          </div>

          <p style={{ margin: '0 0 0.5rem' }}>
            <strong>Modalidad:</strong> {pedidoConfirmado.tipo_pedido} ·{' '}
            <strong>Estado de taller:</strong> {pedidoConfirmado.estado_fabricacion} ·{' '}
            <strong>Estado de envío:</strong> {pedidoConfirmado.estado_envio}
          </p>
          <p style={{ margin: '0 0 1rem' }}>
            <strong>Destino:</strong> {pedidoConfirmado.destino} ({pedidoConfirmado.tipo_envio}) —{' '}
            {pedidoConfirmado.direccion_envio}
          </p>

          {pedidoConfirmado.metodo_pago === 'qr' && (
            <div
              className="card"
              style={{ background: 'var(--crema)', marginBottom: '1.25rem', textAlign: 'center' }}
            >
              <div className="card-body">
                <h3 style={{ marginTop: 0, color: 'var(--indigo)' }}>
                  Comprobante QR Simple Bolivia
                </h3>
                {pedidoConfirmado.qrSvg ? (
                  <div
                    style={{ display: 'inline-block' }}
                    dangerouslySetInnerHTML={{ __html: pedidoConfirmado.qrSvg }}
                  />
                ) : (
                  <div style={{ display: 'inline-block' }}>
                    <QrSvgFallback
                      valor={`${pedidoConfirmado.codigo_rastreo}|${pedidoConfirmado.total}|${pedidoConfirmado.referencia_pago}`}
                    />
                  </div>
                )}
                <p style={{ margin: '0.6rem 0 0', fontSize: '0.88rem', color: 'var(--texto-suave)' }}>
                  Referencia: <strong>{pedidoConfirmado.referencia_pago}</strong>
                </p>
              </div>
            </div>
          )}

          {errorGeneral && <div className="alert alert-error">{errorGeneral}</div>}

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleDescargarComprobante}
              disabled={descargandoPdf}
            >
              <FileDown size={18} />
              {descargandoPdf ? 'Generando PDF...' : 'Descargar Comprobante PDF'}
            </button>
            <Link
              to={`/seguimiento?codigo=${encodeURIComponent(pedidoConfirmado.codigo_rastreo)}`}
              className="btn btn-secondary"
            >
              <Truck size={18} /> Seguir este pedido
            </Link>
            <Link to="/catalogo" className="btn btn-outline">
              Seguir explorando
            </Link>
            {!estaCancelado && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleCancelarRecienCreado}
                disabled={cancelandoConfirmado}
              >
                <XCircle size={18} />
                {cancelandoConfirmado ? 'Cancelando...' : 'Cancelar Pedido'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="empty-state">
        <ShoppingBag size={40} style={{ marginBottom: '0.5rem' }} />
        <h2>Tu carrito de compras está vacío</h2>
        <p>Explora nuestras piezas artesanales en stock o solicita obras bajo demanda.</p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/catalogo" className="btn btn-primary">
            Ir al Catálogo
          </Link>
          <Link to="/bajo-demanda" className="btn btn-outline">
            Simular Pedido Bajo Demanda
          </Link>
        </div>
      </div>
    );
  }

  const costoEnvio = cotizacion?.costo_envio ?? (tipoEnvio === 'nacional' ? 35 : 220);
  const totalCalculado = cotizacion?.total ?? subtotal + costoEnvio;
  const diasEst = cotizacion?.dias_elaboracion_estimados ?? 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Carrito de Compras y Pago Seguro</h1>
          <p className="page-subtitle">
            Revisa tus piezas, calcula automáticamente el envío nacional o internacional y realiza
            el pago con validación de datos.
          </p>
        </div>
      </div>

      {tieneBajoDemanda && (
        <div className="alert alert-warning">
          <Clock size={18} />
          <div>
            Tu carrito incluye piezas <strong>bajo demanda</strong>. El sistema sumará el tiempo de
            elaboración del artesano a la fecha estimada de entrega.
          </div>
        </div>
      )}

      {!isAuthenticated && (
        <div className="alert alert-info">
          <Lock size={18} />
          <div>
            Puedes cotizar tu envío libremente, pero para confirmar el pago debes{' '}
            <Link to="/login" state={{ from: { pathname: '/carrito' } }} style={{ fontWeight: 700 }}>
              iniciar sesión
            </Link>{' '}
            o{' '}
            <Link to="/registro" style={{ fontWeight: 700 }}>
              crear una cuenta
            </Link>
            .
          </div>
        </div>
      )}

      {errorGeneral && <div className="alert alert-error">{errorGeneral}</div>}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="card">
            <div className="card-header">
              <h2>Piezas seleccionadas ({items.length})</h2>
              <button type="button" className="btn btn-outline btn-sm" onClick={vaciarCarrito}>
                Vaciar carrito
              </button>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {items.map((item) => {
                const esBajoDemanda =
                  Number(item.stock) === 0 || Number(item.cantidad) > Number(item.stock);
                return (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      gap: '0.9rem',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingBottom: '0.9rem',
                      borderBottom: '1px solid var(--borde)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'center', flex: '1 1 220px' }}>
                      <img
                        src={item.imagen_url}
                        alt={item.nombre}
                        style={{
                          width: '74px',
                          height: '56px',
                          objectFit: 'cover',
                          borderRadius: '8px',
                          border: '1px solid var(--borde)',
                        }}
                      />
                      <div>
                        <div style={{ fontWeight: 700, color: 'var(--indigo)' }}>{item.nombre}</div>
                        <div style={{ fontSize: '0.84rem', color: 'var(--texto-suave)' }}>
                          {formatearMoneda(item.precio)} c/u
                        </div>
                        <span
                          className={`badge ${esBajoDemanda ? 'badge-demanda' : 'badge-stock'}`}
                          style={{ marginTop: '0.25rem' }}
                        >
                          {esBajoDemanda
                            ? `Bajo demanda (${item.dias_elaboracion} días)`
                            : 'En stock'}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <div className="qty-control">
                        <button
                          type="button"
                          onClick={() => actualizarCantidad(item.id, item.cantidad - 1)}
                          aria-label="Restar unidad"
                        >
                          −
                        </button>
                        <span>{item.cantidad}</span>
                        <button
                          type="button"
                          onClick={() => actualizarCantidad(item.id, item.cantidad + 1)}
                          aria-label="Sumar unidad"
                        >
                          +
                        </button>
                      </div>

                      <div style={{ minWidth: '92px', textAlign: 'right', fontWeight: 800 }}>
                        {formatearMoneda(item.precio * item.cantidad)}
                      </div>

                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => eliminarItem(item.id)}
                        aria-label={`Eliminar ${item.nombre}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2>Resumen de Cotización</h2>
              {cotizando && <span className="spinner" />}
            </div>
            <div className="card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
                <span>Subtotal productos:</span>
                <strong>{formatearMoneda(cotizacion?.subtotal ?? subtotal)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
                <span>
                  Envío ({tipoEnvio} → {destino}):
                </span>
                <strong>{formatearMoneda(costoEnvio)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
                <span>Tiempo de elaboración en taller:</span>
                <strong>{diasEst > 0 ? `${diasEst} días` : 'Inmediato (en stock)'}</strong>
              </div>
              {cotizacion?.fecha_estimada_entrega && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
                  <span>Fecha estimada de entrega:</span>
                  <strong>{formatearFecha(cotizacion.fecha_estimada_entrega)}</strong>
                </div>
              )}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  paddingTop: '0.75rem',
                  borderTop: '2px solid var(--borde)',
                  fontSize: '1.2rem',
                  fontWeight: 800,
                  color: 'var(--terracota)',
                }}
              >
                <span>Total a pagar:</span>
                <span>{formatearMoneda(totalCalculado)}</span>
              </div>
            </div>
          </div>
        </div>

        <form className="card" onSubmit={handleConfirmarCompra} noValidate>
          <div className="card-header">
            <h2>Envío y Método de Pago</h2>
          </div>
          <div className="card-body">
            <div className="grid-2">
              <FormField label="Tipo de envío" required>
                <select value={tipoEnvio} onChange={(e) => setTipoEnvio(e.target.value)}>
                  <option value="nacional">Nacional (Bolivia)</option>
                  <option value="internacional">Internacional</option>
                </select>
              </FormField>

              <FormField label="Destino" required>
                <select value={destino} onChange={(e) => setDestino(e.target.value)}>
                  {(tipoEnvio === 'nacional' ? DEPARTAMENTOS_BOLIVIA : REGIONES_INTERNACIONALES).map(
                    (dep) => (
                      <option key={dep} value={dep}>
                        {dep}
                      </option>
                    )
                  )}
                </select>
              </FormField>
            </div>

            <FormField
              label="Dirección completa de entrega"
              required
              error={errores.direccionEnvio}
            >
              <input
                type="text"
                placeholder="Ej. Av. Arce 2450, Zona Sopocachi, La Paz"
                value={direccionEnvio}
                onChange={(e) => setDireccionEnvio(e.target.value)}
              />
            </FormField>

            <FormField
              label="Notas de personalización para el artesano (opcional)"
              hint="Puedes indicar colores preferidos, dedicatoria o detalles de empaque."
            >
              <textarea
                rows={2}
                placeholder="Ej. Empaque de regalo con ficha cultural..."
                value={notasPersonalizacion}
                onChange={(e) => setNotasPersonalizacion(e.target.value)}
              />
            </FormField>

            <label className="form-label">Selecciona método de pago</label>
            <div className="payment-tabs" role="tablist">
              <button
                type="button"
                className={`payment-tab ${metodoPago === 'tarjeta' ? 'active' : ''}`}
                onClick={() => setMetodoPago('tarjeta')}
              >
                <CreditCard size={16} /> Tarjeta
              </button>
              <button
                type="button"
                className={`payment-tab ${metodoPago === 'transferencia' ? 'active' : ''}`}
                onClick={() => setMetodoPago('transferencia')}
              >
                <Landmark size={16} /> Transferencia
              </button>
              <button
                type="button"
                className={`payment-tab ${metodoPago === 'qr' ? 'active' : ''}`}
                onClick={() => setMetodoPago('qr')}
              >
                <QrCode size={16} /> Código QR
              </button>
            </div>

            {metodoPago === 'tarjeta' && (
              <div>
                <FormField label="Nombre del titular" required error={errores.tarjetaTitular}>
                  <input
                    type="text"
                    placeholder="Como figura en la tarjeta"
                    value={tarjetaTitular}
                    onChange={(e) => setTarjetaTitular(e.target.value)}
                  />
                </FormField>
                <FormField label="Número de tarjeta (16 dígitos)" required error={errores.tarjetaNumero}>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="4242 4242 4242 4242"
                    value={tarjetaNumero}
                    onChange={(e) => setTarjetaNumero(formatCardNumber(e.target.value))}
                  />
                </FormField>
                <div className="grid-2">
                  <FormField label="Vencimiento (MM/AA)" required error={errores.tarjetaVencimiento}>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="12/28"
                      value={tarjetaVencimiento}
                      onChange={(e) => setTarjetaVencimiento(formatExpiry(e.target.value))}
                    />
                  </FormField>
                  <FormField label="CVV" required error={errores.tarjetaCvv}>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="123"
                      value={tarjetaCvv}
                      onChange={(e) => setTarjetaCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    />
                  </FormField>
                </div>
              </div>
            )}

            {metodoPago === 'transferencia' && (
              <div>
                <FormField label="Entidad bancaria" required>
                  <select
                    value={bancoTransferencia}
                    onChange={(e) => setBancoTransferencia(e.target.value)}
                  >
                    <option value="Banco Nacional de Bolivia (BNB)">
                      Banco Nacional de Bolivia (BNB) — Cta. 150-0449201
                    </option>
                    <option value="Banco Unión">Banco Unión — Cta. 1-20948122</option>
                    <option value="Banco Mercantil Santa Cruz">
                      Banco Mercantil Santa Cruz — Cta. 4010893122
                    </option>
                    <option value="Banco Bisa">Banco Bisa — Cta. 291003481</option>
                  </select>
                </FormField>
                <FormField
                  label="Número de comprobante / referencia"
                  required
                  error={errores.referenciaTransferencia}
                >
                  <input
                    type="text"
                    placeholder="Ej. TRF-774521"
                    value={referenciaTransferencia}
                    onChange={(e) => setReferenciaTransferencia(e.target.value)}
                  />
                </FormField>
              </div>
            )}

            {metodoPago === 'qr' && (
              <div style={{ marginBottom: '1rem' }}>
                <div className="alert alert-info" style={{ marginBottom: '0.75rem' }}>
                  <QrCode size={18} />
                  <div>
                    Se generará un código QR Simple Bolivia exclusivo con tu comprobante al confirmar
                    el pedido.
                  </div>
                </div>
                <FormField label="Referencia QR generada" required error={errores.referenciaQr}>
                  <input
                    type="text"
                    value={referenciaQr}
                    onChange={(e) => setReferenciaQr(e.target.value)}
                  />
                </FormField>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={enviando || !isAuthenticated}
            >
              {enviando
                ? 'Procesando pago...'
                : `Confirmar y pagar ${formatearMoneda(totalCalculado)}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
