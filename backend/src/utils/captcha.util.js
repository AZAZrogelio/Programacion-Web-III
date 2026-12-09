const crypto = require('crypto');
const { queryOne, runQuery } = require('../db/connection');

const CARACTERES_CAPTCHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const EXPIRACION_MS = 5 * 60 * 1000;

/**
 * Genera una cadena aleatoria para CAPTCHA evitando caracteres ambiguos (0, O, 1, I).
 * @param {number} [longitud=5] Longitud del texto a generar.
 * @returns {string} Código CAPTCHA en mayúsculas.
 */
function generarTextoCaptcha(longitud = 5) {
  const largo = Number.isInteger(longitud) && longitud > 0 ? longitud : 5;
  let texto = '';
  for (let i = 0; i < largo; i += 1) {
    const idx = crypto.randomInt(0, CARACTERES_CAPTCHA.length);
    texto += CARACTERES_CAPTCHA[idx];
  }
  return texto;
}

/**
 * Genera una imagen SVG legible con ruido suave, rotación leve por carácter y alto contraste.
 * @param {string} texto Texto del CAPTCHA a renderizar.
 * @returns {string} Cadena XML/SVG completa.
 */
function generarCaptchaSvg(texto) {
  const width = 190;
  const height = 64;
  const chars = String(texto || '').split('');
  const palette = ['#4A1E0E', '#7C2D12', '#1E3A5F', '#3B0764', '#14532D'];

  const lines = [];
  for (let i = 0; i < 6; i += 1) {
    const x1 = crypto.randomInt(0, 40);
    const y1 = crypto.randomInt(6, height - 6);
    const x2 = crypto.randomInt(width - 40, width);
    const y2 = crypto.randomInt(6, height - 6);
    const stroke = i % 2 === 0 ? '#D6C7B2' : '#C2A88B';
    lines.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="1.4" opacity="0.7" />`
    );
  }

  const dots = [];
  for (let i = 0; i < 18; i += 1) {
    const cx = crypto.randomInt(6, width - 6);
    const cy = crypto.randomInt(6, height - 6);
    const r = (crypto.randomInt(10, 22) / 10).toFixed(1);
    dots.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="#B08968" opacity="0.45" />`);
  }

  const spacing = Math.floor((width - 36) / Math.max(chars.length, 1));
  const letters = chars.map((ch, index) => {
    const x = 24 + index * spacing + crypto.randomInt(-2, 3);
    const y = 42 + crypto.randomInt(-4, 5);
    const angle = crypto.randomInt(-16, 17);
    const color = palette[crypto.randomInt(0, palette.length)];
    return `<text x="${x}" y="${y}" fill="${color}" font-family="monospace, sans-serif" font-size="30" font-weight="700" transform="rotate(${angle} ${x} ${y})">${ch}</text>`;
  });

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Código de verificación CAPTCHA">`,
    `<rect width="100%" height="100%" rx="8" fill="#FAF5EE" stroke="#D4B896" stroke-width="1.5" />`,
    ...lines,
    ...dots,
    ...letters,
    '</svg>',
  ].join('');
}

/**
 * Crea un nuevo CAPTCHA, lo persiste en SQLite con expiración de 5 minutos y retorna su SVG.
 * @returns {{ captchaId: string, svg: string }} Identificador y gráfico SVG del CAPTCHA.
 */
function crearCaptcha() {
  const captchaId = crypto.randomUUID();
  const texto = generarTextoCaptcha(5);
  const expiraEn = new Date(Date.now() + EXPIRACION_MS).toISOString();

  runQuery(
    'INSERT INTO captchas (id, texto, expira_en, usado) VALUES (?, ?, ?, 0)',
    [captchaId, texto, expiraEn]
  );

  const svg = generarCaptchaSvg(texto);
  return { captchaId, svg };
}

/**
 * Valida un CAPTCHA y lo marca como usado en cualquier intento para impedir reutilización.
 * @param {string} captchaId Identificador único del CAPTCHA.
 * @param {string} captchaTexto Texto ingresado por el usuario.
 * @returns {boolean} true si el CAPTCHA es válido, no ha sido usado y no expiró.
 */
function validarCaptcha(captchaId, captchaTexto) {
  if (typeof captchaId !== 'string' || !captchaId.trim()) {
    return false;
  }
  if (captchaTexto === undefined || captchaTexto === null) {
    return false;
  }

  const row = queryOne(
    'SELECT id, texto, expira_en, usado FROM captchas WHERE id = ?',
    [captchaId.trim()]
  );

  if (!row) {
    return false;
  }

  runQuery('UPDATE captchas SET usado = 1 WHERE id = ?', [row.id]);

  if (row.usado !== 0) {
    return false;
  }

  if (new Date(row.expira_en) <= new Date()) {
    return false;
  }

  const textoIngresado = String(captchaTexto).trim().toUpperCase();
  return textoIngresado.length > 0 && row.texto.toUpperCase() === textoIngresado;
}

module.exports = {
  generarTextoCaptcha,
  generarCaptchaSvg,
  crearCaptcha,
  validarCaptcha,
};
