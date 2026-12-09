const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const config = require('../config/env');
const { queryOne, runQuery } = require('../db/connection');
const { AppError } = require('../middleware/error.middleware');
const {
  evaluarFortalezaContrasena,
  encriptarContrasena,
  verificarContrasena,
} = require('../utils/password.util');
const { validarCaptcha } = require('../utils/captcha.util');
const { validarEmail } = require('../utils/validators.util');
const { registrarLogAcceso } = require('./logs.service');

const MAX_INTENTOS_FALLIDOS = 3;
const EXPIRACION_RECUPERACION_MS = 15 * 60 * 1000;

/**
 * Registra un nuevo usuario cliente o artesano validando fortaleza de contraseña y unicidad de correo.
 * @param {object} datos Datos del registro.
 * @returns {Promise<{ mensaje: string, usuario: object, fortaleza: object }>} Resultado del registro.
 */
async function registrarUsuario(datos) {
  const fortaleza = evaluarFortalezaContrasena(datos.password);
  if (fortaleza.nivel === 'debil') {
    throw new AppError(
      'La contraseña es muy débil. Debe tener al menos 8 caracteres y cumplir al menos 3 requisitos (mayúscula, minúscula, número o carácter especial).',
      400,
      [{ campo: 'password', mensaje: 'La contraseña debe alcanzar nivel intermedio o fuerte.' }]
    );
  }

  const emailNorm = String(datos.email).trim().toLowerCase();
  const existente = queryOne('SELECT id FROM usuarios WHERE LOWER(email) = ?', [emailNorm]);
  if (existente) {
    throw new AppError('El correo electrónico ya se encuentra registrado', 409);
  }

  if (datos.rol !== undefined && datos.rol !== 'cliente') {
    throw new AppError(
      'Solo se permite el registro público de cuentas de cliente. Las cuentas de artesano y administrador están preconfiguradas en el código del sistema.',
      403
    );
  }

  const rol = 'cliente';
  const passwordHash = await encriptarContrasena(datos.password);
  const tallerNombre = null;
  const diasExtra = 0;

  const insertRes = runQuery(
    `INSERT INTO usuarios (
      nombre, email, password_hash, fortaleza_password, rol, taller_nombre, dias_disponibilidad_extra
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      String(datos.nombre).trim(),
      emailNorm,
      passwordHash,
      fortaleza.nivel,
      rol,
      tallerNombre,
      diasExtra,
    ]
  );

  const usuario = queryOne(
    `SELECT id, nombre, email, fortaleza_password, rol, taller_nombre, dias_disponibilidad_extra, creado_en
     FROM usuarios
     WHERE id = ?`,
    [Number(insertRes.lastInsertRowid)]
  );

  return {
    mensaje: 'Usuario registrado exitosamente',
    usuario,
    fortaleza,
  };
}

/**
 * Autentica un usuario validando CAPTCHA, estado de bloqueo, contraseña y generando JWT.
 * Registra en `logs_acceso` los eventos ingreso, intento_fallido o bloqueo.
 * @param {object} params Parámetros de inicio de sesión.
 * @returns {Promise<{ token: string, usuario: object }>} Token JWT y datos del usuario.
 */
async function iniciarSesion({
  email,
  password,
  captchaId,
  captchaTexto,
  ip,
  browser,
  userAgent,
}) {
  const captchaValido = validarCaptcha(captchaId, captchaTexto);
  if (!captchaValido) {
    throw new AppError('CAPTCHA inválido o expirado', 400);
  }

  const emailNorm = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!emailNorm || typeof password !== 'string' || !password) {
    throw new AppError('Debe ingresar correo electrónico y contraseña', 400);
  }

  const usuario = queryOne(
    `SELECT id, nombre, email, password_hash, fortaleza_password, rol, taller_nombre,
            dias_disponibilidad_extra, intentos_fallidos, bloqueado_hasta
     FROM usuarios
     WHERE LOWER(email) = ? AND eliminado = 0`,
    [emailNorm]
  );

  if (!usuario) {
    registrarLogAcceso({
      usuarioId: null,
      usuarioNombre: 'Desconocido',
      usuarioEmail: emailNorm,
      ip,
      evento: 'intento_fallido',
      browser,
      userAgent,
    });
    throw new AppError('Credenciales inválidas', 401);
  }

  if (usuario.bloqueado_hasta) {
    const fechaDesbloqueo = new Date(usuario.bloqueado_hasta);
    const ahora = new Date();
    if (fechaDesbloqueo > ahora) {
      const segundosRestantes = Math.ceil((fechaDesbloqueo.getTime() - ahora.getTime()) / 1000);
      throw new AppError(
        `Cuenta bloqueada temporalmente por múltiples intentos fallidos. Intente nuevamente en ${segundosRestantes} segundos.`,
        423,
        null,
        {
          bloqueadoHasta: usuario.bloqueado_hasta,
          segundosRestantes,
        }
      );
    }

    runQuery('UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = ?', [
      usuario.id,
    ]);
    usuario.intentos_fallidos = 0;
    usuario.bloqueado_hasta = null;
  }

  const passwordValida = await verificarContrasena(password, usuario.password_hash);
  if (!passwordValida) {
    const nuevoConteo = (usuario.intentos_fallidos || 0) + 1;

    if (nuevoConteo >= MAX_INTENTOS_FALLIDOS) {
      const fechaBloqueo = new Date(Date.now() + config.lockoutMinutes * 60 * 1000);
      const bloqueadoHasta = fechaBloqueo.toISOString();
      const segundosRestantes = Math.ceil((fechaBloqueo.getTime() - Date.now()) / 1000);

      runQuery('UPDATE usuarios SET intentos_fallidos = ?, bloqueado_hasta = ? WHERE id = ?', [
        nuevoConteo,
        bloqueadoHasta,
        usuario.id,
      ]);

      registrarLogAcceso({
        usuarioId: usuario.id,
        usuarioNombre: usuario.nombre,
        usuarioEmail: usuario.email,
        ip,
        evento: 'bloqueo',
        browser,
        userAgent,
      });

      throw new AppError(
        `Cuenta bloqueada por ${config.lockoutMinutes} minutos tras ${MAX_INTENTOS_FALLIDOS} intentos fallidos.`,
        423,
        null,
        {
          bloqueadoHasta,
          segundosRestantes,
        }
      );
    }

    const intentosRestantes = MAX_INTENTOS_FALLIDOS - nuevoConteo;
    runQuery('UPDATE usuarios SET intentos_fallidos = ? WHERE id = ?', [nuevoConteo, usuario.id]);

    registrarLogAcceso({
      usuarioId: usuario.id,
      usuarioNombre: usuario.nombre,
      usuarioEmail: usuario.email,
      ip,
      evento: 'intento_fallido',
      browser,
      userAgent,
    });

    throw new AppError(
      `Credenciales inválidas. Intento ${nuevoConteo} de ${MAX_INTENTOS_FALLIDOS}.`,
      401,
      null,
      { intentosRestantes }
    );
  }

  runQuery('UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = ?', [
    usuario.id,
  ]);

  registrarLogAcceso({
    usuarioId: usuario.id,
    usuarioNombre: usuario.nombre,
    usuarioEmail: usuario.email,
    ip,
    evento: 'ingreso',
    browser,
    userAgent,
  });

  const token = jwt.sign(
    {
      id: usuario.id,
      email: usuario.email,
      rol: usuario.rol,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );

  return {
    token,
    usuario: {
      id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol,
      taller_nombre: usuario.taller_nombre,
      dias_disponibilidad_extra: usuario.dias_disponibilidad_extra,
      fortaleza_password: usuario.fortaleza_password,
    },
  };
}

/**
 * Registra el cierre de sesión del usuario autenticado en los logs de acceso.
 * @param {object} params Datos de la sesión actual.
 * @returns {{ mensaje: string }} Confirmación de cierre de sesión.
 */
function cerrarSesion({ usuario, ip, browser, userAgent }) {
  registrarLogAcceso({
    usuarioId: usuario.id,
    usuarioNombre: usuario.nombre,
    usuarioEmail: usuario.email,
    ip,
    evento: 'salida',
    browser,
    userAgent,
  });

  return { mensaje: 'Sesión cerrada y registrada en el log.' };
}

/**
 * Obtiene el perfil del usuario autenticado sin incluir el hash de contraseña.
 * @param {number} usuarioId ID del usuario.
 * @returns {object} Datos del perfil.
 */
function obtenerPerfil(usuarioId) {
  const usuario = queryOne(
    `SELECT id, nombre, email, fortaleza_password, rol, taller_nombre, dias_disponibilidad_extra, creado_en
     FROM usuarios
     WHERE id = ? AND eliminado = 0`,
    [usuarioId]
  );

  if (!usuario) {
    throw new AppError('Usuario no encontrado', 404);
  }

  return usuario;
}

/**
 * Genera un código de recuperación de 8 caracteres, guarda su SHA-256 en BD
 * y lo envía por SMTP si está configurado, o lo retorna en modo demostración.
 * @param {string} email Correo electrónico del usuario.
 * @returns {Promise<{ mensaje: string, modoDemo?: boolean, codigoRecuperacion?: string }>} Resultado.
 */
async function solicitarRecuperacionContrasena(email) {
  if (!validarEmail(email)) {
    throw new AppError('Debe ingresar un correo electrónico válido', 400);
  }

  const emailNorm = email.trim().toLowerCase();
  const usuario = queryOne(
    'SELECT id, nombre, email FROM usuarios WHERE LOWER(email) = ? AND eliminado = 0',
    [emailNorm]
  );

  if (!usuario) {
    return {
      mensaje: 'Si el correo está registrado, se han generado las instrucciones de recuperación.',
    };
  }

  const codigo = crypto.randomBytes(4).toString('hex').toUpperCase();
  const tokenHash = crypto.createHash('sha256').update(codigo).digest('hex');
  const expiraEn = new Date(Date.now() + EXPIRACION_RECUPERACION_MS).toISOString();

  runQuery('UPDATE tokens_recuperacion SET usado = 1 WHERE usuario_id = ? AND usado = 0', [
    usuario.id,
  ]);

  runQuery(
    'INSERT INTO tokens_recuperacion (usuario_id, token_hash, expira_en, usado) VALUES (?, ?, ?, 0)',
    [usuario.id, tokenHash, expiraEn]
  );

  if (config.smtp && config.smtp.host) {
    const transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth:
        config.smtp.user && config.smtp.pass
          ? { user: config.smtp.user, pass: config.smtp.pass }
          : undefined,
    });

    await transporter.sendMail({
      from: config.smtp.from,
      to: usuario.email,
      subject: 'Recuperación de contraseña - Artesanías Online',
      text: `Hola ${usuario.nombre},\n\nTu código de recuperación es: ${codigo}\nEste código expira en 15 minutos.`,
    });

    return {
      mensaje: 'Se ha enviado un código de recuperación a tu correo electrónico.',
      modoDemo: false,
    };
  }

  return {
    mensaje: 'Código de recuperación generado en modo demostración.',
    modoDemo: true,
    codigoRecuperacion: codigo,
  };
}

/**
 * Restablece la contraseña validando el código de recuperación y la fortaleza de la nueva contraseña.
 * @param {object} params Datos de restablecimiento.
 * @param {string} params.email Correo del usuario.
 * @param {string} params.token Código de recuperación recibido.
 * @param {string} params.nuevaPassword Nueva contraseña en texto plano.
 * @returns {Promise<{ mensaje: string }>} Confirmación del restablecimiento.
 */
async function restablecerContrasena({ email, token, nuevaPassword }) {
  if (!validarEmail(email) || typeof token !== 'string' || !token.trim()) {
    throw new AppError('Correo electrónico y código de recuperación son obligatorios', 400);
  }

  const fortaleza = evaluarFortalezaContrasena(nuevaPassword);
  if (fortaleza.nivel === 'debil') {
    throw new AppError(
      'La nueva contraseña es muy débil. Debe alcanzar al menos nivel intermedio.',
      400,
      [{ campo: 'nuevaPassword', mensaje: 'La contraseña debe tener nivel intermedio o fuerte.' }]
    );
  }

  const emailNorm = email.trim().toLowerCase();
  const usuario = queryOne(
    'SELECT id FROM usuarios WHERE LOWER(email) = ? AND eliminado = 0',
    [emailNorm]
  );

  if (!usuario) {
    throw new AppError('Código de recuperación inválido o expirado', 400);
  }

  const codigoNorm = token.trim().toUpperCase();
  const tokenHash = crypto.createHash('sha256').update(codigoNorm).digest('hex');

  const registroToken = queryOne(
    `SELECT id, expira_en, usado
     FROM tokens_recuperacion
     WHERE usuario_id = ? AND token_hash = ? AND usado = 0
     ORDER BY id DESC
     LIMIT 1`,
    [usuario.id, tokenHash]
  );

  if (!registroToken || new Date(registroToken.expira_en) <= new Date()) {
    throw new AppError('Código de recuperación inválido o expirado', 400);
  }

  const nuevoHash = await encriptarContrasena(nuevaPassword);

  runQuery(
    `UPDATE usuarios
     SET password_hash = ?, fortaleza_password = ?, intentos_fallidos = 0, bloqueado_hasta = NULL
     WHERE id = ?`,
    [nuevoHash, fortaleza.nivel, usuario.id]
  );

  runQuery('UPDATE tokens_recuperacion SET usado = 1 WHERE id = ?', [registroToken.id]);

  return {
    mensaje: 'Contraseña restablecida correctamente. Ya puedes iniciar sesión.',
  };
}

module.exports = {
  registrarUsuario,
  iniciarSesion,
  cerrarSesion,
  obtenerPerfil,
  solicitarRecuperacionContrasena,
  restablecerContrasena,
};
