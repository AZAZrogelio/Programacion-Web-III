import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import ProtectedRoute from './components/common/ProtectedRoute';

import HomePage from './pages/HomePage';
import CatalogoPage from './pages/CatalogoPage';
import PedidosBajoDemandaPage from './pages/PedidosBajoDemandaPage';
import CarritoPagoPage from './pages/CarritoPagoPage';
import SeguimientoPage from './pages/SeguimientoPage';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import RecuperarContrasenaPage from './pages/RecuperarContrasenaPage';
import PanelArtesanoPage from './pages/PanelArtesanoPage';
import EstadisticasReportesPage from './pages/EstadisticasReportesPage';
import LogsAccesoPage from './pages/LogsAccesoPage';
import AdminUsuariosPage from './pages/AdminUsuariosPage';

/**
 * Componente raíz de enrutamiento y layout de Artesanías Online.
 */
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <div className="app-shell">
            <Navbar />
            <main className="main-content">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/catalogo" element={<CatalogoPage />} />
                <Route path="/bajo-demanda" element={<PedidosBajoDemandaPage />} />
                <Route path="/carrito" element={<CarritoPagoPage />} />
                <Route path="/seguimiento" element={<SeguimientoPage />} />

                <Route path="/login" element={<LoginPage />} />
                <Route path="/registro" element={<RegisterPage />} />
                <Route path="/recuperar-contrasena" element={<RecuperarContrasenaPage />} />
                <Route path="/recuperar" element={<Navigate to="/recuperar-contrasena" replace />} />

                <Route
                  path="/panel-artesano"
                  element={
                    <ProtectedRoute roles={['artesano', 'admin']}>
                      <PanelArtesanoPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/reportes"
                  element={
                    <ProtectedRoute roles={['admin']}>
                      <EstadisticasReportesPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="/estadisticas" element={<Navigate to="/reportes" replace />} />
                <Route
                  path="/logs-acceso"
                  element={
                    <ProtectedRoute roles={['admin']}>
                      <LogsAccesoPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/usuarios"
                  element={
                    <ProtectedRoute roles={['admin']}>
                      <AdminUsuariosPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="/admin-usuarios" element={<Navigate to="/admin/usuarios" replace />} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
