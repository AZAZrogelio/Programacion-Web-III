const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Valida que una cadena corresponda a un correo electrónico con formato válido.
 * @param {unknown} email Valor a verificar.
 * @returns {boolean} true si es un correo electrónico válido.
 */
function validarEmail(email) {
  if (typeof email !== 'string') {
    return false;
  }
  const limpio = email.trim();
  return limpio.length > 0 && limpio.length <= 150 && EMAIL_REGEX.test(limpio);
}

/**
 * Valida que un valor sea una cadena de texto no vacía dentro del rango de longitud.
 * @param {unknown} valor Valor a validar.
 * @param {number} [minLen=1] Longitud mínima tras recortar espacios.
 * @param {number} [maxLen=500] Longitud máxima tras recortar espacios.
 * @returns {boolean} true si cumple los límites.
 */
function validarTextoRequerido(valor, minLen = 1, maxLen = 500) {
  if (typeof valor !== 'string') {
    return false;
  }
  const limpio = valor.trim();
  return limpio.length >= minLen && limpio.length <= maxLen;
}

/**
 * Valida que un valor sea numérico finito y estrictamente mayor a cero.
 * @param {unknown} valor Valor a validar.
 * @returns {boolean} true si es un número positivo (> 0).
 */
function validarNumeroPositivo(valor) {
  if (valor === null || valor === undefined || valor === '' || typeof valor === 'boolean') {
    return false;
  }
  const num = Number(valor);
  return Number.isFinite(num) && num > 0;
}

/**
 * Valida que un valor sea un número entero mayor o igual a cero.
 * @param {unknown} valor Valor a validar.
 * @returns {boolean} true si es un entero no negativo (>= 0).
 */
function validarEnteroNoNegativo(valor) {
  if (valor === null || valor === undefined || valor === '' || typeof valor === 'boolean') {
    return false;
  }
  const num = Number(valor);
  return Number.isInteger(num) && num >= 0;
}

/**
 * Valida un número de tarjeta de crédito/débito mediante longitud (13-19 dígitos) y algoritmo de Luhn.
 * @param {unknown} numero Número de tarjeta con o sin espacios/guiones.
 * @returns {boolean} true si supera la verificación de Luhn.
 */
function validarTarjetaLuhn(numero) {
  if (typeof numero !== 'string' && typeof numero !== 'number') {
    return false;
  }
  const limpio = String(numero).replace(/[\s-]/g, '');
  if (!/^\d{13,19}$/.test(limpio)) {
    return false;
  }

  let suma = 0;
  let duplicar = false;

  for (let i = limpio.length - 1; i >= 0; i -= 1) {
    let digito = Number(limpio[i]);
    if (duplicar) {
      digito *= 2;
      if (digito > 9) {
        digito -= 9;
      }
    }
    suma += digito;
    duplicar = !duplicar;
  }

  return suma % 10 === 0;
}

/**
 * Valida los datos del cuerpo de registro público de usuario.
 * @param {object} body Cuerpo de la solicitud.
 * @returns {{ valido: boolean, errores: Array<{ campo: string, mensaje: string }> }} Resultado.
 */
function validarDatosRegistro(body = {}) {
  const errores = [];

  if (!validarTextoRequerido(body.nombre, 2, 100)) {
    errores.push({
      campo: 'nombre',
      mensaje: 'El nombre es obligatorio y debe tener entre 2 y 100 caracteres.',
    });
  }

  if (!validarEmail(body.email)) {
    errores.push({
      campo: 'email',
      mensaje: 'Debe proporcionar un correo electrónico válido.',
    });
  }

  if (typeof body.password !== 'string' || body.password.length === 0) {
    errores.push({
      campo: 'password',
      mensaje: 'La contraseña es obligatoria.',
    });
  }

  if (body.rol !== undefined && body.rol !== 'cliente') {
    errores.push({
      campo: 'rol',
      mensaje:
        'Solo se permite el registro público de cuentas de cliente. Las cuentas de artesano y administrador están preconfiguradas en el sistema.',
    });
  }

  if (body.taller_nombre !== undefined && body.taller_nombre !== null && body.taller_nombre !== '') {
    if (!validarTextoRequerido(body.taller_nombre, 2, 150)) {
      errores.push({
        campo: 'taller_nombre',
        mensaje: 'El nombre del taller debe tener entre 2 y 150 caracteres.',
      });
    }
  }

  if (body.dias_disponibilidad_extra !== undefined && body.dias_disponibilidad_extra !== null) {
    if (!validarEnteroNoNegativo(body.dias_disponibilidad_extra)) {
      errores.push({
        campo: 'dias_disponibilidad_extra',
        mensaje: 'Los días de disponibilidad extra deben ser un entero mayor o igual a 0.',
      });
    }
  }

  return {
    valido: errores.length === 0,
    errores,
  };
}

