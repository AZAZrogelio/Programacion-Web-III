const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'artesanias-test-'));
process.env.DB_PATH = path.join(tmpDir, 'test.db');
process.env.LOCKOUT_MINUTES = '1';
process.env.JWT_SECRET = 'test_secret_artesanias_2026';

const { getDb, closeDb, queryOne } = require('../src/db/connection');
const { initSchema } = require('../src/db/schema');
const { seedDatabase } = require('../src/db/seed');
const app = require('../src/app');

let server;
let baseUrl;

/**
 * Helper HTTP basado en fetch nativo de Node para las pruebas de integración.
 */
async function request(ruta, { method = 'GET', body, token, userAgent = 'Mozilla/5.0 Chrome/131.0' } = {}) {
  const headers = { 'User-Agent': userAgent };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${baseUrl}${ruta}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/pdf')) {
    const buffer = Buffer.from(await res.arrayBuffer());
    return { status: res.status, headers: res.headers, buffer };
  }
  if (contentType.includes('application/json')) {
    const json = await res.json();
    return { status: res.status, headers: res.headers, json };
  }
  const text = await res.text();
  return { status: res.status, headers: res.headers, text };
}

/**
 * Obtiene un CAPTCHA desde la API y lee su texto desde SQLite (solo para pruebas).
 */
async function obtenerCaptchaResuelto() {
  const res = await request('/api/auth/captcha');
  assert.equal(res.status, 200);
  assert.ok(res.json.captchaId);
  assert.ok(res.json.svg.includes('<svg'));
  const row = queryOne('SELECT texto FROM captchas WHERE id = ?', [res.json.captchaId]);
  assert.ok(row && row.texto);
  return { captchaId: res.json.captchaId, captchaTexto: row.texto };
}

/**
 * Inicia sesión con credenciales válidas resolviendo el CAPTCHA.
 */
async function loginComo(email, password) {
  const cap = await obtenerCaptchaResuelto();
  const res = await request('/api/auth/login', {
    method: 'POST',
    body: { email, password, ...cap },
  });
  assert.equal(res.status, 200, `Login fallido para ${email}: ${JSON.stringify(res.json)}`);
  return res.json;
}

