import React, { useState, useEffect, useCallback } from 'react';
import { Users, RefreshCw, Trash2, RotateCcw, Search, CheckCircle2, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatearFecha } from '../utils/formatters';

const CUENTAS_PRECONFIGURADAS = [
  'quetzal@artesanias.bo',
  'yamil@artesanias.bo',
  'kevin@artesanias.bo',
  'abuelita@artesanias.bo',
];

const ETIQUETAS_ROL = {
  admin: { label: 'Administrador', bg: '#ede9fe', color: '#5b21b6' },
  artesano: { label: 'Artesano', bg: '#fef3c7', color: '#92400e' },
  cliente: { label: 'Cliente', bg: '#e0f2fe', color: '#075985' },
};

/**
 * Página de administración de usuarios para rol administrador.
 * Permite listar usuarios (incluyendo eliminados lógicamente), cambiar roles,
 * eliminar lógicamente y restaurar cuentas.
 * @returns {JSX.Element}
 */
export default function AdminUsuariosPage() {
  const { user: usuarioActual } = useAuth();

  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [procesandoId, setProcesandoId] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [mostrarEliminados, setMostrarEliminados] = useState(true);
  const [mensajeExito, setMensajeExito] = useState('');
  const [error, setError] = useState('');

  const cargarUsuarios = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const res = await apiRequest('/api/usuarios?incluir_eliminados=true', { auth: true });
      const lista = Array.isArray(res) ? res : res?.usuarios || res?.data || [];
      setUsuarios(lista);
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      setError(payload?.message || err?.message || 'No se pudieron cargar los usuarios.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarUsuarios();
  }, [cargarUsuarios]);

  const handleEliminarLogico = async (usuario) => {
    setError('');
    setMensajeExito('');
    setProcesandoId(usuario.id);

    try {
      await apiRequest(`/api/usuarios/${usuario.id}`, {
        method: 'DELETE',
        auth: true,
      });
      setMensajeExito(`Usuario "${usuario.nombre}" eliminado lógicamente.`);
      await cargarUsuarios();
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      setError(payload?.message || err?.message || 'No se pudo eliminar el usuario.');
    } finally {
      setProcesandoId(null);
    }
  };

  const handleRestaurar = async (usuario) => {
    setError('');
    setMensajeExito('');
    setProcesandoId(usuario.id);

    try {
      await apiRequest(`/api/usuarios/${usuario.id}/restaurar`, {
        method: 'PATCH',
        auth: true,
      });
      setMensajeExito(`Usuario "${usuario.nombre}" restaurado correctamente.`);
      await cargarUsuarios();
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      setError(payload?.message || err?.message || 'No se pudo restaurar el usuario.');
    } finally {
      setProcesandoId(null);
    }
  };

  const usuariosFiltrados = usuarios.filter((u) => {
    if (!mostrarEliminados && u.eliminado) return false;
    if (!busqueda.trim()) return true;
    const q = busqueda.trim().toLowerCase();
    return (
      (u.nombre || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.rol || '').toLowerCase().includes(q) ||
      (u.taller_nombre || '').toLowerCase().includes(q)
    );
  });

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
            <Users size={26} />
            Administración de Usuarios
          </h1>
          <p style={{ color: '#6b7280', marginTop: '0.25rem' }}>
            Administra bajas lógicas y restauraciones de cuentas de clientes. Las cuentas de administrador y artesano están preconfiguradas directamente en el código del sistema.
          </p>
        </div>

        <button type="button" className="btn btn-secondary" onClick={cargarUsuarios} disabled={cargando}>
          <RefreshCw size={16} style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
          Actualizar lista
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

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '420px' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: '0.75rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
              }}
            />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre, correo, rol o taller..."
              style={{ paddingLeft: '2.25rem', width: '100%' }}
            />
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={mostrarEliminados}
              onChange={(e) => setMostrarEliminados(e.target.checked)}
            />
            <span>Mostrar usuarios eliminados</span>
          </label>
        </div>
      </div>

      <div className="card">
        {cargando ? (
          <p style={{ color: '#6b7280', padding: '1rem 0' }}>Cargando usuarios...</p>
        ) : usuariosFiltrados.length === 0 ? (
          <p style={{ color: '#6b7280', padding: '1rem 0' }}>
            No hay usuarios que coincidan con los criterios actuales.
          </p>
        ) : (
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Correo</th>
                  <th>Taller</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th>Registro</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {usuariosFiltrados.map((u) => {
                  const esMismoUsuario = usuarioActual?.id === u.id;
                  const esCuentaSistema = CUENTAS_PRECONFIGURADAS.includes(String(u.email || '').toLowerCase());
                  const estaEliminado = Boolean(u.eliminado);
                  const ocupado = procesandoId === u.id;
                  const metaRol = ETIQUETAS_ROL[u.rol] || { label: u.rol, bg: '#f3f4f6', color: '#374151' };

                  return (
                    <tr
                      key={u.id}
                      style={estaEliminado ? { opacity: 0.65, backgroundColor: '#fef2f2' } : undefined}
                    >
                      <td style={{ fontWeight: 600 }}>
                        {u.nombre}
                        {esMismoUsuario && (
                          <span
                            className="badge"
                            style={{
                              marginLeft: '0.45rem',
                              backgroundColor: '#e0e7ff',
                              color: '#3730a3',
                            }}
                          >
                            Tú
                          </span>
                        )}
                      </td>
                      <td>{u.email}</td>
                      <td>{u.taller_nombre || <span style={{ color: '#9ca3af' }}>—</span>}</td>
                      <td>
                        <span
                          className="badge"
                          style={{ backgroundColor: metaRol.bg, color: metaRol.color }}
                        >
                          {metaRol.label}
                        </span>
                        {esCuentaSistema && (
                          <div style={{ fontSize: '0.72rem', color: '#6b7280', marginTop: '0.2rem' }}>
                            Cuenta del sistema
                          </div>
                        )}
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
                      <td>{u.creado_en ? formatearFecha(u.creado_en) : '—'}</td>
                      <td>
                        {estaEliminado ? (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => handleRestaurar(u)}
                            disabled={ocupado}
                          >
                            <RotateCcw
                              size={15}
                              style={{ marginRight: '0.3rem', verticalAlign: 'text-bottom' }}
                            />
                            {ocupado ? 'Restaurando...' : 'Restaurar'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-danger"
                            onClick={() => handleEliminarLogico(u)}
                            disabled={ocupado || esMismoUsuario || esCuentaSistema}
                            title={
                              esMismoUsuario
                                ? 'No puedes eliminar tu propia cuenta activa'
                                : esCuentaSistema
                                  ? 'Cuenta preconfigurada del sistema protegida'
                                  : 'Eliminar lógicamente'
                            }
                          >
                            <Trash2
                              size={15}
                              style={{ marginRight: '0.3rem', verticalAlign: 'text-bottom' }}
                            />
                            {ocupado ? 'Eliminando...' : 'Eliminar'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
