const { queryAll, queryOne, runQuery } = require('../db/connection');
const { AppError } = require('../middleware/error.middleware');

const ROLES_VALIDOS = ['admin', 'artesano', 'cliente'];

/**
 * Lista los usuarios registrados excluyendo el hash de contraseña.
 * @param {object} [opciones] Opciones de filtrado.
 * @param {boolean} [opciones.incluirEliminados=false] Indica si se incluyen usuarios con borrado lógico.
 * @returns {Array<object>} Lista de usuarios.
 */
function listarUsuarios({ incluirEliminados = false } = {}) {
  const filtro = incluirEliminados ? '' : 'WHERE eliminado = 0';
  return queryAll(
    `SELECT id, nombre, email, fortaleza_password, rol, taller_nombre,
            dias_disponibilidad_extra, intentos_fallidos, bloqueado_hasta,
            eliminado, eliminado_en, creado_en
     FROM usuarios
     ${filtro}
     ORDER BY id ASC`
  );
}

const CUENTAS_PRECONFIGURADAS = [
  'quetzal@artesanias.bo',
  'yamil@artesanias.bo',
  'kevin@artesanias.bo',
  'abuelita@artesanias.bo',
];

/**
 * Actualiza el rol de un usuario existente.
 * Bloquea la creación o promoción a roles `admin` o `artesano` desde la interfaz/API.
 * @param {number|string} id ID del usuario objetivo.
 * @param {string} rol Nuevo rol solicitado.
 * @returns {object} Usuario actualizado sin password_hash.
 */
function cambiarRolUsuario(id, rol) {
  const usuarioId = Number(id);
  if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
    throw new AppError('ID de usuario inválido', 400);
  }

  if (!ROLES_VALIDOS.includes(rol)) {
    throw new AppError('Rol inválido. Valores permitidos: admin, artesano, cliente', 400);
  }

  if (rol === 'admin' || rol === 'artesano') {
    throw new AppError(
      'Las cuentas de administrador y artesano solo se configuran directamente en el código del sistema.',
      403
    );
  }

  const existente = queryOne('SELECT id, email, rol FROM usuarios WHERE id = ?', [usuarioId]);
  if (!existente) {
    throw new AppError('Usuario no encontrado', 404);
  }

  if (CUENTAS_PRECONFIGURADAS.includes(String(existente.email).toLowerCase())) {
    throw new AppError('No se puede modificar el rol de una cuenta preconfigurada del sistema.', 403);
  }

  runQuery('UPDATE usuarios SET rol = ? WHERE id = ?', [rol, usuarioId]);

  return queryOne(
    `SELECT id, nombre, email, fortaleza_password, rol, taller_nombre,
            dias_disponibilidad_extra, eliminado, eliminado_en, creado_en
     FROM usuarios
     WHERE id = ?`,
    [usuarioId]
  );
}

/**
 * Realiza el borrado lógico de un usuario, impidiendo que un administrador se elimine a sí mismo.
 * @param {number|string} id ID del usuario a eliminar.
 * @param {number} adminId ID del administrador que ejecuta la acción.
 * @returns {{ mensaje: string, id: number }} Confirmación de eliminación lógica.
 */
function eliminarUsuarioLogica(id, adminId) {
  const usuarioId = Number(id);
  if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
    throw new AppError('ID de usuario inválido', 400);
  }

  if (usuarioId === Number(adminId)) {
    throw new AppError('No puede eliminar su propia cuenta de administrador', 400);
  }

  const existente = queryOne('SELECT id, email, rol, eliminado FROM usuarios WHERE id = ?', [usuarioId]);
  if (!existente) {
    throw new AppError('Usuario no encontrado', 404);
  }

  if (CUENTAS_PRECONFIGURADAS.includes(String(existente.email).toLowerCase())) {
    throw new AppError('No se puede eliminar una cuenta preconfigurada de administrador o artesano.', 403);
  }

  runQuery(
    'UPDATE usuarios SET eliminado = 1, eliminado_en = CURRENT_TIMESTAMP WHERE id = ?',
    [usuarioId]
  );

  return {
    mensaje: 'Usuario eliminado lógicamente',
    id: usuarioId,
  };
}

/**
 * Restaura un usuario previamente eliminado de forma lógica.
 * @param {number|string} id ID del usuario a restaurar.
 * @returns {{ mensaje: string, usuario: object }} Confirmación y datos del usuario restaurado.
 */
function restaurarUsuario(id) {
  const usuarioId = Number(id);
  if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
    throw new AppError('ID de usuario inválido', 400);
  }

  const existente = queryOne('SELECT id FROM usuarios WHERE id = ?', [usuarioId]);
  if (!existente) {
    throw new AppError('Usuario no encontrado', 404);
  }

  runQuery('UPDATE usuarios SET eliminado = 0, eliminado_en = NULL WHERE id = ?', [usuarioId]);

  const usuario = queryOne(
    `SELECT id, nombre, email, fortaleza_password, rol, taller_nombre,
            dias_disponibilidad_extra, eliminado, eliminado_en, creado_en
     FROM usuarios
     WHERE id = ?`,
    [usuarioId]
  );

  return {
    mensaje: 'Usuario restaurado correctamente',
    usuario,
  };
}

module.exports = {
  listarUsuarios,
  cambiarRolUsuario,
  eliminarUsuarioLogica,
  restaurarUsuario,
};
