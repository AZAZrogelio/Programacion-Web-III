import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Store,
  Clock,
  CreditCard,
  Truck,
  ArrowRight,
  Sparkles,
  Hammer,
  BarChart3,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatearMoneda } from '../utils/formatters';

const EXPERIENCIA_CLIENTE = [
  {
    subtitulo: 'Curaduría Patrimonial',
    titulo: 'Catálogo Cultural Auténtico',
    descripcion:
      'Explora piezas irrepetibles hechas a mano por maestros bolivianos, acompañadas de su origen geográfico, materiales nobles, dimensiones y significado ancestral.',
    icono: Store,
    ruta: '/catalogo',
    cta: 'Explorar colección',
  },
  {
    subtitulo: 'Elaboración a Medida',
    titulo: 'Pedidos Bajo Demanda',
    descripcion:
      'Encarga obras exclusivas fuera de stock inmediato. Calculamos con total transparencia los días o semanas de elaboración manual en el taller del maestro.',
    icono: Clock,
    ruta: '/bajo-demanda',
    cta: 'Cotizar elaboración',
  },
  {
    subtitulo: 'Alcance Global',
    titulo: 'Envíos y Pagos Seguros',
    descripcion:
      'Cotización automática de envío nacional e internacional con pago verificado mediante tarjeta, transferencia bancaria o código QR Simple Bolivia.',
    icono: CreditCard,
    ruta: '/carrito',
    cta: 'Ir al carrito',
  },
  {
    subtitulo: 'Trazabilidad Completa',
    titulo: 'Seguimiento en Tiempo Real',
    descripcion:
      'Acompaña cada etapa de tu pieza —desde el tallado o tejido en taller hasta la entrega— con tu código privado de seguimiento y comprobante PDF.',
    icono: Truck,
    ruta: '/seguimiento',
    cta: 'Rastrear mi pedido',
  },
];

/**
 * Ornamento geométrico Chakana (Cruz Andina) en filigrana dorada para separadores editoriales.
 */
function ChakanaDivider() {
  return (
    <div className="andean-divider" aria-hidden="true">
      <svg className="andean-chakana" viewBox="0 0 24 24" fill="currentColor">
        <path d="M9 2h6v3h3v3h3v8h-3v3h-3v3H9v-3H6v-3H3V8h3V5h3V2zm2 7v6h2V9h-2z" />
      </svg>
    </div>
  );
}

/**
 * Página de inicio orientada al cliente con estética de casa boliviana de alta artesanía.
 */
