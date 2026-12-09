const { queryAll, runQuery } = require('../db/connection');
const { AppError } = require('../middleware/error.middleware');

const EVENTOS_VALIDOS = ['ingreso', 'salida', 'intento_fallido', 'bloqueo'];

/**
 * Registra un evento de acceso o seguridad en la tabla `logs_acceso`.
 * @param {object} datos Datos del evento de acceso.
 * @param {number|null} [datos.usuarioId=null] ID del usuario si existe.
 * @param {string} [datos.usuarioNombre] Nombre del usuario.
 * @param {string} [datos.usuarioEmail] Correo electrónico intentado o autenticado.
 * @param {string} [datos.ip] Dirección IP del cliente.
 * @param {'ingreso'|'salida'|'intento_fallido'|'bloqueo'} datos.evento Tipo de evento.
 * @param {string} [datos.browser] Navegador o cliente detectado.
 * @param {string} [datos.userAgent] Cabecera User-Agent original.
 * @returns {{ id: number }} Identificador del log registrado.
 */
function registrarLogAcceso({
  usuarioId = null,
  usuarioNombre = 'Desconocido',
  usuarioEmail = 'desconocido@artesanias.bo',
  ip = '127.0.0.1',
  evento,
  browser = 'Otro',
  userAgent = '',
}) {
  if (!EVENTOS_VALIDOS.includes(evento)) {
    throw new AppError('Tipo de evento de log inválido', 400);
  }

  const res = runQuery(
    `INSERT INTO logs_acceso (
      usuario_id, usuario_nombre, usuario_email, ip, evento, browser, user_agent
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      usuarioId || null,
      usuarioNombre || 'Desconocido',
      usuarioEmail || 'desconocido@artesanias.bo',
      ip || '127.0.0.1',
      evento,
      browser || 'Otro',
      userAgent || '',
    ]
  );

  return { id: Number(res.lastInsertRowid) };
}

/**
 * Lista los logs de acceso aplicando filtros opcionales y restricción por rol.
 * Si el usuario no es admin, únicamente retorna sus propios registros.
 * @param {object} params Parámetros de consulta.
 * @param {object} params.usuario Usuario autenticado (`req.usuario`).
 * @param {string} [params.evento] Filtro por tipo de evento.
 * @param {string} [params.usuario_email] Filtro parcial por correo (solo admin).
 * @param {string} [params.desde] Fecha/hora mínima (YYYY-MM-DD o ISO).
 * @param {string} [params.hasta] Fecha/hora máxima (YYYY-MM-DD o ISO).
 * @returns {Array<object>} Lista de logs ordenados de más reciente a más antiguo.
 */
function listarLogsAcceso({ usuario, evento, usuario_email, desde, hasta }) {
  const condiciones = [];
  const valores = [];

  if (usuario.rol !== 'admin') {
    condiciones.push('usuario_id = ?');
    valores.push(usuario.id);
  } else if (usuario_email && String(usuario_email).trim()) {
    condiciones.push('LOWER(usuario_email) LIKE LOWER(?)');
    valores.push(`%${String(usuario_email).trim()}%`);
  }

  if (evento && String(evento).trim()) {
    const eventoLimpio = String(evento).trim();
    if (!EVENTOS_VALIDOS.includes(eventoLimpio)) {
      throw new AppError('Filtro de evento inválido', 400);
    }
    condiciones.push('evento = ?');
    valores.push(eventoLimpio);
  }

  if (desde && String(desde).trim()) {
    const desdeLimpio = String(desde).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(desdeLimpio)) {
      condiciones.push('date(fecha_hora) >= date(?)');
    } else {
      condiciones.push('datetime(fecha_hora) >= datetime(?)');
    }
    valores.push(desdeLimpio);
  }

  if (hasta && String(hasta).trim()) {
    const hastaLimpio = String(hasta).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(hastaLimpio)) {
      condiciones.push('date(fecha_hora) <= date(?)');
    } else {
      condiciones.push('datetime(fecha_hora) <= datetime(?)');
    }
    valores.push(hastaLimpio);
  }

  const whereClause = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

  return queryAll(
    `SELECT id, usuario_id, usuario_nombre, usuario_email, ip, evento, browser, user_agent, fecha_hora
     FROM logs_acceso
     ${whereClause}
     ORDER BY fecha_hora DESC, id DESC`,
    valores
  );
}

module.exports = {
  registrarLogAcceso,
  listarLogsAcceso,
};
