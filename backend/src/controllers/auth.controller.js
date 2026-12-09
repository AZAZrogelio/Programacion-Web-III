const { crearCaptcha } = require('../utils/captcha.util');
const { evaluarFortalezaContrasena } = require('../utils/password.util');
const { parsearNavegador, obtenerIpCliente } = require('../utils/browser.util');
const authService = require('../services/auth.service');

/**
 * Genera y retorna un nuevo CAPTCHA SVG junto con su identificador único.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function obtenerCaptcha(req, res, next) {
  try {
    const captcha = crearCaptcha();
    return res.status(200).json(captcha);
  } catch (err) {
    return next(err);
  }
}

/**
 * Evalúa la fortaleza de una contraseña enviada en el cuerpo de la petición.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function evaluarContrasena(req, res, next) {
  try {
    const resultado = evaluarFortalezaContrasena(req.body?.password || '');
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

/**
 * Registra un nuevo usuario cliente o artesano.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
async function registrar(req, res, next) {
  try {
    const resultado = await authService.registrarUsuario(req.body);
    return res.status(201).json(resultado);
  } catch (err) {
    return next(err);
  }
}

/**
 * Inicia sesión validando CAPTCHA, bloqueo temporal y credenciales; retorna JWT y usuario.
 * En caso de fallo o bloqueo, delega a error.middleware incluyendo bloqueadoHasta,
 * segundosRestantes e intentosRestantes en el JSON de respuesta.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
async function login(req, res, next) {
  try {
    const { email, password, captchaId, captchaTexto } = req.body || {};
    const userAgent = req.headers['user-agent'] || '';
    const ip = obtenerIpCliente(req);
    const browser = parsearNavegador(userAgent);

    const resultado = await authService.iniciarSesion({
      email,
      password,
      captchaId,
      captchaTexto,
      ip,
      browser,
      userAgent,
    });

    if (resultado && resultado.token) {
      res.cookie('artesanias_session', resultado.token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 8 * 60 * 60 * 1000,
      });
    }

    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

/**
 * Cierra la sesión del usuario autenticado y registra el evento de salida en los logs.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function logout(req, res, next) {
  try {
    const userAgent = req.headers['user-agent'] || '';
    const ip = obtenerIpCliente(req);
    const browser = parsearNavegador(userAgent);

    const resultado = authService.cerrarSesion({
      usuario: req.usuario,
      ip,
      browser,
      userAgent,
    });

    res.clearCookie('artesanias_session', { path: '/' });
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

/**
 * Retorna el perfil del usuario autenticado.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
function perfil(req, res, next) {
  try {
    const usuario = authService.obtenerPerfil(req.usuario.id);
    return res.status(200).json({ usuario });
  } catch (err) {
    return next(err);
  }
}

/**
 * Solicita un código de recuperación de contraseña para un correo registrado.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
async function olvideContrasena(req, res, next) {
  try {
    const resultado = await authService.solicitarRecuperacionContrasena(req.body?.email);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

/**
 * Restablece la contraseña utilizando el código de recuperación recibido.
 * @param {import('express').Request} req Petición HTTP.
 * @param {import('express').Response} res Respuesta HTTP.
 * @param {import('express').NextFunction} next Siguiente middleware.
 */
async function restablecer(req, res, next) {
  try {
    const { email, token, nuevaPassword } = req.body || {};
    const resultado = await authService.restablecerContrasena({
      email,
      token,
      nuevaPassword,
    });
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  obtenerCaptcha,
  evaluarContrasena,
  registrar,
  login,
  logout,
  perfil,
  olvideContrasena,
  restablecer,
};
