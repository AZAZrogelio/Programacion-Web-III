/**
 * Inicializa todas las tablas e índices del sistema de Tienda de Artesanías Online.
 * @param {import('node:sqlite').DatabaseSync} db Instancia de SQLite.
 */
function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      fortaleza_password TEXT NOT NULL,
      rol TEXT NOT NULL CHECK(rol IN ('admin','artesano','cliente')),
      taller_nombre TEXT,
      dias_disponibilidad_extra INTEGER DEFAULT 0,
      intentos_fallidos INTEGER DEFAULT 0,
      bloqueado_hasta TEXT,
      eliminado INTEGER DEFAULT 0,
      eliminado_en TEXT,
      creado_en TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS categorias (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT UNIQUE NOT NULL,
      descripcion TEXT,
      eliminado INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS artesanias (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      descripcion TEXT NOT NULL,
      materiales TEXT NOT NULL,
      dimensiones TEXT NOT NULL,
      significado_cultural TEXT NOT NULL,
      region TEXT NOT NULL,
      precio REAL NOT NULL,
      peso_kg REAL NOT NULL DEFAULT 0.5,
      stock INTEGER NOT NULL DEFAULT 0,
      bajo_demanda INTEGER NOT NULL DEFAULT 1,
      dias_elaboracion INTEGER NOT NULL DEFAULT 7,
      imagen_url TEXT NOT NULL,
      categoria_id INTEGER NOT NULL REFERENCES categorias(id),
      artesano_id INTEGER NOT NULL REFERENCES usuarios(id),
      eliminado INTEGER DEFAULT 0,
      eliminado_en TEXT,
      creado_en TEXT DEFAULT CURRENT_TIMESTAMP,
      actualizado_en TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS pedidos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      codigo_rastreo TEXT UNIQUE NOT NULL,
      cliente_id INTEGER NOT NULL REFERENCES usuarios(id),
      tipo_pedido TEXT NOT NULL CHECK(tipo_pedido IN ('stock','bajo_demanda','mixto')),
      estado_fabricacion TEXT NOT NULL DEFAULT 'Pendiente',
      estado_envio TEXT NOT NULL DEFAULT 'Preparando pedido',
      tipo_envio TEXT NOT NULL CHECK(tipo_envio IN ('nacional','internacional')),
      destino TEXT NOT NULL,
      direccion_envio TEXT NOT NULL,
      subtotal REAL NOT NULL,
      costo_envio REAL NOT NULL,
      total REAL NOT NULL,
      dias_elaboracion_estimados INTEGER NOT NULL DEFAULT 0,
      fecha_estimada_entrega TEXT NOT NULL,
      metodo_pago TEXT NOT NULL CHECK(metodo_pago IN ('tarjeta','transferencia','qr')),
      referencia_pago TEXT NOT NULL,
      estado_pago TEXT NOT NULL DEFAULT 'Pagado',
      notas_personalizacion TEXT,
      creado_en TEXT DEFAULT CURRENT_TIMESTAMP,
      actualizado_en TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS detalle_pedidos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
      artesania_id INTEGER NOT NULL REFERENCES artesanias(id),
      artesano_id INTEGER NOT NULL REFERENCES usuarios(id),
      cantidad INTEGER NOT NULL,
      precio_unitario REAL NOT NULL,
      es_bajo_demanda INTEGER NOT NULL DEFAULT 0,
      dias_elaboracion INTEGER NOT NULL DEFAULT 0,
      estado_pieza TEXT NOT NULL DEFAULT 'Pendiente'
    );

    CREATE TABLE IF NOT EXISTS seguimiento_eventos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
      estado TEXT NOT NULL,
      ubicacion TEXT NOT NULL,
      descripcion TEXT NOT NULL,
      fecha_hora TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS notificaciones_taller (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      artesano_id INTEGER NOT NULL REFERENCES usuarios(id),
      pedido_id INTEGER REFERENCES pedidos(id),
      mensaje TEXT NOT NULL,
      leida INTEGER DEFAULT 0,
      creado_en TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS logs_acceso (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER REFERENCES usuarios(id),
      usuario_nombre TEXT NOT NULL,
      usuario_email TEXT NOT NULL,
      ip TEXT NOT NULL,
      evento TEXT NOT NULL CHECK(evento IN ('ingreso','salida','intento_fallido','bloqueo')),
      browser TEXT NOT NULL,
      user_agent TEXT,
      fecha_hora TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tokens_recuperacion (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
      token_hash TEXT NOT NULL,
      expira_en TEXT NOT NULL,
      usado INTEGER DEFAULT 0,
      creado_en TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS captchas (
      id TEXT PRIMARY KEY,
      texto TEXT NOT NULL,
      expira_en TEXT NOT NULL,
      usado INTEGER DEFAULT 0
    );
  `);
}

module.exports = { initSchema };
