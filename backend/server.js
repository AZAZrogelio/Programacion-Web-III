const config = require('./src/config/env');
const { getDb } = require('./src/db/connection');
const { initSchema } = require('./src/db/schema');
const { seedDatabase } = require('./src/db/seed');
const app = require('./src/app');

/**
 * Inicializa la base de datos SQLite, ejecuta migraciones/seed idempotente y arranca el servidor HTTP.
 */
function iniciarServidor() {
  const db = getDb();
  initSchema(db);
  seedDatabase(db);

  app.listen(config.port, () => {
    console.log(`Servidor Artesanías Online ejecutándose en http://localhost:${config.port}`);
    console.log(`Swagger UI: http://localhost:${config.port}/api/docs`);
    console.log(`Scalar Docs: http://localhost:${config.port}/api/scalar`);
  });
}

iniciarServidor();
