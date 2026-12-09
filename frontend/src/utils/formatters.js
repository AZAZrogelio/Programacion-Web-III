/**
 * Formatea un monto numérico a moneda boliviana (Bs.).
 * @param {number|string} monto Monto a formatear.
 * @returns {string} Monto formateado, ej. "Bs. 480.00".
 */
export function formatearMoneda(monto) {
  const numero = Number(monto);
  const seguro = Number.isFinite(numero) ? numero : 0;
  return `Bs. ${seguro.toFixed(2)}`;
}

/**
 * Formatea una cadena de fecha ISO o SQLite a formato legible en español (Bolivia).
 * @param {string} iso Cadena de fecha u hora.
 * @returns {string} Fecha formateada o "—".
 */
export function formatearFecha(iso) {
  if (!iso) return '—';
  const raw = String(iso).trim();
  const normalized =
    raw.includes(' ') && !raw.includes('T') ? `${raw.replace(' ', 'T')}Z` : raw;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) {
    return raw;
  }

  const hasTime = raw.includes(':');
  return date.toLocaleString('es-BO', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    ...(hasTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

/**
 * Devuelve la clase de badge CSS correspondiente a un estado de fabricación, envío, acceso o fortaleza.
 * @param {string} estado Nombre del estado.
 * @returns {string} Clase CSS del badge.
 */
export function obtenerColorEstado(estado) {
  const val = String(estado || '').toLowerCase();

  if (
    val.includes('entregado') ||
    val.includes('terminado') ||
    val.includes('pagado') ||
    val === 'ingreso' ||
    val === 'fuerte' ||
    val === 'activo'
  ) {
    return 'badge-success';
  }

  if (
    val.includes('tallado') ||
    val.includes('preparación') ||
    val.includes('preparacion') ||
    val.includes('tejido') ||
    val.includes('horneado') ||
    val.includes('acabado') ||
    val.includes('pendiente') ||
    val.includes('bajo_demanda') ||
    val === 'intermedio'
  ) {
    return 'badge-warning';
  }

  if (
    val.includes('tránsito') ||
    val.includes('transito') ||
    val.includes('confirmado') ||
    val.includes('taller') ||
    val === 'salida'
  ) {
    return 'badge-info';
  }

  if (
    val.includes('fallido') ||
    val.includes('bloqueo') ||
    val.includes('cancelado') ||
    val.includes('eliminado') ||
    val === 'debil'
  ) {
    return 'badge-danger';
  }

  return 'badge-neutral';
}
