/**
 * Evalúa la fortaleza de una contraseña aplicando los mismos criterios exactos del backend.
 * @param {string} password Contraseña a evaluar.
 * @returns {{ nivel: 'debil'|'intermedio'|'fuerte', puntaje: number, requisitos: { longitudMin8: boolean, mayuscula: boolean, minuscula: boolean, numero: boolean, especial: boolean } }} Resultado detallado.
 */
export function evaluarFortalezaContrasena(password = '') {
  const value = String(password || '');
  const requisitos = {
    longitudMin8: value.length >= 8,
    mayuscula: /[A-Z]/.test(value),
    minuscula: /[a-z]/.test(value),
    numero: /[0-9]/.test(value),
    especial: /[^A-Za-z0-9]/.test(value),
  };

  const criteriosBasicos = Object.values(requisitos).filter(Boolean).length;
  const puntaje = criteriosBasicos + (value.length >= 12 ? 1 : 0);

  let nivel = 'intermedio';
  if (!requisitos.longitudMin8 || criteriosBasicos <= 2) {
    nivel = 'debil';
  } else if (value.length >= 10 && criteriosBasicos === 5) {
    nivel = 'fuerte';
  }

  return { nivel, puntaje, requisitos };
}

/**
 * Valida que un correo electrónico tenga formato correcto.
 * @param {string} email Correo electrónico.
 * @returns {boolean} True si es válido.
 */
export function validarEmail(email) {
  const value = String(email || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/**
 * Valida que un texto no esté vacío y cumpla una longitud mínima.
 * @param {string|number} valor Valor a comprobar.
 * @param {number} [min=1] Longitud mínima tras trim.
 * @returns {boolean} True si cumple.
 */
export function validarRequerido(valor, min = 1) {
  const minLen = typeof min === 'number' && Number.isFinite(min) ? min : 1;
  return String(valor ?? '').trim().length >= minLen;
}

/**
 * Valida que un valor numérico sea finito y estrictamente positivo (> 0).
 * @param {string|number} valor Valor numérico.
 * @returns {boolean} True si es un número positivo.
 */
export function validarNumeroPositivo(valor) {
  const num = Number(valor);
  return Number.isFinite(num) && num > 0;
}
