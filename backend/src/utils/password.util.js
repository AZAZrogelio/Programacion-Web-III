const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 10;

/**
 * Evalúa la fortaleza de una contraseña según longitud, mayúsculas, minúsculas,
 * números y caracteres especiales.
 * @param {string} password Contraseña a evaluar.
 * @returns {{
 *   nivel: 'debil'|'intermedio'|'fuerte',
 *   puntaje: number,
 *   requisitos: {
 *     longitudMinima: boolean,
 *     mayuscula: boolean,
 *     minuscula: boolean,
 *     numero: boolean,
 *     especial: boolean
 *   }
 * }} Resultado de la evaluación.
 */
function evaluarFortalezaContrasena(password) {
  const valor = typeof password === 'string' ? password : '';

  const longitudMinima = valor.length >= 8;
  const longitudOptima = valor.length >= 12;
  const mayuscula = /[A-Z]/.test(valor);
  const minuscula = /[a-z]/.test(valor);
  const numero = /[0-9]/.test(valor);
  const especial = /[^A-Za-z0-9]/.test(valor);

  const requisitos = {
    longitudMinima,
    mayuscula,
    minuscula,
    numero,
    especial,
  };

  const criteriosBasicos = [
    longitudMinima,
    mayuscula,
    minuscula,
    numero,
    especial,
  ].filter(Boolean).length;

  const puntaje = criteriosBasicos + (longitudOptima ? 1 : 0);

  let nivel = 'intermedio';
  if (!longitudMinima || criteriosBasicos <= 2) {
    nivel = 'debil';
  } else if (valor.length >= 10 && criteriosBasicos === 5) {
    nivel = 'fuerte';
  }

  return {
    nivel,
    puntaje,
    requisitos,
  };
}

/**
 * Encripta una contraseña en texto plano utilizando bcryptjs.
 * @param {string} password Contraseña en texto plano.
 * @returns {Promise<string>} Hash bcrypt generado.
 */
async function encriptarContrasena(password) {
  return bcrypt.hash(String(password), SALT_ROUNDS);
}

/**
 * Verifica si una contraseña coincide con un hash bcrypt almacenado.
 * @param {string} password Contraseña en texto plano.
 * @param {string} hash Hash bcrypt almacenado en base de datos.
 * @returns {Promise<boolean>} true si coincide, false en caso contrario.
 */
async function verificarContrasena(password, hash) {
  if (typeof password !== 'string' || typeof hash !== 'string' || !hash) {
    return false;
  }
  return bcrypt.compare(password, hash);
}

module.exports = {
  evaluarFortalezaContrasena,
  encriptarContrasena,
  verificarContrasena,
};