test.before(async () => {
  const db = getDb();
  initSchema(db);
  seedDatabase(db);
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  closeDb();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('1. CAPTCHA: rechaza código inválido y evita reutilización de CAPTCHA usado', async () => {
  const cap = await obtenerCaptchaResuelto();
  const fallo = await request('/api/auth/login', {
    method: 'POST',
    body: {
      email: 'cliente@artesanias.bo',
      password: 'Cliente#2026!',
      captchaId: cap.captchaId,
      captchaTexto: 'WRONG',
    },
  });
  assert.equal(fallo.status, 400);

  // Intentar reutilizar el mismo captchaId con el texto correcto debe fallar
  const reuso = await request('/api/auth/login', {
    method: 'POST',
    body: {
      email: 'cliente@artesanias.bo',
      password: 'Cliente#2026!',
      captchaId: cap.captchaId,
      captchaTexto: cap.captchaTexto,
    },
  });
  assert.equal(reuso.status, 400);
});

test('2. Registro: evalúa fortaleza, rechaza contraseña débil y guarda hash bcrypt encriptado', async () => {
  const evalDebil = await request('/api/auth/evaluar-contrasena', {
    method: 'POST',
    body: { password: '123' },
  });
  assert.equal(evalDebil.status, 200);
  assert.equal(evalDebil.json.nivel, 'debil');

  const evalFuerte = await request('/api/auth/evaluar-contrasena', {
    method: 'POST',
    body: { password: 'MiClave#Fuerte2026!' },
  });
  assert.equal(evalFuerte.status, 200);
  assert.equal(evalFuerte.json.nivel, 'fuerte');

  const regDebil = await request('/api/auth/register', {
    method: 'POST',
    body: {
      nombre: 'Usuario Prueba',
      email: 'debil@test.bo',
      password: '123',
      rol: 'cliente',
    },
  });
  assert.equal(regDebil.status, 400);

  // Bloqueo de registro público como artesano o admin
  for (const rolProhibido of ['artesano', 'admin']) {
    const regProhibido = await request('/api/auth/register', {
      method: 'POST',
      body: {
        nombre: 'Intento Privilegiado',
        email: `${rolProhibido}.intento@test.bo`,
        password: 'ClaveSegura#2026!',
        rol: rolProhibido,
      },
    });
    assert.ok(
      regProhibido.status === 400 || regProhibido.status === 403,
      `Registro con rol ${rolProhibido} debe ser rechazado`
    );
  }

  const claveReal = 'NuevaClave#2026!';
  const regOk = await request('/api/auth/register', {
    method: 'POST',
    body: {
      nombre: 'Elena Mamani',
      email: 'elena@test.bo',
      password: claveReal,
    },
  });
  assert.equal(regOk.status, 201);
  assert.equal(regOk.json.usuario.rol, 'cliente');
  assert.equal(regOk.json.fortaleza.nivel, 'fuerte');

  const fila = queryOne('SELECT password_hash, fortaleza_password FROM usuarios WHERE email = ?', ['elena@test.bo']);
  assert.ok(fila.password_hash.startsWith('$2'));
  assert.notEqual(fila.password_hash, claveReal);
  assert.equal(fila.fortaleza_password, 'fuerte');
});

test('3. Bloqueo tras 3 intentos fallidos (HTTP 423) y desbloqueo cuando expira', async () => {
  for (let i = 1; i <= 2; i += 1) {
    const cap = await obtenerCaptchaResuelto();
    const res = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'elena@test.bo', password: 'ClaveIncorrecta1!', ...cap },
    });
    assert.equal(res.status, 401);
    assert.equal(res.json.intentosRestantes, 3 - i);
  }

  // 3er intento fallido -> bloquea (423)
  const cap3 = await obtenerCaptchaResuelto();
  const res3 = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'elena@test.bo', password: 'ClaveIncorrecta1!', ...cap3 },
  });
  assert.equal(res3.status, 423);
  assert.ok(res3.json.segundosRestantes > 0);
  assert.ok(res3.json.bloqueadoHasta);

  // Aunque envíe la clave correcta mientras está bloqueada -> sigue 423
  const capBloqueado = await obtenerCaptchaResuelto();
  const resBloq = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'elena@test.bo', password: 'NuevaClave#2026!', ...capBloqueado },
  });
  assert.equal(resBloq.status, 423);

  // Simular expiración del tiempo de bloqueo en BD y verificar que vuelve a aceptar login
  const pasado = new Date(Date.now() - 5000).toISOString();
  getDb().prepare('UPDATE usuarios SET bloqueado_hasta = ? WHERE email = ?').run(pasado, 'elena@test.bo');

  const loginDesbloqueado = await loginComo('elena@test.bo', 'NuevaClave#2026!');
  assert.ok(loginDesbloqueado.token);
});

test('4. Recuperación y restablecimiento de contraseña end-to-end', async () => {
  const sol = await request('/api/auth/olvide-contrasena', {
    method: 'POST',
    body: { email: 'elena@test.bo' },
  });
  assert.equal(sol.status, 200);
  assert.equal(sol.json.modoDemo, true);
  assert.ok(sol.json.codigoRecuperacion);

  const rest = await request('/api/auth/restablecer-contrasena', {
    method: 'POST',
    body: {
      email: 'elena@test.bo',
      token: sol.json.codigoRecuperacion,
      nuevaPassword: 'ClaveRecuperada#2026!',
    },
  });
  assert.equal(rest.status, 200);

  const loginNuevo = await loginComo('elena@test.bo', 'ClaveRecuperada#2026!');
  assert.ok(loginNuevo.token);
});

test('5. Logs de acceso: registra ingreso y salida con IP, browser y fecha_hora', async () => {
  const sesion = await loginComo('cliente@artesanias.bo', 'Cliente#2026!');
  const logout = await request('/api/auth/logout', {
    method: 'POST',
    token: sesion.token,
    userAgent: 'Mozilla/5.0 Firefox/132.0',
  });
  assert.equal(logout.status, 200);

  const admin = await loginComo('quetzal@artesanias.bo', 'Quetzal#2026!');
  const logsRes = await request('/api/logs?usuario_email=cliente@artesanias.bo', {
    token: admin.token,
  });
  assert.equal(logsRes.status, 200);
  const eventos = logsRes.json.logs.map((l) => l.evento);
  assert.ok(eventos.includes('ingreso'));
  assert.ok(eventos.includes('salida'));
  assert.ok(logsRes.json.logs[0].ip);
  assert.ok(logsRes.json.logs[0].browser);
  assert.ok(logsRes.json.logs[0].fecha_hora);
});