/**
 * Valida los campos obligatorios de creación/actualización de una artesanía.
 * @param {object} body Datos de la artesanía.
 * @returns {{ valido: boolean, errores: Array<{ campo: string, mensaje: string }> }} Resultado.
 */
function validarDatosArtesania(body = {}) {
  const errores = [];

  if (!validarTextoRequerido(body.nombre, 3, 150)) {
    errores.push({ campo: 'nombre', mensaje: 'El nombre debe tener entre 3 y 150 caracteres.' });
  }
  if (!validarTextoRequerido(body.descripcion, 10, 2000)) {
    errores.push({ campo: 'descripcion', mensaje: 'La descripción debe tener entre 10 y 2000 caracteres.' });
  }
  if (!validarTextoRequerido(body.materiales, 3, 500)) {
    errores.push({ campo: 'materiales', mensaje: 'Los materiales deben tener entre 3 y 500 caracteres.' });
  }
  if (!validarTextoRequerido(body.dimensiones, 2, 150)) {
    errores.push({ campo: 'dimensiones', mensaje: 'Las dimensiones son obligatorias (2 a 150 caracteres).' });
  }
  if (!validarTextoRequerido(body.significado_cultural, 5, 1500)) {
    errores.push({
      campo: 'significado_cultural',
      mensaje: 'El significado cultural debe tener entre 5 y 1500 caracteres.',
    });
  }
  if (!validarTextoRequerido(body.region, 2, 150)) {
    errores.push({ campo: 'region', mensaje: 'La región es obligatoria (2 a 150 caracteres).' });
  }
  if (!validarNumeroPositivo(body.precio)) {
    errores.push({ campo: 'precio', mensaje: 'El precio debe ser un número mayor a 0.' });
  }
  if (!validarNumeroPositivo(body.peso_kg)) {
    errores.push({ campo: 'peso_kg', mensaje: 'El peso en kg debe ser mayor a 0.' });
  }
  if (!validarEnteroNoNegativo(body.stock)) {
    errores.push({ campo: 'stock', mensaje: 'El stock debe ser un entero mayor o igual a 0.' });
  }
  if (!validarEnteroNoNegativo(body.dias_elaboracion)) {
    errores.push({
      campo: 'dias_elaboracion',
      mensaje: 'Los días de elaboración deben ser un entero mayor o igual a 0.',
    });
  }
  const catId = Number(body.categoria_id);
  if (!Number.isInteger(catId) || catId <= 0) {
    errores.push({ campo: 'categoria_id', mensaje: 'Debe seleccionar una categoría válida.' });
  }

  return {
    valido: errores.length === 0,
    errores,
  };
}

/**
 * Valida los datos completos para la creación de un pedido y su método de pago.
 * @param {object} body Datos del pedido.
 * @returns {{ valido: boolean, errores: Array<{ campo: string, mensaje: string }> }} Resultado.
 */
