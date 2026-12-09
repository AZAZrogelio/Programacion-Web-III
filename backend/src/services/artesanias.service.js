const { queryAll, queryOne, runQuery } = require('../db/connection');
const { AppError } = require('../middleware/error.middleware');

/**
 * Convierte valores booleanos o strings ('true', '1') en booleano estricto.
 * @param {boolean|string|number|undefined} valor Valor de entrada.
 * @returns {boolean} Booleano normalizado.
 */
function esVerdadero(valor) {
  return valor === true || valor === 'true' || valor === '1' || valor === 1;
}

/**
 * Busca una artesanía por ID sin filtrar por eliminación lógica.
 * @param {number|string} id ID de la artesanía.
 * @returns {object|null} Registro completo o null.
 */
function buscarArtesaniaRaw(id) {
  return queryOne(
    `SELECT
       a.*,
       c.nombre AS categoria_nombre,
       u.nombre AS artesano_nombre,
       u.taller_nombre,
       u.dias_disponibilidad_extra
     FROM artesanias a
     JOIN categorias c ON a.categoria_id = c.id
     JOIN usuarios u ON a.artesano_id = u.id
     WHERE a.id = ?`,
    [Number(id)]
  );
}

/**
 * Lista todas las categorías activas del catálogo.
 * @returns {Array<object>} Lista de categorías ordenadas alfabéticamente.
 */
function listarCategorias() {
  return queryAll(
    `SELECT id, nombre, descripcion
     FROM categorias
     WHERE eliminado = 0
     ORDER BY nombre ASC`
  );
}

/**
 * Lista artesanías con filtros de búsqueda, categoría, disponibilidad y eliminación lógica.
 * @param {object} [filtros={}] Opciones de filtrado.
 * @returns {Array<object>} Lista de artesanías encontradas.
 */
function listarArtesanias({
  busqueda,
  categoria_id,
  solo_stock,
  bajo_demanda,
  incluir_eliminados,
  esAdminOArtesano = false,
  artesano_id_filtro = null,
} = {}) {
  const condiciones = [];
  const params = [];

  const mostrarEliminados = esAdminOArtesano && esVerdadero(incluir_eliminados);
  if (!mostrarEliminados) {
    condiciones.push('a.eliminado = 0');
  }

  if (artesano_id_filtro) {
    condiciones.push('a.artesano_id = ?');
    params.push(Number(artesano_id_filtro));
  }

  if (busqueda && String(busqueda).trim() !== '') {
    const patron = `%${String(busqueda).trim().toLowerCase()}%`;
    condiciones.push(
      `(LOWER(a.nombre) LIKE ? OR LOWER(a.descripcion) LIKE ? OR LOWER(a.region) LIKE ? OR LOWER(a.materiales) LIKE ? OR LOWER(c.nombre) LIKE ?)`
    );
    params.push(patron, patron, patron, patron, patron);
  }

  if (categoria_id !== undefined && categoria_id !== null && String(categoria_id).trim() !== '') {
    const catId = Number(categoria_id);
    if (!Number.isInteger(catId) || catId <= 0) {
      throw new AppError('El identificador de categoría debe ser un entero positivo', 400);
    }
    condiciones.push('a.categoria_id = ?');
    params.push(catId);
  }

  if (esVerdadero(solo_stock)) {
    condiciones.push('a.stock > 0');
  }

  if (esVerdadero(bajo_demanda)) {
    condiciones.push('(a.bajo_demanda = 1 AND a.stock = 0)');
  } else if (bajo_demanda === false || bajo_demanda === 'false' || bajo_demanda === '0') {
    condiciones.push('a.bajo_demanda = 0');
  }

  const whereClause = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

  return queryAll(
    `SELECT
       a.*,
       c.nombre AS categoria_nombre,
       u.nombre AS artesano_nombre,
       u.taller_nombre,
       u.dias_disponibilidad_extra
     FROM artesanias a
     JOIN categorias c ON a.categoria_id = c.id
     JOIN usuarios u ON a.artesano_id = u.id
     ${whereClause}
     ORDER BY a.eliminado ASC, a.id DESC`,
    params
  );
}

