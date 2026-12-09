const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { queryOne } = require('../db/connection');
const { AppError } = require('./error.middleware');

/**
 * Extrae el valor de una cookie específica desde la cabecera Cookie.
 * @param {string|undefined} cookieHeader Cabecera Cookie cruda.
 * @param {string} nombre Nombre de la cookie a buscar.
 * @returns {string|null} Valor decodificado o null.
 */
function extraerCookie(cookieHeader, nombre) {
  if (typeof cookieHeader !== 'string' || !cookieHeader) {
    return null;
  }
  const pares = cookieHeader.split(';');
  for (const par of pares) {
    const idx = par.indexOf('=');
    if (idx === -1) continue;
    const clave = par.slice(0, idx).trim();
    if (clave === nombre) {
      return decodeURIComponent(par.slice(idx + 1).trim());
    }
  }
  return null;
}

/**
 * Obtiene el JWT desde cabecera Authorization Bearer o cookie de sesión.
 * @param {import('express').Request} req Petición HTTP.
 * @returns {string|null} Token JWT o null.
 */
function extraerTokenDesdeRequest(req) {
  const authHeader = req.headers?.authorization;
  if (typeof authHeader === 'string') {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match) {
      return match[1].trim();
    }
  }
  const cookieToken = extraerCookie(req.headers?.cookie, 'artesanias_session');
  if (cookieToken) {
    return cookieToken;
  }
  return null;
}

/**
 * Valida un token JWT contra el secreto y la base de datos.
 * @param {string|null} token Token JWT.
 * @returns {object|null} Usuario activo o null si no es válido.
 */
function resolverUsuarioDesdeToken(token) {
  if (!token) {
    return null;
  }
  const payload = jwt.verify(token, config.jwtSecret);

  const usuario = queryOne(
    `SELECT id, nombre, email, rol, taller_nombre, dias_disponibilidad_extra, eliminado
     FROM usuarios
     WHERE id = ?`,
    [payload.id]
  );

  if (!usuario || usuario.eliminado === 1) {
    return null;
  }

  return {
    id: usuario.id,
    nombre: usuario.nombre,
    email: usuario.email,
    rol: usuario.rol,
    taller_nombre: usuario.taller_nombre,
    dias_disponibilidad_extra: usuario.dias_disponibilidad_extra,
  };
}

/**
 * Middleware que exige un token JWT válido (Bearer o cookie de sesión) y asigna `req.usuario`.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function autenticarToken(req, res, next) {
  try {
    const token = extraerTokenDesdeRequest(req);
    if (!token) {
      return next(new AppError('Token de autenticación requerido', 401));
    }

    const usuario = resolverUsuarioDesdeToken(token);
    if (!usuario) {
      return next(new AppError('Usuario no autorizado o cuenta desactivada', 401));
    }

    req.usuario = usuario;
    return next();
  } catch (err) {
    return next(new AppError('Token inválido o expirado', 401));
  }
}

/**
 * Middleware de autorización basado en roles permitidos.
 * @param {...string} roles Lista de roles autorizados.
 * @returns {import('express').RequestHandler} Middleware de Express.
 */
function autorizarRoles(...roles) {
  return (req, res, next) => {
    if (!req.usuario) {
      return next(new AppError('Autenticación requerida', 401));
    }
    if (!roles.includes(req.usuario.rol)) {
      return next(new AppError('No tiene permisos para realizar esta acción', 403));
    }
    return next();
  };
}

/**
 * Middleware de autenticación opcional: asigna `req.usuario` si el token es válido,
 * o continúa sin error si no se envía o es inválido.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function autenticarOpcional(req, res, next) {
  try {
    const token = extraerTokenDesdeRequest(req);
    if (token) {
      const usuario = resolverUsuarioDesdeToken(token);
      if (usuario) {
        req.usuario = usuario;
      }
    }
  } catch (err) {
    // En autenticación opcional se ignoran tokens inválidos o expirados.
  }
  return next();
}

module.exports = {
  autenticarToken,
  autorizarRoles,
  autenticarOpcional,
};
