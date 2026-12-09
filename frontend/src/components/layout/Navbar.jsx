import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  ShoppingCart,
  LogOut,
  LogIn,
  UserPlus,
  BookOpen,
  Hammer,
  BarChart3,
  ShieldCheck,
  Users,
  Truck,
  Clock,
  Store,
  Home,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

/**
 * Barra de navegación principal responsive con menú hamburguesa en móvil y control de accesos por rol.
 */
export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, isAuthenticated, hasRole, logout } = useAuth();
  const { totalItems } = useCart();
  const navigate = useNavigate();

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = async () => {
    await logout();
    closeMenu();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="navbar-brand" onClick={closeMenu}>
          <span className="brand-mark" aria-hidden="true">
            AO
          </span>
          <span className="brand-text-wrap">
            <span className="brand-title">Artesanías Online</span>
            <span className="brand-subtitle">Alta Artesanía · Bolivia</span>
          </span>
        </Link>

        <button
          type="button"
          className="nav-toggle"
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        <nav className={`nav-links ${menuOpen ? 'open' : ''}`} aria-label="Menú principal">
          <div className="nav-group">
            <NavLink to="/" end className="nav-link" onClick={closeMenu}>
              <Home size={16} /> Inicio
            </NavLink>
            <NavLink to="/catalogo" className="nav-link" onClick={closeMenu}>
              <Store size={16} /> Catálogo
            </NavLink>
            <NavLink to="/bajo-demanda" className="nav-link" onClick={closeMenu}>
              <Clock size={16} /> Bajo Demanda
            </NavLink>
            <NavLink to="/seguimiento" className="nav-link" onClick={closeMenu}>
              <Truck size={16} /> Seguimiento
            </NavLink>
            <NavLink to="/carrito" className="nav-link" onClick={closeMenu}>
              <ShoppingCart size={16} />
              <span>Carrito</span>
              {totalItems > 0 && <span className="nav-badge">{totalItems}</span>}
            </NavLink>

            {hasRole('artesano', 'admin') && (
              <NavLink to="/panel-artesano" className="nav-link" onClick={closeMenu}>
                <Hammer size={16} /> {hasRole('admin') ? 'Panel Taller' : 'Mi Taller'}
              </NavLink>
            )}

            {hasRole('admin') && (
              <>
                <NavLink to="/reportes" className="nav-link" onClick={closeMenu}>
                  <BarChart3 size={16} /> Reportes y Gráficos
                </NavLink>
                <NavLink to="/logs-acceso" className="nav-link" onClick={closeMenu}>
                  <ShieldCheck size={16} /> Logs de Acceso
                </NavLink>
                <NavLink to="/admin/usuarios" className="nav-link" onClick={closeMenu}>
                  <Users size={16} /> Usuarios
                </NavLink>
                <a
                  href="/api/docs"
                  target="_blank"
                  rel="noreferrer"
                  className="nav-link"
                  onClick={closeMenu}
                >
                  <BookOpen size={16} /> API Docs
                </a>
              </>
            )}
          </div>

          <div className="nav-user-box">
            {isAuthenticated ? (
              <>
                <span className="nav-user-pill">
                  <span>{user?.nombre}</span>
                  <span className="badge badge-neutral">{user?.rol}</span>
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={handleLogout}
                >
                  <LogOut size={16} /> Cerrar Sesión
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline btn-sm" onClick={closeMenu}>
                  <LogIn size={16} /> Iniciar Sesión
                </Link>
                <Link to="/registro" className="btn btn-primary btn-sm" onClick={closeMenu}>
                  <UserPlus size={16} /> Registro
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
