import React, { useState, useEffect, useCallback } from 'react';
import {
  Hammer,
  Bell,
  CalendarClock,
  ClipboardList,
  Plus,
  Edit3,
  Trash2,
  RotateCcw,
  Check,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { validarRequerido, validarNumeroPositivo } from '../utils/validators';
import { formatearMoneda, formatearFecha } from '../utils/formatters';
import FormField from '../components/common/FormField';
import Modal from '../components/common/Modal';

const ESTADOS_FABRICACION = [
  'Pendiente',
  'En preparación de material',
  'En tallado',
  'En acabado',
  'Terminado',
  'Enviado',
];

const ESTADOS_ENVIO_SUGERIDOS = [
  'En taller artesanal',
  'Preparando pedido',
  'En tránsito',
  'En tránsito internacional',
  'Entregado',
];

const IMAGENES_ARTESANIA = [
  { url: '/images/artesania-1.jpg', label: 'Foto #1 — Almohadón Rayado Andino (Bs. 90)' },
  { url: '/images/artesania-2.jpg', label: 'Foto #2 — Almohadón Escalonado Tierra (Bs. 90)' },
  { url: '/images/artesania-3.jpg', label: 'Foto #3 — Almohadón Gatito Gris (Bs. 180)' },
  { url: '/images/artesania-4.jpg', label: 'Foto #4 — Almohadón Mosaico Gatitos (Bs. 180)' },
  { url: '/images/artesania-5.jpg', label: 'Foto #5 — Almohadón Grande Pareja Gatitos (Bs. 200)' },
  { url: '/images/artesania-6.jpg', label: 'Foto #6 — Almohadón Grande Búho Andino (Bs. 200)' },
  { url: '/images/artesania-7.jpg', label: 'Foto #7 — Almohadón Búho Turquesa (Bs. 180)' },
  { url: '/images/artesania-8.jpg', label: 'Foto #8 — Cubrecama Cuadros Bosque (Bs. 700)' },
  { url: '/images/artesania-9.jpg', label: 'Foto #9 — Manta y Almohadón Gris Pizarra (Bs. 850)' },
  { url: '/images/artesania-10.jpg', label: 'Foto #10 — Cubrecama Azul Cobalto (Bs. 950)' },
  { url: '/images/artesania-11.jpg', label: 'Foto #11 — Cubrecama Ocre y Café Alpaca (Bs. 1450)' },
  { url: '/images/artesania-12.jpg', label: 'Foto #12 — Cubrecama Mosaico Floral Alpaca (Bs. 1750)' },
  { url: '/images/artesania-13.jpg', label: 'Foto #13 — Juego Cubrecama Marfil Alpaca (Bs. 2000)' },
];

const FORM_ARTESANIA_INICIAL = {
  nombre: '',
  categoria_id: '',
  descripcion: '',
  materiales: '',
  dimensiones: '',
  significado_cultural: '',
  region: '',
  precio: '',
  peso_kg: '0.5',
  stock: '0',
  bajo_demanda: true,
  dias_elaboracion: '7',
  imagen_url: '/images/artesania-1.jpg',
};

/**
 * Panel integral del Artesano: notificaciones del taller, disponibilidad,
 * gestión de pedidos en fabricación y CRUD completo de artesanías con eliminación lógica.
 * @returns {JSX.Element}
 */
export default function PanelArtesanoPage() {
  const { user, refreshProfile } = useAuth();

  const [notificaciones, setNotificaciones] = useState([]);
  const [pedidosPendientes, setPedidosPendientes] = useState([]);
  const [artesanias, setArtesanias] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [mostrarEliminados, setMostrarEliminados] = useState(false);

  const [tallerNombre, setTallerNombre] = useState(user?.taller_nombre || '');
  const [diasExtra, setDiasExtra] = useState(String(user?.dias_disponibilidad_extra ?? 0));
  const [guardandoDisp, setGuardandoDisp] = useState(false);

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');

  // Modal de actualización de estado de pedido
  const [pedidoEditando, setPedidoEditando] = useState(null);
  const [formEstadoPedido, setFormEstadoPedido] = useState({
    estado_fabricacion: 'Pendiente',
    estado_envio: 'En taller artesanal',
    ubicacion: '',
    descripcion: '',
  });
  const [guardandoPedido, setGuardandoPedido] = useState(false);
  const [errorModalPedido, setErrorModalPedido] = useState('');

  // Modal CRUD de Artesanía
  const [modalArtesaniaAbierto, setModalArtesaniaAbierto] = useState(false);
  const [artesaniaEditandoId, setArtesaniaEditandoId] = useState(null);
  const [formArtesania, setFormArtesania] = useState(FORM_ARTESANIA_INICIAL);
  const [erroresArtesania, setErroresArtesania] = useState({});
  const [guardandoArtesania, setGuardandoArtesania] = useState(false);
  const [errorModalArtesania, setErrorModalArtesania] = useState('');

  // Confirmación de eliminación lógica
  const [artesaniaAEliminar, setArtesaniaAEliminar] = useState(null);
  const [procesandoAccionId, setProcesandoAccionId] = useState(null);

  const cargarArtesanias = useCallback(async (incluirEliminados) => {
    const params = new URLSearchParams();
    if (incluirEliminados) params.set('incluir_eliminados', 'true');
    if (user?.rol === 'artesano') params.set('solo_mias', 'true');
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest(`/api/artesanias${query}`, { auth: true });
    const lista = Array.isArray(res) ? res : res?.artesanias || res?.data || [];
    setArtesanias(lista);
  }, [user?.rol]);

  const cargarTodo = useCallback(
    async (incluirEliminados = mostrarEliminados) => {
      setCargando(true);
      setError('');
      try {
        const [resumenRes, catRes] = await Promise.all([
          apiRequest('/api/taller/resumen', { auth: true }),
          apiRequest('/api/artesanias/categorias', { auth: true }).catch(() => []),
        ]);

        const dataResumen = resumenRes?.data || resumenRes || {};
        const notifs =
          dataResumen.notificaciones_taller || dataResumen.notificaciones || [];
        const pedidos = dataResumen.pedidosPendientes || dataResumen.pedidos || [];
        const tallerInfo = dataResumen.taller || dataResumen.artesano || dataResumen;

        setNotificaciones(Array.isArray(notifs) ? notifs : []);
        setPedidosPendientes(Array.isArray(pedidos) ? pedidos : []);
        setTallerNombre(tallerInfo.taller_nombre ?? user?.taller_nombre ?? '');
        setDiasExtra(String(tallerInfo.dias_disponibilidad_extra ?? user?.dias_disponibilidad_extra ?? 0));

        const listaCats = Array.isArray(catRes) ? catRes : catRes?.categorias || catRes?.data || [];
        setCategorias(listaCats);

        await cargarArtesanias(incluirEliminados);
      } catch (err) {
        const payload = err?.data || err?.payload || err || {};
        setError(payload?.message || err?.message || 'No se pudo cargar la información del taller.');
      } finally {
        setCargando(false);
      }
    },
    [cargarArtesanias, mostrarEliminados, user?.dias_disponibilidad_extra, user?.taller_nombre]
  );

  useEffect(() => {
    cargarTodo(mostrarEliminados);
  }, [cargarTodo, mostrarEliminados]);

  const handleToggleEliminados = async (checked) => {
    setMostrarEliminados(checked);
    try {
      await cargarArtesanias(checked);
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      setError(payload?.message || err?.message || 'Error al cargar el listado de artesanías.');
    }
  };

  const handleMarcarLeida = async (notifId) => {
    setError('');
    try {
      await apiRequest(`/api/taller/notificaciones/${notifId}/leer`, {
        method: 'PATCH',
        auth: true,
      });
      setNotificaciones((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, leida: 1 } : n))
      );
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      setError(payload?.message || err?.message || 'No se pudo marcar la notificación.');
    }
  };

  const handleGuardarDisponibilidad = async (e) => {
    e.preventDefault();
    setError('');
    setMensajeExito('');

    const diasNum = Number(diasExtra);
    if (!tallerNombre.trim()) {
      setError('El nombre del taller es obligatorio.');
      return;
    }
    if (Number.isNaN(diasNum) || diasNum < 0) {
      setError('Los días adicionales de disponibilidad deben ser un número mayor o igual a 0.');
      return;
    }

    setGuardandoDisp(true);
    try {
      await apiRequest('/api/taller/disponibilidad', {
        method: 'PATCH',
        auth: true,
        body: {
          taller_nombre: tallerNombre.trim(),
          dias_disponibilidad_extra: Math.floor(diasNum),
        },
      });
      setMensajeExito('Disponibilidad y nombre del taller actualizados correctamente.');
      if (typeof refreshProfile === 'function') {
        await refreshProfile().catch(() => {});
      }
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      setError(payload?.message || err?.message || 'Error al actualizar la disponibilidad.');
    } finally {
      setGuardandoDisp(false);
    }
  };

  const abrirModalPedido = (pedido) => {
    setPedidoEditando(pedido);
    setErrorModalPedido('');
    setFormEstadoPedido({
      estado_fabricacion: pedido.estado_fabricacion || 'Pendiente',
      estado_envio: pedido.estado_envio || 'En taller artesanal',
      ubicacion: tallerNombre || 'Taller Artesanal',
      descripcion: '',
    });
  };

  const handleActualizarEstadoPedido = async (e) => {
    e.preventDefault();
    if (!pedidoEditando) return;
    setErrorModalPedido('');

    if (!formEstadoPedido.ubicacion.trim() || !formEstadoPedido.descripcion.trim()) {
      setErrorModalPedido('Ingresa la ubicación actual y una descripción del avance.');
      return;
    }

    setGuardandoPedido(true);
    try {
      await apiRequest(`/api/pedidos/${pedidoEditando.id}/estado`, {
        method: 'PATCH',
        auth: true,
        body: {
          estado_fabricacion: formEstadoPedido.estado_fabricacion,
          estado_envio: formEstadoPedido.estado_envio.trim(),
          ubicacion: formEstadoPedido.ubicacion.trim(),
          descripcion: formEstadoPedido.descripcion.trim(),
        },
      });
      setMensajeExito(`Pedido ${pedidoEditando.codigo_rastreo} actualizado correctamente.`);
      setPedidoEditando(null);
      await cargarTodo(mostrarEliminados);
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      setErrorModalPedido(payload?.message || err?.message || 'No se pudo actualizar el pedido.');
    } finally {
      setGuardandoPedido(false);
    }
  };

  const abrirModalNuevaArtesania = () => {
    setArtesaniaEditandoId(null);
    setErroresArtesania({});
    setErrorModalArtesania('');
    setFormArtesania({
      ...FORM_ARTESANIA_INICIAL,
      categoria_id: categorias[0]?.id ? String(categorias[0].id) : '',
    });
    setModalArtesaniaAbierto(true);
  };

  const abrirModalEditarArtesania = (item) => {
    setArtesaniaEditandoId(item.id);
    setErroresArtesania({});
    setErrorModalArtesania('');
    setFormArtesania({
      nombre: item.nombre || '',
      categoria_id: item.categoria_id ? String(item.categoria_id) : '',
      descripcion: item.descripcion || '',
      materiales: item.materiales || '',
      dimensiones: item.dimensiones || '',
      significado_cultural: item.significado_cultural || '',
      region: item.region || '',
      precio: item.precio !== undefined ? String(item.precio) : '',
      peso_kg: item.peso_kg !== undefined ? String(item.peso_kg) : '0.5',
      stock: item.stock !== undefined ? String(item.stock) : '0',
      bajo_demanda: Boolean(item.bajo_demanda),
      dias_elaboracion: item.dias_elaboracion !== undefined ? String(item.dias_elaboracion) : '7',
      imagen_url: item.imagen_url || '/images/artesania-1.jpg',
    });
    setModalArtesaniaAbierto(true);
  };

  const validarFormArtesania = () => {
    const errs = {};
    const camposTexto = [
      ['nombre', 'Nombre', 3],
      ['categoria_id', 'Categoría', 1],
      ['descripcion', 'Descripción', 10],
      ['materiales', 'Materiales', 3],
      ['dimensiones', 'Dimensiones', 2],
      ['significado_cultural', 'Significado cultural', 5],
      ['region', 'Región', 2],
      ['imagen_url', 'Imagen', 1],
    ];

    for (const [key, label, minLen] of camposTexto) {
      const val = String(formArtesania[key] ?? '');
      if (!validarRequerido(val, 1)) {
        errs[key] = `El campo ${label} es obligatorio.`;
      } else if (!validarRequerido(val, minLen)) {
        errs[key] = `El campo ${label} debe tener al menos ${minLen} caracteres.`;
      }
    }

    if (!validarNumeroPositivo(formArtesania.precio)) {
      errs.precio = 'El precio debe ser un número mayor a 0.';
    }

    if (!validarNumeroPositivo(formArtesania.peso_kg)) {
      errs.peso_kg = 'El peso debe ser mayor a 0.';
    }

    const stockNum = Number(formArtesania.stock);
    if (formArtesania.stock === '' || Number.isNaN(stockNum) || stockNum < 0 || !Number.isInteger(stockNum)) {
      errs.stock = 'El stock debe ser un número entero mayor o igual a 0.';
    }

    const diasNum = Number(formArtesania.dias_elaboracion);
    if (
      formArtesania.dias_elaboracion === '' ||
      Number.isNaN(diasNum) ||
      diasNum < 0 ||
      !Number.isInteger(diasNum)
    ) {
      errs.dias_elaboracion = 'Los días de elaboración deben ser un entero >= 0.';
    } else if (formArtesania.bajo_demanda && diasNum < 1) {
      errs.dias_elaboracion = 'Para piezas bajo demanda, indica al menos 1 día de elaboración.';
    }

    setErroresArtesania(errs);
    return Object.keys(errs).length === 0;
  };

  const handleGuardarArtesania = async (e) => {
    e.preventDefault();
    setErrorModalArtesania('');
    if (!validarFormArtesania()) return;

    const payload = {
      nombre: formArtesania.nombre.trim(),
      categoria_id: Number(formArtesania.categoria_id),
      descripcion: formArtesania.descripcion.trim(),
      materiales: formArtesania.materiales.trim(),
      dimensiones: formArtesania.dimensiones.trim(),
      significado_cultural: formArtesania.significado_cultural.trim(),
      region: formArtesania.region.trim(),
      precio: Number(formArtesania.precio),
      peso_kg: Number(formArtesania.peso_kg),
      stock: Number(formArtesania.stock),
      bajo_demanda: formArtesania.bajo_demanda ? 1 : 0,
      dias_elaboracion: Number(formArtesania.dias_elaboracion),
      imagen_url: formArtesania.imagen_url.trim(),
    };

    setGuardandoArtesania(true);
    try {
      if (artesaniaEditandoId) {
        await apiRequest(`/api/artesanias/${artesaniaEditandoId}`, {
          method: 'PUT',
          auth: true,
          body: payload,
        });
        setMensajeExito(`Artesanía "${payload.nombre}" actualizada correctamente.`);
      } else {
        await apiRequest('/api/artesanias', {
          method: 'POST',
          auth: true,
          body: payload,
        });
        setMensajeExito(`Artesanía "${payload.nombre}" creada correctamente.`);
      }
      setModalArtesaniaAbierto(false);
      await cargarArtesanias(mostrarEliminados);
    } catch (err) {
      const errData = err?.data || err?.payload || err || {};
      const detalleTexto = Array.isArray(errData?.detalles)
        ? errData.detalles.map((d) => d.mensaje).join(' | ')
        : '';
      setErrorModalArtesania(
        detalleTexto || errData?.error || errData?.message || err?.message || 'No se pudo guardar la artesanía.'
      );
    } finally {
      setGuardandoArtesania(false);
    }
  };

  const handleConfirmarEliminar = async () => {
    if (!artesaniaAEliminar) return;
    setError('');
    setMensajeExito('');
    setProcesandoAccionId(artesaniaAEliminar.id);

    try {
      await apiRequest(`/api/artesanias/${artesaniaAEliminar.id}`, {
        method: 'DELETE',
        auth: true,
      });
      setMensajeExito(`Artesanía "${artesaniaAEliminar.nombre}" eliminada lógicamente.`);
      setArtesaniaAEliminar(null);
      await cargarArtesanias(mostrarEliminados);
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      setError(payload?.message || err?.message || 'No se pudo eliminar la artesanía.');
    } finally {
      setProcesandoAccionId(null);
    }
  };

  const handleRestaurarArtesania = async (item) => {
    setError('');
    setMensajeExito('');
    setProcesandoAccionId(item.id);
    try {
      await apiRequest(`/api/artesanias/${item.id}/restaurar`, {
        method: 'PATCH',
        auth: true,
      });
      setMensajeExito(`Artesanía "${item.nombre}" restaurada correctamente.`);
      await cargarArtesanias(mostrarEliminados);
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      setError(payload?.message || err?.message || 'No se pudo restaurar la artesanía.');
    } finally {
      setProcesandoAccionId(null);
    }
  };

  const notificacionesNoLeidas = notificaciones.filter((n) => !n.leida).length;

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
            <Hammer size={26} />
            Panel del Taller Artesanal
          </h1>
          <p style={{ color: '#6b7280', marginTop: '0.25rem' }}>
            Administra tus notificaciones, disponibilidad de producción, pedidos y catálogo de piezas.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => cargarTodo(mostrarEliminados)}
          disabled={cargando}
        >
          <RefreshCw size={16} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
          Actualizar panel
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

      {mensajeExito && (
        <div className="alert alert-success" role="status" style={{ marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <CheckCircle2 size={18} />
            <span>{mensajeExito}</span>
          </div>
        </div>
      )}

      {/* Secciones 1 y 2 en Grid */}
      <div className="grid-2" style={{ gap: '1.25rem', marginBottom: '1.5rem' }}>
        {/* Sección 1: Notificaciones */}
        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '0.85rem',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Bell size={19} />
              Notificaciones de Nuevos Pedidos
            </h2>
            <span
              className="badge"
              style={{
                backgroundColor: notificacionesNoLeidas > 0 ? '#fef3c7' : '#e5e7eb',
                color: notificacionesNoLeidas > 0 ? '#92400e' : '#374151',
              }}
            >
              {notificacionesNoLeidas} sin leer
            </span>
          </div>

          {notificaciones.length === 0 ? (
            <p style={{ color: '#6b7280' }}>No hay notificaciones registradas en el taller.</p>
          ) : (
            <div style={{ display: 'grid', gap: '0.65rem', maxHeight: '290px', overflowY: 'auto' }}>
              {notificaciones.map((notif) => (
                <div
                  key={notif.id}
                  style={{
                    padding: '0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #e5e7eb',
                    backgroundColor: notif.leida ? '#f9fafb' : '#fffbeb',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '0.75rem',
                  }}
                >
                  <div style={{ fontSize: '0.9rem' }}>
                    <div style={{ fontWeight: notif.leida ? 400 : 600 }}>{notif.mensaje}</div>
                    <div style={{ color: '#6b7280', fontSize: '0.8rem', marginTop: '0.2rem' }}>
                      {formatearFecha(notif.creado_en)}
                    </div>
                  </div>
                  {!notif.leida ? (
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => handleMarcarLeida(notif.id)}
                      style={{ whiteSpace: 'nowrap' }}
                    >
                      <Check size={14} style={{ marginRight: '0.25rem', verticalAlign: 'text-bottom' }} />
                      Marcar leída
                    </button>
                  ) : (
                    <span className="badge" style={{ backgroundColor: '#e5e7eb', color: '#4b5563' }}>
                      Leída
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sección 2: Disponibilidad del Taller */}
        <div className="card">
          <h2
            style={{
              margin: '0 0 0.85rem 0',
              fontSize: '1.1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <CalendarClock size={19} />
            Disponibilidad del Taller
          </h2>

          <form onSubmit={handleGuardarDisponibilidad}>
            <FormField label="Nombre del taller" required>
              <input
                type="text"
                value={tallerNombre}
                onChange={(e) => setTallerNombre(e.target.value)}
                placeholder="Ej. Taller Ancestral Qhatu Bolivia"
                disabled={guardandoDisp}
              />
            </FormField>

            <FormField
              label="Días de disponibilidad extra (carga laboral actual)"
              required
              hint="Se suman automáticamente al tiempo de elaboración en nuevos pedidos bajo demanda."
            >
              <input
                type="number"
                min="0"
                step="1"
                value={diasExtra}
                onChange={(e) => setDiasExtra(e.target.value)}
                disabled={guardandoDisp}
              />
            </FormField>

            <button type="submit" className="btn btn-primary" disabled={guardandoDisp}>
              {guardandoDisp ? 'Guardando...' : 'Guardar disponibilidad'}
            </button>
          </form>
        </div>
      </div>

      {/* Sección 3: Gestión de Pedidos en Taller */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h2
          style={{
            margin: '0 0 0.85rem 0',
            fontSize: '1.15rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
          }}
        >
          <ClipboardList size={20} />
          Gestión de Pedidos en Taller ({pedidosPendientes.length})
        </h2>

        {pedidosPendientes.length === 0 ? (
          <p style={{ color: '#6b7280' }}>No hay pedidos asignados al taller por el momento.</p>
        ) : (
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Código Rastreo</th>
                  <th>Tipo</th>
                  <th>Fabricación</th>
                  <th>Envío / Destino</th>
                  <th>Entrega Estimada</th>
                  <th>Total</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {pedidosPendientes.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.codigo_rastreo}</strong>
                    </td>
                    <td>
                      <span className="badge">{p.tipo_pedido}</span>
                    </td>
                    <td>
                      <span className="badge badge-warning" style={{ backgroundColor: '#fef3c7', color: '#92400e' }}>
                        {p.estado_fabricacion}
                      </span>
                    </td>
                    <td>
                      <div>{p.estado_envio}</div>
                      <small style={{ color: '#6b7280' }}>{p.destino}</small>
                    </td>
                    <td>{p.fecha_estimada_entrega}</td>
                    <td>{formatearMoneda(p.total)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => abrirModalPedido(p)}
                      >
                        Actualizar estado
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Sección 4: CRUD completo de Artesanías con Eliminación Lógica */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.85rem',
            marginBottom: '1rem',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Catálogo de Artesanías (CRUD)</h2>
            <p style={{ color: '#6b7280', margin: '0.2rem 0 0 0', fontSize: '0.88rem' }}>
              Crea, edita, elimina lógicamente o restaura piezas artesanales.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={mostrarEliminados}
                onChange={(e) => handleToggleEliminados(e.target.checked)}
              />
              <span>Mostrar eliminados</span>
            </label>

            <button type="button" className="btn btn-primary" onClick={abrirModalNuevaArtesania}>
              <Plus size={16} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
              Nueva Artesanía
            </button>
          </div>
        </div>

        {artesanias.length === 0 ? (
          <p style={{ color: '#6b7280' }}>No hay artesanías para mostrar.</p>
        ) : (
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Imagen</th>
                  <th>Nombre / Región</th>
                  <th>Categoría</th>
                  <th>Precio</th>
                  <th>Stock / Demanda</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {artesanias.map((item) => {
                  const estaEliminado = Boolean(item.eliminado);
                  const ocupado = procesandoAccionId === item.id;
                  const catNombre =
                    item.categoria_nombre ||
                    categorias.find((c) => c.id === item.categoria_id)?.nombre ||
                    `Cat. #${item.categoria_id}`;

                  return (
                    <tr
                      key={item.id}
                      style={estaEliminado ? { opacity: 0.65, backgroundColor: '#fef2f2' } : undefined}
                    >
                      <td>
                        <img
                          src={item.imagen_url}
                          alt={item.nombre}
                          style={{
                            width: '52px',
                            height: '52px',
                            objectFit: 'cover',
                            borderRadius: '6px',
                            border: '1px solid #e5e7eb',
                          }}
                        />
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{item.nombre}</div>
                        <small style={{ color: '#6b7280' }}>{item.region}</small>
                      </td>
                      <td>{catNombre}</td>
                      <td>{formatearMoneda(item.precio)}</td>
                      <td>
                        <div>Stock: {item.stock}</div>
                        <small style={{ color: '#6b7280' }}>
                          {item.bajo_demanda ? `Bajo demanda (${item.dias_elaboracion} días)` : 'Solo stock'}
                        </small>
                      </td>
                      <td>
                        {estaEliminado ? (
                          <span
                            className="badge badge-danger"
                            style={{ backgroundColor: '#fee2e2', color: '#991b1b' }}
                          >
                            Eliminado
                          </span>
                        ) : (
                          <span
                            className="badge badge-success"
                            style={{ backgroundColor: '#dcfce7', color: '#166534' }}
                          >
                            Activo
                          </span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                          {estaEliminado ? (
                            <button
                              type="button"
                              className="btn btn-secondary"
                              onClick={() => handleRestaurarArtesania(item)}
                              disabled={ocupado}
                            >
                              <RotateCcw
                                size={14}
                                style={{ marginRight: '0.25rem', verticalAlign: 'text-bottom' }}
                              />
                              {ocupado ? 'Restaurando...' : 'Restaurar'}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="btn btn-outline"
                                onClick={() => abrirModalEditarArtesania(item)}
                                disabled={ocupado}
                              >
                                <Edit3
                                  size={14}
                                  style={{ marginRight: '0.25rem', verticalAlign: 'text-bottom' }}
                                />
                                Editar
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger"
                                onClick={() => setArtesaniaAEliminar(item)}
                                disabled={ocupado}
                              >
                                <Trash2
                                  size={14}
                                  style={{ marginRight: '0.25rem', verticalAlign: 'text-bottom' }}
                                />
                                Eliminar (Lógico)
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Actualizar Estado de Pedido */}
      <Modal
        isOpen={Boolean(pedidoEditando)}
        onClose={() => setPedidoEditando(null)}
        title={`Actualizar Pedido ${pedidoEditando?.codigo_rastreo || ''}`}
      >
        <form onSubmit={handleActualizarEstadoPedido}>
          {errorModalPedido && (
            <div className="alert alert-error" style={{ marginBottom: '0.85rem' }}>
              {errorModalPedido}
            </div>
          )}

          <FormField label="Estado de fabricación" required>
            <select
              value={formEstadoPedido.estado_fabricacion}
              onChange={(e) =>
                setFormEstadoPedido((prev) => ({ ...prev, estado_fabricacion: e.target.value }))
              }
            >
              {ESTADOS_FABRICACION.map((est) => (
                <option key={est} value={est}>
                  {est}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Estado de envío" required>
            <input
              type="text"
              list="estados-envio-sugeridos"
              value={formEstadoPedido.estado_envio}
              onChange={(e) =>
                setFormEstadoPedido((prev) => ({ ...prev, estado_envio: e.target.value }))
              }
              placeholder="Ej. En taller artesanal, En tránsito..."
            />
            <datalist id="estados-envio-sugeridos">
              {ESTADOS_ENVIO_SUGERIDOS.map((e) => (
                <option key={e} value={e} />
              ))}
            </datalist>
          </FormField>

          <FormField label="Ubicación actual" required>
            <input
              type="text"
              value={formEstadoPedido.ubicacion}
              onChange={(e) =>
                setFormEstadoPedido((prev) => ({ ...prev, ubicacion: e.target.value }))
              }
              placeholder="Ej. Oruro - Taller Ancestral"
            />
          </FormField>

          <FormField label="Descripción del evento de seguimiento" required>
            <textarea
              rows={3}
              value={formEstadoPedido.descripcion}
              onChange={(e) =>
                setFormEstadoPedido((prev) => ({ ...prev, descripcion: e.target.value }))
              }
              placeholder="Describe el avance actual de la pieza o despacho..."
            />
          </FormField>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '1rem' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setPedidoEditando(null)}
              disabled={guardandoPedido}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={guardandoPedido}>
              {guardandoPedido ? 'Guardando...' : 'Guardar actualización'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Crear / Editar Artesanía */}
      <Modal
        isOpen={modalArtesaniaAbierto}
        onClose={() => setModalArtesaniaAbierto(false)}
        title={artesaniaEditandoId ? 'Editar Artesanía' : 'Nueva Artesanía'}
      >
        <form onSubmit={handleGuardarArtesania} noValidate>
          {errorModalArtesania && (
            <div className="alert alert-error" style={{ marginBottom: '0.85rem' }}>
              {errorModalArtesania}
            </div>
          )}

          <div className="grid-2" style={{ gap: '0.75rem' }}>
            <FormField label="Nombre de la artesanía" error={erroresArtesania.nombre} required>
              <input
                type="text"
                value={formArtesania.nombre}
                onChange={(e) => setFormArtesania((p) => ({ ...p, nombre: e.target.value }))}
                placeholder="Ej. Aguayo Ceremonial"
              />
            </FormField>

            <FormField label="Categoría" error={erroresArtesania.categoria_id} required>
              <select
                value={formArtesania.categoria_id}
                onChange={(e) => setFormArtesania((p) => ({ ...p, categoria_id: e.target.value }))}
              >
                <option value="">Selecciona una categoría</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField label="Descripción" error={erroresArtesania.descripcion} required>
            <textarea
              rows={2}
              value={formArtesania.descripcion}
              onChange={(e) => setFormArtesania((p) => ({ ...p, descripcion: e.target.value }))}
              placeholder="Descripción técnica y artística de la pieza..."
            />
          </FormField>

          <div className="grid-2" style={{ gap: '0.75rem' }}>
            <FormField label="Materiales" error={erroresArtesania.materiales} required>
              <input
                type="text"
                value={formArtesania.materiales}
                onChange={(e) => setFormArtesania((p) => ({ ...p, materiales: e.target.value }))}
                placeholder="Ej. Lana de alpaca y tintes naturales"
              />
            </FormField>

            <FormField label="Dimensiones" error={erroresArtesania.dimensiones} required>
              <input
                type="text"
                value={formArtesania.dimensiones}
                onChange={(e) => setFormArtesania((p) => ({ ...p, dimensiones: e.target.value }))}
                placeholder="Ej. 110 cm x 95 cm"
              />
            </FormField>
          </div>

          <FormField
            label="Significado cultural"
            error={erroresArtesania.significado_cultural}
            required
          >
            <textarea
              rows={2}
              value={formArtesania.significado_cultural}
              onChange={(e) =>
                setFormArtesania((p) => ({ ...p, significado_cultural: e.target.value }))
              }
              placeholder="Historia, simbolismo o tradición cultural que representa..."
            />
          </FormField>

          <div className="grid-2" style={{ gap: '0.75rem' }}>
            <FormField label="Región de origen" error={erroresArtesania.region} required>
              <input
                type="text"
                value={formArtesania.region}
                onChange={(e) => setFormArtesania((p) => ({ ...p, region: e.target.value }))}
                placeholder="Ej. Chuquisaca - Tarabuco"
              />
            </FormField>

            <FormField label="Imagen ilustrativa" error={erroresArtesania.imagen_url} required>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <select
                  value={formArtesania.imagen_url}
                  onChange={(e) => setFormArtesania((p) => ({ ...p, imagen_url: e.target.value }))}
                  style={{ flex: 1 }}
                >
                  {IMAGENES_ARTESANIA.map((img) => (
                    <option key={img.url} value={img.url}>
                      {img.label} ({img.url})
                    </option>
                  ))}
                </select>
                <img
                  src={formArtesania.imagen_url}
                  alt="Vista previa"
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '6px',
                    border: '1px solid #d1d5db',
                    objectFit: 'cover',
                  }}
                />
              </div>
            </FormField>
          </div>

          <div className="grid-2" style={{ gap: '0.75rem' }}>
            <FormField label="Precio (Bs.)" error={erroresArtesania.precio} required>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={formArtesania.precio}
                onChange={(e) => setFormArtesania((p) => ({ ...p, precio: e.target.value }))}
              />
            </FormField>

            <FormField label="Peso (kg)" error={erroresArtesania.peso_kg} required>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={formArtesania.peso_kg}
                onChange={(e) => setFormArtesania((p) => ({ ...p, peso_kg: e.target.value }))}
              />
            </FormField>
          </div>

          <div className="grid-2" style={{ gap: '0.75rem' }}>
            <FormField label="Stock disponible" error={erroresArtesania.stock} required>
              <input
                type="number"
                min="0"
                step="1"
                value={formArtesania.stock}
                onChange={(e) => setFormArtesania((p) => ({ ...p, stock: e.target.value }))}
              />
            </FormField>

            <FormField
              label="Días de elaboración"
              error={erroresArtesania.dias_elaboracion}
              required
            >
              <input
                type="number"
                min="0"
                step="1"
                value={formArtesania.dias_elaboracion}
                onChange={(e) =>
                  setFormArtesania((p) => ({ ...p, dias_elaboracion: e.target.value }))
                }
              />
            </FormField>
          </div>

          <div style={{ margin: '0.5rem 0 1rem 0' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={Boolean(formArtesania.bajo_demanda)}
                onChange={(e) =>
                  setFormArtesania((p) => ({ ...p, bajo_demanda: e.target.checked }))
                }
              />
              <span>Permitir fabricación bajo demanda cuando no haya stock</span>
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setModalArtesaniaAbierto(false)}
              disabled={guardandoArtesania}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={guardandoArtesania}>
              {guardandoArtesania
                ? 'Guardando...'
                : artesaniaEditandoId
                  ? 'Actualizar Artesanía'
                  : 'Crear Artesanía'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Confirmación Eliminación Lógica */}
      <Modal
        isOpen={Boolean(artesaniaAEliminar)}
        onClose={() => setArtesaniaAEliminar(null)}
        title="Confirmar Eliminación Lógica"
      >
        <p style={{ marginTop: 0 }}>
          ¿Deseas eliminar lógicamente la artesanía{' '}
          <strong>{artesaniaAEliminar?.nombre}</strong>? Dejará de mostrarse en el catálogo público,
          pero podrás restaurarla en cualquier momento activando &ldquo;Mostrar eliminados&rdquo;.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '1rem' }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setArtesaniaAEliminar(null)}
            disabled={Boolean(procesandoAccionId)}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={handleConfirmarEliminar}
            disabled={Boolean(procesandoAccionId)}
          >
            {procesandoAccionId ? 'Eliminando...' : 'Sí, eliminar lógicamente'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
