const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const config = require('../config/env');

let dbInstance = null;

/**
 * Obtiene o inicializa la conexión única a SQLite usando node:sqlite.
 * Permite sobrescribir la ruta mediante process.env.DB_PATH para pruebas aisladas.
 * @returns {DatabaseSync} Instancia activa de SQLite.
 */
function getDb() {
  if (dbInstance) {
    return dbInstance;
  }

  const targetPath = process.env.DB_PATH || config.dbPath;
  if (targetPath !== ':memory:') {
    const resolved = path.isAbsolute(targetPath)
      ? targetPath
      : path.resolve(__dirname, '../../', targetPath);
    const dir = path.dirname(resolved);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    dbInstance = new DatabaseSync(resolved);
  } else {
    dbInstance = new DatabaseSync(':memory:');
  }

  dbInstance.exec('PRAGMA foreign_keys = ON;');
  if (targetPath !== ':memory:') {
    dbInstance.exec('PRAGMA journal_mode = WAL;');
  }
  return dbInstance;
}

/**
 * Cierra la conexión actual a SQLite (útil en pruebas y apagado limpio).
 */
function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

/**
 * Ejecuta una consulta SELECT y devuelve todas las filas.
 * @param {string} sql Consulta SQL parametrizada.
 * @param {Array} params Parámetros posicionales.
 * @returns {Array<object>} Lista de registros.
 */
function queryAll(sql, params = []) {
  const db = getDb();
  const stmt = db.prepare(sql);
  return stmt.all(...params);
}

/**
 * Ejecuta una consulta SELECT y devuelve la primera fila o null.
 * @param {string} sql Consulta SQL parametrizada.
 * @param {Array} params Parámetros posicionales.
 * @returns {object|null} Registro encontrado o null.
 */
function queryOne(sql, params = []) {
  const db = getDb();
  const stmt = db.prepare(sql);
  const row = stmt.get(...params);
  return row === undefined ? null : row;
}

/**
 * Ejecuta una sentencia INSERT, UPDATE o DELETE.
 * @param {string} sql Sentencia SQL parametrizada.
 * @param {Array} params Parámetros posicionales.
 * @returns {{ changes: number, lastInsertRowid: number|bigint }} Resultado de la ejecución.
 */
function runQuery(sql, params = []) {
  const db = getDb();
  const stmt = db.prepare(sql);
  return stmt.run(...params);
}

module.exports = {
  getDb,
  closeDb,
  queryAll,
  queryOne,
  runQuery,
};
