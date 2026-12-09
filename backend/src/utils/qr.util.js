const QRCode = require('qrcode');

/**
 * Genera un código QR en formato SVG para pagos de pedidos en la plataforma.
 * @param {string} referencia Código o referencia única de pago.
 * @param {number} monto Monto total a pagar en bolivianos (BOB).
 * @param {string} [concepto='Pago Artesanías Online'] Concepto descriptivo del pago.
 * @returns {Promise<string>} Cadena SVG del código QR generado.
 */
async function generarCodigoQRPago(referencia, monto, concepto = 'Pago Artesanías Online') {
  const payload = [
    'ARTESANIAS-ONLINE-BO',
    `REF:${String(referencia || '').trim()}`,
    `MONTO:BOB ${Number(monto || 0).toFixed(2)}`,
    `CONCEPTO:${String(concepto || 'Pago Artesanías Online').trim()}`,
  ].join('|');

  const svg = await QRCode.toString(payload, {
    type: 'svg',
    margin: 2,
    width: 220,
  });

  return svg;
}

module.exports = {
  generarCodigoQRPago,
};