function validarDatosPedido(body = {}) {
  const errores = [];

  if (!Array.isArray(body.items) || body.items.length === 0) {
    errores.push({ campo: 'items', mensaje: 'El pedido debe contener al menos una artesanía.' });
  } else {
    body.items.forEach((item, index) => {
      const artId = Number(item?.artesania_id);
      const cant = Number(item?.cantidad);
      if (!Number.isInteger(artId) || artId <= 0) {
        errores.push({
          campo: `items[${index}].artesania_id`,
          mensaje: 'Cada ítem debe tener un artesania_id entero positivo.',
        });
      }
      if (!Number.isInteger(cant) || cant <= 0) {
        errores.push({
          campo: `items[${index}].cantidad`,
          mensaje: 'Cada ítem debe tener una cantidad entera mayor a 0.',
        });
      }
    });
  }

  if (!['nacional', 'internacional'].includes(body.tipo_envio)) {
    errores.push({
      campo: 'tipo_envio',
      mensaje: 'El tipo de envío debe ser nacional o internacional.',
    });
  }

  if (!validarTextoRequerido(body.destino, 2, 150)) {
    errores.push({ campo: 'destino', mensaje: 'El destino es obligatorio.' });
  }

  if (!validarTextoRequerido(body.direccion_envio, 5, 300)) {
    errores.push({ campo: 'direccion_envio', mensaje: 'La dirección de envío es obligatoria.' });
  }

  if (!['tarjeta', 'transferencia', 'qr'].includes(body.metodo_pago)) {
    errores.push({
      campo: 'metodo_pago',
      mensaje: 'El método de pago debe ser tarjeta, transferencia o qr.',
    });
  } else {
    const datosPago = body.datos_pago;
    if (!datosPago || typeof datosPago !== 'object') {
      errores.push({ campo: 'datos_pago', mensaje: 'Debe enviar los datos correspondientes al método de pago.' });
    } else if (body.metodo_pago === 'tarjeta') {
      const numero = datosPago.numero ?? datosPago.numero_tarjeta;
      if (!validarTarjetaLuhn(numero)) {
        errores.push({ campo: 'datos_pago.numero', mensaje: 'El número de tarjeta no es válido (Luhn).' });
      }
      if (!validarTextoRequerido(datosPago.titular, 2, 100)) {
        errores.push({ campo: 'datos_pago.titular', mensaje: 'El nombre del titular de la tarjeta es obligatorio.' });
      }
      if (typeof datosPago.expiracion !== 'string' || !/^(0[1-9]|1[0-2])\/\d{2,4}$/.test(datosPago.expiracion.trim())) {
        errores.push({ campo: 'datos_pago.expiracion', mensaje: 'La fecha de expiración debe tener formato MM/AA.' });
      }
      if (typeof datosPago.cvv !== 'string' && typeof datosPago.cvv !== 'number') {
        errores.push({ campo: 'datos_pago.cvv', mensaje: 'El código CVV es obligatorio.' });
      } else if (!/^\d{3,4}$/.test(String(datosPago.cvv).trim())) {
        errores.push({ campo: 'datos_pago.cvv', mensaje: 'El CVV debe tener 3 o 4 dígitos.' });
      }
    } else if (body.metodo_pago === 'transferencia') {
      const ref = datosPago.comprobante || datosPago.numero_comprobante || datosPago.referencia || datosPago.numero_operacion;
      if (!validarTextoRequerido(ref, 3, 100)) {
        errores.push({
          campo: 'datos_pago.comprobante',
          mensaje: 'Debe indicar el número de comprobante o referencia de la transferencia.',
        });
      }
    } else if (body.metodo_pago === 'qr') {
      const refQr = datosPago.referencia || datosPago.codigo_transaccion || datosPago.comprobante;
      if (datosPago.confirmado !== true && !validarTextoRequerido(refQr, 3, 100)) {
        errores.push({
          campo: 'datos_pago',
          mensaje: 'Debe confirmar el pago QR o proporcionar la referencia de transacción.',
        });
      }
    }
  }

  return {
    valido: errores.length === 0,
    errores,
  };
}

module.exports = {
  validarEmail,
  validarTextoRequerido,
  validarNumeroPositivo,
  validarEnteroNoNegativo,
  validarTarjetaLuhn,
  validarDatosRegistro,
  validarDatosArtesania,
  validarDatosPedido,
};
