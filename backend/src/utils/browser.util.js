/**
 * Identifica el navegador o cliente HTTP a partir de la cabecera User-Agent.
 * @param {string} [userAgent] Cadena User-Agent de la petición.
 * @returns {string} Nombre legible del navegador o cliente.
 */
function parsearNavegador(userAgent) {
  if (typeof userAgent !== 'string' || !userAgent.trim()) {
    return 'Otro';
  }

  const ua = userAgent.trim();

  const edgeMatch = ua.match(/Edg(?:e|A|iOS)?\/(\d+)/i);
  if (edgeMatch) {
    return `Edge ${edgeMatch[1]}`;
  }

  const operaMatch = ua.match(/(?:OPR|Opera)\/(\d+)/i);
  if (operaMatch) {
    return `Opera ${operaMatch[1]}`;
  }

  if (/(?:Mobile|Android)/i.test(ua) && /(?:Chrome|CriOS)\/\d+/i.test(ua)) {
    return 'Chrome Mobile';
  }

  const chromeMatch = ua.match(/(?:Chrome|CriOS)\/(\d+)/i);
  if (chromeMatch) {
    return `Chrome ${chromeMatch[1]}`;
  }

  const firefoxMatch = ua.match(/(?:Firefox|FxiOS)\/(\d+)/i);
  if (firefoxMatch) {
    return `Firefox ${firefoxMatch[1]}`;
  }

  if (/Safari\//i.test(ua) && !/Chrome|CriOS|Chromium/i.test(ua)) {
    const versionMatch = ua.match(/Version\/(\d+)/i);
    return versionMatch ? `Safari ${versionMatch[1]}` : 'Safari';
  }

  if (/PostmanRuntime/i.test(ua)) {
    return 'Postman';
  }
  if (/curl\//i.test(ua)) {
    return 'curl';
  }
  if (/node(?:-fetch|js)?|undici/i.test(ua)) {
    return 'Node.js';
  }

  return 'Otro';
}

/**
 * Obtiene y normaliza la dirección IP del cliente desde cabeceras proxy o socket.
 * @param {import('express').Request} req Objeto Request de Express.
 * @returns {string} Dirección IP normalizada.
 */
function obtenerIpCliente(req) {
  const forwarded = req?.headers?.['x-forwarded-for'];
  let ip = '';

  if (typeof forwarded === 'string' && forwarded.trim()) {
    ip = forwarded.split(',')[0].trim();
  } else if (Array.isArray(forwarded) && forwarded.length > 0) {
    ip = String(forwarded[0]).split(',')[0].trim();
  } else {
    ip = req?.ip || req?.socket?.remoteAddress || req?.connection?.remoteAddress || '127.0.0.1';
  }

  ip = String(ip).replace(/^::ffff:/i, '');
  if (ip === '::1') {
    return '127.0.0.1';
  }
  return ip || '127.0.0.1';
}

module.exports = {
  parsearNavegador,
  obtenerIpCliente,
};
