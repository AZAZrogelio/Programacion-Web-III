import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getToken, setToken as persistToken } from '../api/client';

const AuthContext = createContext(null);

/**
 * Proveedor global de autenticación, perfil de usuario y control de roles.
 * @param {{ children: React.ReactNode }} props Hijos envueltos por el proveedor.
 */
export function AuthProvider({ children }) {
  const [token, setTokenState] = useState(() => getToken());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getToken()));

  const clearSession = useCallback(() => {
    persistToken(null);
    setTokenState(null);
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const activeToken = getToken();
    if (!activeToken) {
      setUser(null);
      setLoading(false);
      return null;
    }

    try {
      const data = await apiRequest('/api/auth/perfil', { method: 'GET', auth: true });
      const perfil = data.usuario || data.user || data;
      setUser(perfil);
      setTokenState(activeToken);
      return perfil;
    } catch {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    if (getToken()) {
      refreshProfile();
    } else {
      setLoading(false);
    }
  }, [refreshProfile]);

  const login = useCallback(async (email, password, captchaId, captchaTexto) => {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      auth: false,
      body: { email, password, captchaId, captchaTexto },
    });

    const newToken = data.token;
    const perfil = data.usuario || data.user || null;
    if (newToken) {
      persistToken(newToken);
      setTokenState(newToken);
    }
    setUser(perfil);
    return data;
  }, []);

  const register = useCallback(async (datos) => {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      auth: false,
      body: datos,
    });

    if (data.token) {
      persistToken(data.token);
      setTokenState(data.token);
      setUser(data.usuario || data.user || null);
    }
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getToken()) {
        await apiRequest('/api/auth/logout', { method: 'POST', auth: true });
      }
    } catch {
      // Aunque el token haya expirado, cerramos la sesión localmente
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const hasRole = useCallback(
    (...roles) => {
      if (!user || !user.rol) return false;
      const flatRoles = roles.flat().filter(Boolean);
      if (flatRoles.length === 0) return true;
      return flatRoles.includes(user.rol);
    },
    [user]
  );

  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(user && token),
    hasRole,
    login,
    register,
    logout,
    refreshProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Hook para consumir el contexto de autenticación.
 * @returns {object} Estado y métodos de autenticación.
 */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de un AuthProvider');
  }
  return ctx;
}
