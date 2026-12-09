import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

/**
 * Pie de página orientado al cliente. Las herramientas de administración y documentación API
 * se muestran únicamente cuando inicia sesión una cuenta con rol administrador.
 */
export default function Footer() {
  const { hasRole } = useAuth();
  const esAdmin = hasRole('admin');
  const esArtesano = hasRole('artesano');

  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <h4>Artesanías Online — Tienda Artesanal de Bolivia</h4>
          <p>
            Conectamos directamente a maestros artesanos bolivianos con compradores nacionales e
            internacionales, ofreciendo piezas auténticas en stock y creaciones personalizadas bajo
            demanda con envío garantizado.
          </p>
        </div>

        <div>
          <h4>Explora la Tienda</h4>
          <ul>
            <li>
              <Link to="/catalogo">Catálogo de Artesanías</Link>
            </li>
            <li>
              <Link to="/bajo-demanda">Pedidos Bajo Demanda</Link>
            </li>
            <li>
              <Link to="/carrito">Carrito de Compras</Link>
            </li>
            <li>
              <Link to="/seguimiento">Seguimiento de Pedidos</Link>
            </li>
          </ul>
        </div>

        {esAdmin ? (
          <div>
            <h4>Administración y API</h4>
            <ul>
              <li>
                <Link to="/reportes">Estadísticas y Reportes PDF</Link>
              </li>
              <li>
                <Link to="/logs-acceso">Logs de Acceso</Link>
              </li>
              <li>
                <Link to="/admin/usuarios">Gestión de Usuarios</Link>
              </li>
              <li>
                <a href="/api/docs" target="_blank" rel="noreferrer">
                  Documentación Swagger UI (/api/docs)
                </a>
              </li>
              <li>
                <a href="/api/scalar" target="_blank" rel="noreferrer">
                  Documentación Scalar (/api/scalar)
                </a>
              </li>
            </ul>
          </div>
        ) : (
          <div>
            <h4>Atención al Cliente</h4>
            <ul>
              <li>Envíos a los 9 departamentos de Bolivia y al exterior</li>
              <li>Pagos mediante Tarjeta, Transferencia Bancaria y Código QR</li>
              <li>Garantía de autenticidad directa de cada taller</li>
              {esArtesano && (
                <li>
                  <Link to="/panel-artesano">Ir a Mi Taller Artesanal</Link>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>

      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Artesanías Online Bolivia · Comercio Justo Artesanal</span>
        <span>Hecho a mano en Bolivia</span>
      </div>
    </footer>
  );
}