test('6. CRUD de Artesanías con eliminación lógica y restauración', async () => {
  const artesano = await loginComo('abuelita@artesanias.bo', 'Abuelita#2026!');

  const creada = await request('/api/artesanias', {
    method: 'POST',
    token: artesano.token,
    body: {
      nombre: 'Chuspa Tejida de Potosí',
      descripcion: 'Bolsa ceremonial tejida a mano con diseños geométricos andinos.',
      materiales: 'Lana de alpaca y algodón natural',
      dimensiones: '22 cm x 18 cm',
      significado_cultural: 'Símbolo de reciprocidad comunitaria en festividades.',
      region: 'Potosí',
      precio: 185,
      peso_kg: 0.3,
      stock: 2,
      bajo_demanda: true,
      dias_elaboracion: 9,
      imagen_url: '/images/artesania-1.jpg',
      categoria_id: 1,
    },
  });
  assert.equal(creada.status, 201);
  const id = creada.json.artesania.id;

  const actualizada = await request(`/api/artesanias/${id}`, {
    method: 'PUT',
    token: artesano.token,
    body: {
      ...creada.json.artesania,
      precio: 210,
      bajo_demanda: true,
    },
  });
  assert.equal(actualizada.status, 200);
  assert.equal(actualizada.json.artesania.precio, 210);

  // Eliminación lógica
  const eliminada = await request(`/api/artesanias/${id}`, {
    method: 'DELETE',
    token: artesano.token,
  });
  assert.equal(eliminada.status, 200);

  // No aparece en catálogo público
  const publico = await request('/api/artesanias');
  assert.equal(publico.status, 200);
  assert.equal(publico.json.artesanias.some((a) => a.id === id), false);

  // Sigue en BD con eliminado = 1 y aparece con incluir_eliminados=true
  const conEliminados = await request('/api/artesanias?incluir_eliminados=true', {
    token: artesano.token,
  });
  const encontrada = conEliminados.json.artesanias.find((a) => a.id === id);
  assert.ok(encontrada);
  assert.equal(encontrada.eliminado, 1);

  // Restaurar
  const restaurada = await request(`/api/artesanias/${id}/restaurar`, {
    method: 'PATCH',
    token: artesano.token,
  });
  assert.equal(restaurada.status, 200);
  assert.equal(restaurada.json.artesania.eliminado, 0);
});