/**
 * Obtiene el detalle de una artesanía por su ID.
 * @param {number|string} id ID de la artesanía.
 * @param {{ incluirEliminados?: boolean }} [opciones={}] Opciones de consulta.
 * @returns {object} Datos completos de la artesanía.
 */
function obtenerArtesaniaPorId(id, { incluirEliminados = false } = {}) {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    throw new AppError('ID de artesanía inválido', 400);
  }

  const artesania = buscarArtesaniaRaw(numId);
  if (!artesania || (!incluirEliminados && artesania.eliminado === 1)) {
    throw new AppError('Artesanía no encontrada', 404);
  }
  return artesania;
}

/**
 * Crea una nueva artesanía en el catálogo.
 * @param {object} datos Datos validados de la artesanía.
 * @param {object} usuario Usuario autenticado (admin o artesano).
 * @returns {object} Artesanía recién creada.
 */
function crearArtesania(datos, usuario) {
  const categoriaId = Number(datos.categoria_id);
  const categoria = queryOne('SELECT id FROM categorias WHERE id = ? AND eliminado = 0', [categoriaId]);
  if (!categoria) {
    throw new AppError('La categoría especificada no existe', 400);
  }

  let artesanoId = Number(usuario.id);
  if (usuario.rol === 'admin' && datos.artesano_id) {
    const artesano = queryOne(
      "SELECT id FROM usuarios WHERE id = ? AND eliminado = 0 AND rol IN ('artesano','admin')",
      [Number(datos.artesano_id)]
    );
    if (!artesano) {
      throw new AppError('El artesano especificado no existe o no es válido', 400);
    }
    artesanoId = artesano.id;
  }

  const bajoDemanda = datos.bajo_demanda === undefined ? 1 : (esVerdadero(datos.bajo_demanda) ? 1 : 0);
  const stock = datos.stock !== undefined ? Math.max(0, Number(datos.stock)) : 0;
  const pesoKg = datos.peso_kg !== undefined ? Number(datos.peso_kg) : 0.5;
  const diasElaboracion = datos.dias_elaboracion !== undefined ? Math.max(0, Number(datos.dias_elaboracion)) : 7;
  const imagenUrl = datos.imagen_url && String(datos.imagen_url).trim() !== ''
    ? String(datos.imagen_url).trim()
    : '/images/artesania-1.jpg';

  const res = runQuery(
    `INSERT INTO artesanias (
       nombre, descripcion, materiales, dimensiones, significado_cultural, region,
       precio, peso_kg, stock, bajo_demanda, dias_elaboracion, imagen_url, categoria_id, artesano_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      String(datos.nombre).trim(),
      String(datos.descripcion).trim(),
      String(datos.materiales).trim(),
      String(datos.dimensiones).trim(),
      String(datos.significado_cultural).trim(),
      String(datos.region).trim(),
      Number(datos.precio),
      pesoKg,
      stock,
      bajoDemanda,
      diasElaboracion,
      imagenUrl,
      categoriaId,
      artesanoId,
    ]
  );

  return obtenerArtesaniaPorId(res.lastInsertRowid);
}

/**
 * Actualiza los datos de una artesanía existente verificando permisos.
 * @param {number|string} id ID de la artesanía.
 * @param {object} datos Campos a actualizar.
 * @param {object} usuario Usuario autenticado.
 * @returns {object} Artesanía actualizada.
 */
function actualizarArtesania(id, datos, usuario) {
  const existente = obtenerArtesaniaPorId(id);

  if (usuario.rol !== 'admin' && Number(existente.artesano_id) !== Number(usuario.id)) {
    throw new AppError('No tienes permisos para modificar esta artesanía', 403);
  }

  let categoriaId = existente.categoria_id;
  if (datos.categoria_id !== undefined) {
    categoriaId = Number(datos.categoria_id);
    const cat = queryOne('SELECT id FROM categorias WHERE id = ? AND eliminado = 0', [categoriaId]);
    if (!cat) {
      throw new AppError('La categoría especificada no existe', 400);
    }
  }

  const bajoDemanda =
    datos.bajo_demanda !== undefined
      ? (esVerdadero(datos.bajo_demanda) ? 1 : 0)
      : existente.bajo_demanda;

  runQuery(
    `UPDATE artesanias SET
       nombre = ?,
       descripcion = ?,
       materiales = ?,
       dimensiones = ?,
       significado_cultural = ?,
       region = ?,
       precio = ?,
       peso_kg = ?,
       stock = ?,
       bajo_demanda = ?,
       dias_elaboracion = ?,
       imagen_url = ?,
       categoria_id = ?,
       actualizado_en = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [
      datos.nombre !== undefined ? String(datos.nombre).trim() : existente.nombre,
      datos.descripcion !== undefined ? String(datos.descripcion).trim() : existente.descripcion,
      datos.materiales !== undefined ? String(datos.materiales).trim() : existente.materiales,
      datos.dimensiones !== undefined ? String(datos.dimensiones).trim() : existente.dimensiones,
      datos.significado_cultural !== undefined ? String(datos.significado_cultural).trim() : existente.significado_cultural,
      datos.region !== undefined ? String(datos.region).trim() : existente.region,
      datos.precio !== undefined ? Number(datos.precio) : existente.precio,
      datos.peso_kg !== undefined ? Number(datos.peso_kg) : existente.peso_kg,
      datos.stock !== undefined ? Math.max(0, Number(datos.stock)) : existente.stock,
      bajoDemanda,
      datos.dias_elaboracion !== undefined ? Math.max(0, Number(datos.dias_elaboracion)) : existente.dias_elaboracion,
      datos.imagen_url !== undefined && String(datos.imagen_url).trim() !== ''
        ? String(datos.imagen_url).trim()
        : existente.imagen_url,
      categoriaId,
      Number(id),
    ]
  );

  return obtenerArtesaniaPorId(id);
}

