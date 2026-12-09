import React from 'react';
import { Eye, ShoppingCart, Clock, CheckCircle2 } from 'lucide-react';
import { formatearMoneda } from '../../utils/formatters';

/**
 * Tarjeta de pieza artesanal con presentación de galería de lujo andino.
 * @param {{ artesania: object, onVerDetalle: (artesania: object) => void, onAgregar: (artesania: object) => void }} props Props de la tarjeta.
 */
export default function CraftCard({ artesania, onVerDetalle, onAgregar }) {
  const stock = Number(artesania.stock) || 0;
  const dias = Number(artesania.dias_elaboracion) || 7;
  const semanas = Math.max(1, Math.ceil(dias / 7));
  const enStock = stock > 0;
  const permiteBajoDemanda = Boolean(Number(artesania.bajo_demanda));

  return (
    <article className="card craft-card">
      <div className="craft-image-wrap">
        <img
          src={artesania.imagen_url || '/images/artesania-1.jpg'}
          alt={artesania.nombre}
          loading="lazy"
        />
        <div className="craft-badges-top">
          {artesania.categoria_nombre && (
            <span className="badge badge-category">{artesania.categoria_nombre}</span>
          )}
          {enStock ? (
            <span className="badge badge-stock">
              <CheckCircle2 size={12} /> Stock: {stock}
            </span>
          ) : (
            <span className="badge badge-demanda">
              <Clock size={12} /> Bajo demanda · {dias}d (~{semanas} sem)
            </span>
          )}
        </div>
      </div>

      <div className="craft-body">
        <span className="eyebrow" style={{ marginBottom: '0.1rem' }}>
          {artesania.region}
        </span>
        <h3 className="craft-title">{artesania.nombre}</h3>
        <p className="craft-meta">
          <strong>Materiales:</strong> {artesania.materiales}
        </p>
        {enStock && permiteBajoDemanda && (
          <p className="craft-meta" style={{ color: 'var(--oro)', fontWeight: 600 }}>
            También elaborable bajo demanda ({dias} días de atelier)
          </p>
        )}

        <div className="craft-price">{formatearMoneda(artesania.precio)}</div>

        <div className="craft-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => onVerDetalle?.(artesania)}
          >
            <Eye size={15} /> Detalle
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onAgregar?.(artesania)}
            disabled={!enStock && !permiteBajoDemanda}
          >
            <ShoppingCart size={15} /> Adquirir
          </button>
        </div>
      </div>
    </article>
  );
}