test('7. Pedidos bajo demanda, envío nacional/internacional, pago QR SVG, taller y rastreo', async () => {
  const cliente = await loginComo('cliente@artesanias.bo', 'Cliente#2026!');
  const artesano = await loginComo('abuelita@artesanias.bo', 'Abuelita#2026!');

  // Pieza 13 (Juego Cubrecama Marfil 100% Alpaca) tiene stock = 0 y dias_elaboracion = 28 (+2 extra taller = 30)
  const cot = await request('/api/pedidos/cotizar', {
    method: 'POST',
    body: {
      items: [{ artesania_id: 13, cantidad: 1 }],
      tipo_envio: 'internacional',
      destino: 'Europa',
    },
  });
  assert.equal(cot.status, 200);
  assert.equal(cot.json.esBajoDemanda, true);
  assert.ok(cot.json.diasElaboracion >= 28);
  assert.ok(cot.json.costoEnvio > 0);

  const pedidoRes = await request('/api/pedidos', {
    method: 'POST',
    token: cliente.token,
    body: {
      items: [{ artesania_id: 13, cantidad: 1 }],
      tipo_envio: 'nacional',
      destino: 'Santa Cruz',
      direccion_envio: 'Av. Monseñor Rivero 350, Santa Cruz',
      metodo_pago: 'qr',
      datos_pago: { referencia: 'QR-TEST-9911', confirmado: true },
      notas_personalizacion: 'Colores tradicionales rojo y dorado',
    },
  });
  assert.equal(pedidoRes.status, 201);
  assert.ok(pedidoRes.json.pedido.codigo_rastreo.startsWith('ART-'));
  assert.ok(pedidoRes.json.qrSvg && pedidoRes.json.qrSvg.includes('<svg'));

  const codigo = pedidoRes.json.pedido.codigo_rastreo;
  const pedidoId = pedidoRes.json.pedido.id;

  // Notificación en panel del artesano y actualización de estado
  const tallerRes = await request('/api/taller/resumen', { token: artesano.token });
  assert.equal(tallerRes.status, 200);
  assert.ok(tallerRes.json.notificaciones.some((n) => n.pedido_id === pedidoId));

  const actEstado = await request(`/api/pedidos/${pedidoId}/estado`, {
    method: 'PATCH',
    token: artesano.token,
    body: {
      estado_fabricacion: 'En tallado',
      estado_envio: 'En taller artesanal',
      ubicacion: 'Oruro - Taller Central',
      descripcion: 'Tallado fino de detalles faciales en curso.',
    },
  });
  assert.equal(actEstado.status, 200);

  // Rastreo público por código
  const rastreo = await request(`/api/pedidos/rastrear/${codigo}`);
  assert.equal(rastreo.status, 200);
  assert.equal(rastreo.json.pedido.estado_fabricacion, 'En tallado');
  assert.ok(rastreo.json.historial.length >= 2);

  // Cancelación de pedido en stock: descuenta stock al crear y lo restaura al cancelar
  const stockAntes = queryOne('SELECT stock FROM artesanias WHERE id = 1').stock;
  const pedidoStock = await request('/api/pedidos', {
    method: 'POST',
    token: cliente.token,
    body: {
      items: [{ artesania_id: 1, cantidad: 1 }],
      tipo_envio: 'nacional',
      destino: 'La Paz',
      direccion_envio: 'Av. 6 de Agosto 2100, La Paz',
      metodo_pago: 'qr',
      datos_pago: { referencia: 'QR-CANCEL-100', confirmado: true },
    },
  });
  assert.equal(pedidoStock.status, 201);
  assert.equal(queryOne('SELECT stock FROM artesanias WHERE id = 1').stock, stockAntes - 1);

  const cancelado = await request(`/api/pedidos/${pedidoStock.json.pedido.id}/cancelar`, {
    method: 'PATCH',
    token: cliente.token,
    body: { motivo: 'Cambio de preferencia del cliente' },
  });
  assert.equal(cancelado.status, 200);
  assert.equal(cancelado.json.pedido.estado_fabricacion, 'Cancelado');
  assert.equal(cancelado.json.pedido.estado_envio, 'Cancelado');
  assert.equal(cancelado.json.pedido.estado_pago, 'Reembolsado');
  assert.equal(queryOne('SELECT stock FROM artesanias WHERE id = 1').stock, stockAntes);

  // No se puede cancelar un pedido ya entregado (pedido 1) ni volver a cancelar uno ya cancelado
  const cancelEntregado = await request('/api/pedidos/1/cancelar', {
    method: 'PATCH',
    token: cliente.token,
  });
  assert.equal(cancelEntregado.status, 400);

  const cancelDoble = await request(`/api/pedidos/${pedidoStock.json.pedido.id}/cancelar`, {
    method: 'PATCH',
    token: cliente.token,
  });
  assert.equal(cancelDoble.status, 400);
});

