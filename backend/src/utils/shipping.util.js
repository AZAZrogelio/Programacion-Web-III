/**
 * Utilidades para cálculo de costos de envío nacional/internacional
 * y tiempos estimados de elaboración bajo demanda.
 */

const TARIFAS_NACIONALES = [
  { patrones: ['la paz', 'el alto'], base: 25, etiqueta: 'La Paz / El Alto' },
  { patrones: ['cochabamba', 'oruro', 'santa cruz'], base: 35, etiqueta: 'Eje Central (CBBA / OR / SCZ)' },
  { patrones: ['sucre', 'chuquisaca', 'potosi', 'potosí', 'tarija'], base: 40, etiqueta: 'Sur Andino y Valles (CH / PT / TJ)' },
  { patrones: ['beni', 'pando'], base: 55, etiqueta: 'Amazonía (BN / PD)' },
];

const TARIFAS_INTERNACIONALES = [
  { patrones: ['sudamerica', 'sudamérica', 'mercosur', 'latinoamerica', 'latinoamérica'], base: 180, etiqueta: 'Sudamérica / Mercosur' },
  { patrones: ['norteamerica', 'norteamérica', 'eeuu', 'usa', 'canada', 'canadá', 'mexico', 'méxico'], base: 240, etiqueta: 'Norteamérica' },
  { patrones: ['europa', 'españa', 'espana', 'francia', 'alemania', 'italia', 'reino unido'], base: 280, etiqueta: 'Europa' },
  { patrones: ['resto', 'asia', 'oceania', 'oceanía', 'africa', 'áfrica', 'mundo'], base: 320, etiqueta: 'Resto del Mundo' },
];

/**
 * Normaliza texto para comparación insensible a mayúsculas y espacios.
 * @param {string} valor Texto de entrada.
 * @returns {string} Texto normalizado.
 */
function normalizarTexto(valor) {
  return String(valor || '')
    .trim()
    .toLowerCase();
}

/**
 * Redondea un monto monetario a 2 decimales.
 * @param {number} valor Valor numérico.
 * @returns {number} Valor redondeado.
 */
function redondear2(valor) {
  return Math.round((Number(valor) + Number.EPSILON) * 100) / 100;
}

/**
 * Calcula el costo de envío nacional (Bolivia) o internacional según destino, peso y subtotal.
 * @param {'nacional'|'internacional'} tipoEnvio Modalidad de envío.
 * @param {string} destino Departamento de Bolivia o región internacional.
 * @param {number} pesoKgTotal Peso total acumulado en kilogramos.
 * @param {number} subtotal Subtotal de productos en BOB.
 * @returns {{ costoEnvio: number, moneda: string, descripcionTarifa: string }} Detalle del costo de envío.
 */
function calcularCostoEnvio(tipoEnvio, destino, pesoKgTotal, subtotal) {
  const tipo = normalizarTexto(tipoEnvio) === 'internacional' ? 'internacional' : 'nacional';
  const destinoNorm = normalizarTexto(destino);
  const peso = Math.max(0, Number(pesoKgTotal) || 0);
  const montoSubtotal = Math.max(0, Number(subtotal) || 0);

  if (tipo === 'nacional') {
    if (montoSubtotal >= 1500) {
      return {
        costoEnvio: 0,
        moneda: 'BOB',
        descripcionTarifa: 'Envío nacional gratuito por compra mayor o igual a Bs. 1,500',
      };
    }

    const match = TARIFAS_NACIONALES.find((t) =>
      t.patrones.some((patron) => destinoNorm.includes(patron))
    );
    const base = match ? match.base : 40;
    const etiqueta = match ? match.etiqueta : (destino || 'Nacional');
    const pesoExcedente = Math.max(0, peso - 1);
    const recargoPeso = redondear2(pesoExcedente * 10);
    const costoEnvio = redondear2(base + recargoPeso);

    return {
      costoEnvio,
      moneda: 'BOB',
      descripcionTarifa: `Envío nacional (${etiqueta}): base Bs. ${base}${
        recargoPeso > 0 ? ` + recargo peso excedente Bs. ${recargoPeso}` : ''
      }`,
    };
  }

  const matchIntl = TARIFAS_INTERNACIONALES.find((t) =>
    t.patrones.some((patron) => destinoNorm.includes(patron))
  );
  const base = matchIntl ? matchIntl.base : 320;
  const etiqueta = matchIntl ? matchIntl.etiqueta : (destino || 'Internacional');
  const recargoPeso = redondear2(peso * 65);
  const costoEnvio = redondear2(base + recargoPeso);

  return {
    costoEnvio,
    moneda: 'BOB',
    descripcionTarifa: `Envío internacional (${etiqueta}): base Bs. ${base} + Bs. 65/kg (${peso.toFixed(2)} kg)`,
  };
}

/**
 * Calcula los días de elaboración bajo demanda, tipo de pedido y fecha estimada de entrega.
 * @param {Array<{ cantidad: number, stock: number, dias_elaboracion: number, dias_disponibilidad_extra?: number }>} itemsConDatos Piezas del pedido con sus datos de catálogo.
 * @param {number} [diasExtraTaller=0] Días extra configurados por el taller del artesano.
 * @param {'nacional'|'internacional'} [tipoEnvio='nacional'] Modalidad de envío para calcular tránsito.
 * @returns {{ diasElaboracion: number, semanasEstimadas: number, esBajoDemanda: boolean, tipoPedido: 'stock'|'bajo_demanda'|'mixto', fechaEstimadaEntrega: string }} Resultado de tiempos estimados.
 */
function calcularTiempoElaboracion(itemsConDatos = [], diasExtraTaller = 0, tipoEnvio = 'nacional') {
  let maxDias = 0;
  let tieneBajoDemanda = false;
  let tieneEnStock = false;

  for (const item of itemsConDatos) {
    const cantidad = Number(item.cantidad) || 0;
    const stock = Number(item.stock) || 0;
    const diasBase = Math.max(0, Number(item.dias_elaboracion) || 0);
    const extraItem =
      item.dias_disponibilidad_extra !== undefined && item.dias_disponibilidad_extra !== null
        ? Math.max(0, Number(item.dias_disponibilidad_extra) || 0)
        : Math.max(0, Number(diasExtraTaller) || 0);

    const esItemBajoDemanda = stock === 0 || cantidad > stock;
    if (esItemBajoDemanda) {
      tieneBajoDemanda = true;
      const tiempoItem = diasBase + extraItem;
      if (tiempoItem > maxDias) {
        maxDias = tiempoItem;
      }
    } else if (cantidad > 0) {
      tieneEnStock = true;
    }
  }

  let tipoPedido = 'stock';
  if (tieneBajoDemanda && tieneEnStock) {
    tipoPedido = 'mixto';
  } else if (tieneBajoDemanda) {
    tipoPedido = 'bajo_demanda';
  }

  const diasElaboracion = tieneBajoDemanda ? maxDias : 0;
  const diasTransito = normalizarTexto(tipoEnvio) === 'internacional' ? 10 : 2;
  const fechaEntrega = new Date();
  fechaEntrega.setUTCDate(fechaEntrega.getUTCDate() + diasElaboracion + diasTransito);
  const fechaEstimadaEntrega = fechaEntrega.toISOString().slice(0, 10);

  return {
    diasElaboracion,
    semanasEstimadas: Number((diasElaboracion / 7).toFixed(1)),
    esBajoDemanda: tieneBajoDemanda,
    tipoPedido,
    fechaEstimadaEntrega,
  };
}

module.exports = {
  calcularCostoEnvio,
  calcularTiempoElaboracion,
};
