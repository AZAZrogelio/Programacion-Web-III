import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

/**
 * Envuelve rutas protegidas exigiendo sesión iniciada y opcionalmente roles permitidos.
 * @param {{ roles?: string[], children: React.ReactNode }} props Props del componente.
 */
export default function ProtectedRoute({ roles, children }) {
  const { loading, isAuthenticated, hasRole, user } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="card" style={{ padding: '2rem', textAlign: 'center' }}>
        <div className="spinner" />
        <p style={{ marginTop: '0.75rem' }}>Verificando sesión...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && roles.length > 0 && !hasRole(...roles)) {
    return (
      <div className="card" style={{ maxWidth: '560px', margin: '2rem auto' }}>
        <div className="card-header">
          <h3>Acceso restringido</h3>
        </div>
        <div className="card-body">
          <div className="alert alert-error">
            <div>
              Tu rol actual (<strong>{user?.rol}</strong>) no tiene permisos para acceder a esta
              sección. Se requiere uno de los roles: <strong>{roles.join(', ')}</strong>.
            </div>
          </div>
          <Link to="/" className="btn btn-primary">
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  return children;
}