/**
 * Realiza la eliminación lógica (soft delete) de una artesanía.
 * @param {number|string} id ID de la artesanía.
 * @param {object} usuario Usuario autenticado.
 * @returns {object} Confirmación con el registro actualizado.
 */
function eliminarArtesaniaLogica(id, usuario) {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    throw new AppError('ID de artesanía inválido', 400);
  }

  const existente = buscarArtesaniaRaw(numId);
  if (!existente) {
    throw new AppError('Artesanía no encontrada', 404);
  }

  if (usuario.rol !== 'admin' && Number(existente.artesano_id) !== Number(usuario.id)) {
    throw new AppError('No tienes permisos para eliminar esta artesanía', 403);
  }

  runQuery(
    `UPDATE artesanias
     SET eliminado = 1,
         eliminado_en = CURRENT_TIMESTAMP,
         actualizado_en = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [numId]
  );

  return {
    mensaje: 'Artesanía eliminada lógicamente',
    artesania: obtenerArtesaniaPorId(numId, { incluirEliminados: true }),
  };
}

/**
 * Restaura una artesanía previamente eliminada de forma lógica.
 * @param {number|string} id ID de la artesanía.
 * @param {object} usuario Usuario autenticado.
 * @returns {object} Confirmación con el registro restaurado.
 */
function restaurarArtesania(id, usuario) {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    throw new AppError('ID de artesanía inválido', 400);
  }

  const existente = buscarArtesaniaRaw(numId);
  if (!existente) {
    throw new AppError('Artesanía no encontrada', 404);
  }

  if (usuario.rol !== 'admin' && Number(existente.artesano_id) !== Number(usuario.id)) {
    throw new AppError('No tienes permisos para restaurar esta artesanía', 403);
  }

  runQuery(
    `UPDATE artesanias
     SET eliminado = 0,
         eliminado_en = NULL,
         actualizado_en = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [numId]
  );

  return {
    mensaje: 'Artesanía restaurada correctamente',
    artesania: obtenerArtesaniaPorId(numId),
  };
}

module.exports = {
  listarCategorias,
  listarArtesanias,
  obtenerArtesaniaPorId,
  crearArtesania,
  actualizarArtesania,
  eliminarArtesaniaLogica,
  restaurarArtesania,
};