export default function HomePage() {
  const [destacadas, setDestacadas] = useState([]);
  const { hasRole } = useAuth();

  useEffect(() => {
    let active = true;
    apiRequest('/api/artesanias', { method: 'GET', auth: false })
      .then((data) => {
        if (!active) return;
        const lista = Array.isArray(data) ? data : data.artesanias || [];
        setDestacadas(lista.slice(0, 6));
      })
      .catch(() => {
        // Silencioso en la portada si el backend aún está iniciando
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <section className="hero">
        <div className="hero-tag">
          <Sparkles size={14} /> Casa Boliviana de Alta Artesanía
        </div>
        <h1>Herencia Ancestral de los Andes, Elevada a Pieza de Colección</h1>
        <p>
          Conectamos de forma directa y transparente a los más distinguidos maestros artesanos de
          Bolivia con coleccionistas y compradores nacionales e internacionales. Cada obra preserva
          técnicas milenarias en textiles, cerámica, plata y madera noble, disponible en stock
          inmediato o elaborada exclusivamente bajo demanda.
        </p>
        <div className="hero-actions">
          <Link to="/catalogo" className="btn btn-accent">
            <Store size={17} /> Explorar Colección
          </Link>
          <Link to="/bajo-demanda" className="btn btn-outline-light">
            <Clock size={17} /> Encargo Bajo Demanda
          </Link>
          <Link to="/seguimiento" className="btn btn-outline-light">
            <Truck size={17} /> Rastrear Mi Pedido
          </Link>
          {hasRole('artesano') && (
            <Link to="/panel-artesano" className="btn btn-outline-light">
              <Hammer size={17} /> Mi Taller
            </Link>
          )}
          {hasRole('admin') && (
            <Link to="/reportes" className="btn btn-outline-light">
              <BarChart3 size={17} /> Administración
            </Link>
          )}
        </div>
      </section>

      <section className="luxury-strip" aria-label="Pilares de la casa artesanal">
        <div className="luxury-strip-item">
          <div className="luxury-strip-label">Origen Certificado</div>
          <div className="luxury-strip-title">Maestros de los 9 Departamentos</div>
        </div>
        <div className="luxury-strip-item">
          <div className="luxury-strip-label">Atelier Exclusivo</div>
          <div className="luxury-strip-title">Stock Selecto y Obras Bajo Demanda</div>
        </div>
        <div className="luxury-strip-item">
          <div className="luxury-strip-label">Envío Asegurado</div>
          <div className="luxury-strip-title">Cobertura Nacional e Internacional</div>
        </div>
      </section>

      {destacadas.length > 0 && (
        <section>
          <div className="page-header" style={{ marginBottom: '1.5rem' }}>
            <div>
              <span className="eyebrow">Selección Curada</span>
              <h2 className="section-title" style={{ marginBottom: '0.2rem' }}>
                Obras Destacadas de Nuestros Talleres
              </h2>
              <p className="page-subtitle">
                Almohadones tejidos a mano, diseños exclusivos de gatitos y búhos, y cubrecamas en lana acrílica y alpaca boliviana.
              </p>
            </div>
            <Link to="/catalogo" className="btn btn-primary btn-sm">
              Ver catálogo completo <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid-3">
            {destacadas.map((item) => (
              <article key={item.id} className="card craft-card">
                <div className="craft-image-wrap">
                  <img src={item.imagen_url} alt={item.nombre} loading="lazy" />
                  <div className="craft-badges-top">
                    <span className="badge badge-category">{item.region}</span>
                    <span
                      className={`badge ${Number(item.stock) > 0 ? 'badge-stock' : 'badge-demanda'}`}
                    >
                      {Number(item.stock) > 0
                        ? `En stock · ${item.stock}`
                        : `Bajo demanda · ${item.dias_elaboracion}d`}
                    </span>
                  </div>
                </div>
                <div className="craft-body">
                  <span className="eyebrow" style={{ marginBottom: '0.15rem' }}>
                    {item.categoria_nombre || 'Alta Artesanía'}
                  </span>
                  <h3 className="craft-title">{item.nombre}</h3>
                  <p className="craft-meta">{item.materiales}</p>
                  <div className="craft-price">{formatearMoneda(item.precio)}</div>
                  <div className="craft-actions">
                    <Link to="/catalogo" className="btn btn-outline btn-sm btn-block">
                      Ver ficha cultural <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <ChakanaDivider />

      <section>
        <div className="page-header" style={{ marginBottom: '1.5rem' }}>
          <div>
            <span className="eyebrow">Experiencia de Coleccionista</span>
            <h2 className="section-title" style={{ marginBottom: '0.2rem' }}>
              El Estándar de Nuestra Casa Artesanal
            </h2>
            <p className="page-subtitle">
              Comercio justo directo con el creador, tiempos claros y protección integral en cada compra.
            </p>
          </div>
        </div>

        <div className="grid-2">
          {EXPERIENCIA_CLIENTE.map((item) => {
            const IconComponent = item.icono;
            return (
              <article key={item.titulo} className="card">
                <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '0.5rem',
                    }}
                  >
                    <span className="eyebrow" style={{ marginBottom: 0 }}>
                      {item.subtitulo}
                    </span>
                    <IconComponent size={20} color="var(--oro)" />
                  </div>
                  <h3
                    style={{
                      margin: '0 0 0.5rem',
                      color: 'var(--obsidiana)',
                      fontSize: '1.4rem',
                      fontFamily: 'var(--font-display)',
                    }}
                  >
                    {item.titulo}
                  </h3>
                  <p
                    style={{
                      margin: '0 0 1.25rem',
                      color: 'var(--texto-suave)',
                      fontSize: '0.92rem',
                      flex: 1,
                    }}
                  >
                    {item.descripcion}
                  </p>
                  <div>
                    <Link to={item.ruta} className="btn btn-outline btn-sm">
                      {item.cta} <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