test('8. Estadísticas, Reportes PDF, Documentación Swagger/Scalar y control estricto de roles', async () => {
  const admin = await loginComo('quetzal@artesanias.bo', 'Quetzal#2026!');
  const adminYamil = await loginComo('yamil@artesanias.bo', 'Yamil#2026!');
  const adminKevin = await loginComo('kevin@artesanias.bo', 'Kevin#2026!');
  assert.equal(adminYamil.usuario.rol, 'admin');
  assert.equal(adminKevin.usuario.rol, 'admin');

  const artesano = await loginComo('abuelita@artesanias.bo', 'Abuelita#2026!');
  assert.equal(artesano.usuario.nombre, 'Abuelita');
  assert.equal(artesano.usuario.rol, 'artesano');

  const cliente = await loginComo('cliente@artesanias.bo', 'Cliente#2026!');

  // Visitante, cliente y artesano NO pueden acceder a API Docs, Estadísticas, Logs ni Reportes globales
  for (const rutaAdmin of [
    '/api/docs.json',
    '/api/docs/',
    '/api/scalar',
    '/api/estadisticas',
    '/api/logs',
    '/api/reportes/pdf/catalogo',
    '/api/reportes/pdf/pedidos',
    '/api/reportes/pdf/logs',
  ]) {
    const sinAuth = await request(rutaAdmin);
    assert.equal(sinAuth.status, 401, `Se esperaba 401 sin token en ${rutaAdmin}`);

    const comoCliente = await request(rutaAdmin, { token: cliente.token });
    assert.equal(comoCliente.status, 403, `Se esperaba 403 para cliente en ${rutaAdmin}`);

    const comoArtesano = await request(rutaAdmin, { token: artesano.token });
    assert.equal(comoArtesano.status, 403, `Se esperaba 403 para artesano en ${rutaAdmin}`);
  }

  // Cliente sí puede descargar el comprobante PDF de su propio pedido
  const comprobanteCliente = await request('/api/reportes/pdf/pedido/1', { token: cliente.token });
  assert.equal(comprobanteCliente.status, 200);
  assert.equal(comprobanteCliente.buffer.subarray(0, 5).toString('utf8'), '%PDF-');

  // Administrador tiene acceso completo
  const stats = await request('/api/estadisticas', { token: admin.token });
  assert.equal(stats.status, 200);
  assert.ok(stats.json.kpis.totalPedidos >= 4);
  assert.ok(Array.isArray(stats.json.ventasPorCategoria));
  assert.ok(Array.isArray(stats.json.pedidosPorEstado));

  // Reportes PDF (cabecera %PDF-)
  for (const rutaPdf of [
    '/api/reportes/pdf/catalogo',
    '/api/reportes/pdf/pedidos',
    '/api/reportes/pdf/pedido/1',
    '/api/reportes/pdf/logs',
  ]) {
    const pdfRes = await request(rutaPdf, { token: admin.token });
    assert.equal(pdfRes.status, 200, `Falló PDF en ${rutaPdf}`);
    assert.ok(pdfRes.headers.get('content-type').includes('application/pdf'));
    assert.equal(pdfRes.buffer.subarray(0, 5).toString('utf8'), '%PDF-');
  }

  // OpenAPI, Swagger UI y Scalar (solo admin)
  const docsJson = await request('/api/docs.json', { token: admin.token });
  assert.equal(docsJson.status, 200);
  assert.equal(docsJson.json.openapi, '3.0.3');

  const swaggerHtml = await request('/api/docs/', { token: admin.token });
  assert.equal(swaggerHtml.status, 200);
  assert.ok(swaggerHtml.text.includes('swagger-ui'));

  const swaggerInit = await request('/api/docs/swagger-ui-init.js', { token: admin.token });
  assert.equal(swaggerInit.status, 200);
  assert.ok(swaggerInit.text.includes('SwaggerUIBundle'));

  const scalarHtml = await request('/api/scalar', { token: admin.token });
  assert.equal(scalarHtml.status, 200);
  assert.ok(scalarHtml.text.toLowerCase().includes('scalar'));

  // Verificar que no se pueden crear/promover cuentas admin ni artesano desde /api/usuarios
  const clienteRow = queryOne("SELECT id FROM usuarios WHERE email = 'cliente@artesanias.bo'");
  const abuelitaRow = queryOne("SELECT id FROM usuarios WHERE email = 'abuelita@artesanias.bo'");

  const promoArtesano = await request(`/api/usuarios/${clienteRow.id}/rol`, {
    method: 'PATCH',
    token: admin.token,
    body: { rol: 'artesano' },
  });
  assert.equal(promoArtesano.status, 403);

  const promoAdmin = await request(`/api/usuarios/${clienteRow.id}/rol`, {
    method: 'PATCH',
    token: admin.token,
    body: { rol: 'admin' },
  });
  assert.equal(promoAdmin.status, 403);

  // Verificar que la cuenta preconfigurada de artesano (Abuelita) está protegida contra borrado
  const borrarArtesano = await request(`/api/usuarios/${abuelitaRow.id}`, {
    method: 'DELETE',
    token: admin.token,
  });
  assert.equal(borrarArtesano.status, 403);

  // Verificar que Express sirve el frontend compilado (SPA)
  const spaHtml = await request('/');
  assert.equal(spaHtml.status, 200);
  assert.ok(spaHtml.text.includes('<div id="root">'));
});
