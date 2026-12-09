import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ShoppingCart, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useCart } from '../context/CartContext';
import { formatearMoneda } from '../utils/formatters';
import CraftCard from '../components/catalog/CraftCard';
import Modal from '../components/common/Modal';

/**
 * Módulo 1: Catálogo Digital Interactivo con filtros y vista modal cultural detallada.
 */
export default function CatalogoPage() {
  const [artesanias, setArtesanias] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [busqueda, setBusqueda] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState('todas');
  const [disponibilidadFiltro, setDisponibilidadFiltro] = useState('todas');

  const [seleccionada, setSeleccionada] = useState(null);
  const [cantidadModal, setCantidadModal] = useState(1);
  const [mensajeCarrito, setMensajeCarrito] = useState('');

  const { agregarItem } = useCart();

  useEffect(() => {
    let active = true;
    async function cargarDatos() {
      setLoading(true);
      setError('');
      try {
        const [resArt, resCat] = await Promise.all([
          apiRequest('/api/artesanias', { method: 'GET', auth: false }),
          apiRequest('/api/artesanias/categorias', { method: 'GET', auth: false }).catch(() => []),
        ]);
        if (!active) return;

        const listaArt = Array.isArray(resArt) ? resArt : resArt.artesanias || [];
        const listaCat = Array.isArray(resCat) ? resCat : resCat.categorias || [];

        setArtesanias(listaArt);
        setCategorias(listaCat);
      } catch (err) {
        if (active) {
          setError(err.message || 'No se pudo cargar el catálogo de artesanías.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    cargarDatos();
    return () => {
      active = false;
    };
  }, []);

  const categoriasDisponibles = useMemo(() => {
    if (categorias.length > 0) return categorias;
    const map = new Map();
    artesanias.forEach((a) => {
      if (a.categoria_id && a.categoria_nombre) {
        map.set(String(a.categoria_id), {
          id: a.categoria_id,
          nombre: a.categoria_nombre,
        });
      }
    });
    return Array.from(map.values());
  }, [categorias, artesanias]);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return artesanias.filter((item) => {
      const coincideTexto =
        !q ||
        String(item.nombre || '').toLowerCase().includes(q) ||
        String(item.region || '').toLowerCase().includes(q) ||
        String(item.materiales || '').toLowerCase().includes(q) ||
        String(item.descripcion || '').toLowerCase().includes(q);

      const coincideCat =
        categoriaFiltro === 'todas' || String(item.categoria_id) === String(categoriaFiltro);

      const stock = Number(item.stock) || 0;
      let coincideDisp = true;
      if (disponibilidadFiltro === 'stock') {
        coincideDisp = stock > 0;
      } else if (disponibilidadFiltro === 'bajo_demanda') {
        coincideDisp = stock === 0;
      }

      return coincideTexto && coincideCat && coincideDisp;
    });
  }, [artesanias, busqueda, categoriaFiltro, disponibilidadFiltro]);

  const handleAgregar = (artesania, cantidad = 1) => {
    agregarItem(artesania, cantidad);
    setMensajeCarrito(
      `Se agregó "${artesania.nombre}" (${cantidad} u.) al carrito de compras.`
    );
    setTimeout(() => setMensajeCarrito(''), 3500);
  };

  const abrirDetalle = (artesania) => {
    setSeleccionada(artesania);
    setCantidadModal(1);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Catálogo Digital Interactivo</h1>
          <p className="page-subtitle">
            Explora obras auténticas de maestros artesanos bolivianos. Revisa materiales,
            dimensiones, significado cultural y disponibilidad inmediata o bajo demanda.
          </p>
        </div>
        <Link to="/carrito" className="btn btn-secondary">
          <ShoppingCart size={18} /> Ir al Carrito
        </Link>
      </div>

      {mensajeCarrito && (
        <div className="alert alert-success" role="status">
          <CheckCircle2 size={18} />
          <div>
            {mensajeCarrito}{' '}
            <Link to="/carrito" style={{ fontWeight: 700 }}>
              Ver carrito y pagar
            </Link>
          </div>
        </div>
      )}

      <div className="filter-bar" role="search">
        <div>
          <label className="form-label" htmlFor="filtro-busqueda">
            Buscar artesanía, material o región
          </label>
          <div style={{ position: 'relative' }}>
            <input
              id="filtro-busqueda"
              type="search"
              placeholder="Ej. Aguayo, plata, Oruro, alpaca..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="form-label" htmlFor="filtro-categoria">
            Categoría
          </label>
          <select
            id="filtro-categoria"
            value={categoriaFiltro}
            onChange={(e) => setCategoriaFiltro(e.target.value)}
          >
            <option value="todas">Todas las categorías</option>
            {categoriasDisponibles.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.nombre}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="form-label" htmlFor="filtro-disponibilidad">
            Disponibilidad
          </label>
          <select
            id="filtro-disponibilidad"
            value={disponibilidadFiltro}
            onChange={(e) => setDisponibilidadFiltro(e.target.value)}
          >
            <option value="todas">Todas las piezas</option>
            <option value="stock">En stock inmediato</option>
            <option value="bajo_demanda">Solo bajo demanda</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ padding: '2.5rem', textAlign: 'center' }}>
          <div className="spinner" />
          <p style={{ marginTop: '0.75rem' }}>Cargando catálogo artesanal...</p>
        </div>
      ) : error ? (
        <div className="alert alert-error">{error}</div>
      ) : filtradas.length === 0 ? (
        <div className="empty-state">
          <Search size={32} style={{ marginBottom: '0.5rem' }} />
          <h3>No se encontraron artesanías</h3>
          <p>Intenta limpiar o ajustar los filtros de búsqueda.</p>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setBusqueda('');
              setCategoriaFiltro('todas');
              setDisponibilidadFiltro('todas');
            }}
          >
            Restablecer filtros
          </button>
        </div>
      ) : (
        <div className="grid-cards">
          {filtradas.map((artesania) => (
            <CraftCard
              key={artesania.id}
              artesania={artesania}
              onVerDetalle={abrirDetalle}
              onAgregar={(item) => handleAgregar(item, 1)}
            />
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(seleccionada)}
        onClose={() => setSeleccionada(null)}
        title={seleccionada?.nombre || 'Detalle de Artesanía'}
      >
        {seleccionada && (
          <div>
            <div className="grid-2" style={{ alignItems: 'start', marginBottom: '1rem' }}>
              <div
                style={{
                  border: '1px solid var(--borde)',
                  borderRadius: 'var(--radio-sm)',
                  overflow: 'hidden',
                  background: 'var(--crema)',
                }}
              >
                <img
                  src={seleccionada.imagen_url || '/images/artesania-1.jpg'}
                  alt={seleccionada.nombre}
                />
              </div>

              <div>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.65rem' }}>
                  {seleccionada.categoria_nombre && (
                    <span className="badge badge-info">{seleccionada.categoria_nombre}</span>
                  )}
                  <span
                    className={`badge ${Number(seleccionada.stock) > 0 ? 'badge-stock' : 'badge-demanda'
                      }`}
                  >
                    {Number(seleccionada.stock) > 0
                      ? `En stock: ${seleccionada.stock} u.`
                      : `Bajo demanda (${seleccionada.dias_elaboracion} días)`}
                  </span>
                </div>

                <div
                  style={{
                    fontSize: '1.5rem',
                    fontWeight: 800,
                    color: 'var(--terracota)',
                    marginBottom: '0.65rem',
                  }}
                >
                  {formatearMoneda(seleccionada.precio)}
                </div>

                <p style={{ margin: '0 0 0.5rem', fontSize: '0.92rem' }}>
                  <strong>Región:</strong> {seleccionada.region}
                </p>
                <p style={{ margin: '0 0 0.5rem', fontSize: '0.92rem' }}>
                  <strong>Dimensiones:</strong> {seleccionada.dimensiones}
                </p>
                <p style={{ margin: '0 0 0.5rem', fontSize: '0.92rem' }}>
                  <strong>Peso aproximado:</strong> {seleccionada.peso_kg || 0.5} kg
                </p>
                {(seleccionada.taller_nombre || seleccionada.artesano_nombre) && (
                  <p style={{ margin: '0 0 0.5rem', fontSize: '0.92rem' }}>
                    <strong>Taller / Maestro:</strong>{' '}
                    {seleccionada.taller_nombre || seleccionada.artesano_nombre}
                  </p>
                )}
              </div>
            </div>

            <div className="card" style={{ background: 'var(--crema)', marginBottom: '1rem' }}>
              <div className="card-body">
                <p style={{ margin: '0 0 0.6rem' }}>
                  <strong>Descripción:</strong> {seleccionada.descripcion}
                </p>
                <p style={{ margin: '0 0 0.6rem' }}>
                  <strong>Materiales y técnica:</strong> {seleccionada.materiales}
                </p>
                <p style={{ margin: 0, color: 'var(--indigo)' }}>
                  <Sparkles size={15} style={{ verticalAlign: 'text-bottom', marginRight: '4px' }} />
                  <strong>Significado cultural:</strong> {seleccionada.significado_cultural}
                </p>
              </div>
            </div>

            {Number(seleccionada.stock) === 0 || cantidadModal > Number(seleccionada.stock) ? (
              <div className="alert alert-warning">
                <Clock size={18} />
                <div>
                  Esta solicitud incluye elaboración manual bajo demanda: tiempo estimado de{' '}
                  <strong>{seleccionada.dias_elaboracion} días</strong> (~
                  {Math.max(1, Math.ceil(Number(seleccionada.dias_elaboracion) / 7))} semanas) antes
                  del despacho.
                </div>
              </div>
            ) : null}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <div className="qty-control">
                <button
                  type="button"
                  onClick={() => setCantidadModal((q) => Math.max(1, q - 1))}
                  aria-label="Disminuir cantidad"
                >
                  −
                </button>
                <span>{cantidadModal}</span>
                <button
                  type="button"
                  onClick={() => setCantidadModal((q) => q + 1)}
                  aria-label="Aumentar cantidad"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  handleAgregar(seleccionada, cantidadModal);
                  setSeleccionada(null);
                }}
              >
                <ShoppingCart size={18} /> Agregar {cantidadModal} al carrito
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
