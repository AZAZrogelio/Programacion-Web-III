const bcrypt = require('bcryptjs');

const CUENTAS_ADMIN_PRECONFIGURADAS = [
  {
    nombre: 'Quetzal Astetes Ossio',
    email: 'quetzal@artesanias.bo',
    passwordPlano: 'Quetzal#2026!',
    taller_nombre: 'Dirección General — Administración',
  },
  {
    nombre: 'Yamil Alexis Aruquipa Duran',
    email: 'yamil@artesanias.bo',
    passwordPlano: 'Yamil#2026!',
    taller_nombre: 'Administración de Plataforma',
  },
  {
    nombre: 'Kevin Aliaga Yujra',
    email: 'kevin@artesanias.bo',
    passwordPlano: 'Kevin#2026!',
    taller_nombre: 'Administración de Sistemas y BD',
  },
];

const CUENTA_ARTESANO_PRECONFIGURADA = {
  nombre: 'Abuelita',
  email: 'abuelita@artesanias.bo',
  passwordPlano: 'Abuelita#2026!',
  taller_nombre: 'Taller Ancestral de la Abuelita',
  dias_disponibilidad_extra: 2,
};

/**
 * Pobla la base de datos con las cuentas preconfiguradas en código (3 administradores del equipo
 * y la cuenta de artesano "Abuelita"), 4 categorías textiles, 13 artesanías reales con fotografías
 * propias, 3 pedidos de muestra y logs iniciales.
 * @param {import('node:sqlite').DatabaseSync} db Instancia de SQLite.
 */
function seedDatabase(db) {
  const insertUsuario = db.prepare(`
    INSERT INTO usuarios (nombre, email, password_hash, fortaleza_password, rol, taller_nombre, dias_disponibilidad_extra)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const buscarPorEmail = db.prepare('SELECT id FROM usuarios WHERE LOWER(email) = ?');

  // 1. Garantizar siempre las 3 cuentas de Administrador preconfiguradas en código
  const adminIds = [];
  for (const adm of CUENTAS_ADMIN_PRECONFIGURADAS) {
    const existente = buscarPorEmail.get(adm.email.toLowerCase());
    if (existente) {
      adminIds.push(Number(existente.id));
    } else {
      const hash = bcrypt.hashSync(adm.passwordPlano, 10);
      const res = insertUsuario.run(
        adm.nombre,
        adm.email,
        hash,
        'fuerte',
        'admin',
        adm.taller_nombre,
        0
      );
      adminIds.push(Number(res.lastInsertRowid));
    }
  }

  // 2. Garantizar siempre la cuenta de Artesano ("Abuelita") preconfigurada en código
  let artesanoId;
  const artesanoExistente = buscarPorEmail.get(CUENTA_ARTESANO_PRECONFIGURADA.email.toLowerCase());
  if (artesanoExistente) {
    artesanoId = Number(artesanoExistente.id);
  } else {
    const hashArtesano = bcrypt.hashSync(CUENTA_ARTESANO_PRECONFIGURADA.passwordPlano, 10);
    const resArt = insertUsuario.run(
      CUENTA_ARTESANO_PRECONFIGURADA.nombre,
      CUENTA_ARTESANO_PRECONFIGURADA.email,
      hashArtesano,
      'fuerte',
      'artesano',
      CUENTA_ARTESANO_PRECONFIGURADA.taller_nombre,
      CUENTA_ARTESANO_PRECONFIGURADA.dias_disponibilidad_extra
    );
    artesanoId = Number(resArt.lastInsertRowid);
  }

  const countArtesanias = db.prepare('SELECT COUNT(*) AS total FROM artesanias').get();
  if (countArtesanias && countArtesanias.total > 0) {
    return;
  }

  // 3. Cliente inicial para pedidos de muestra y pruebas
  let clienteId;
  const clienteExistente = buscarPorEmail.get('cliente@artesanias.bo');
  if (clienteExistente) {
    clienteId = Number(clienteExistente.id);
  } else {
    const hashCliente = bcrypt.hashSync('Cliente#2026!', 10);
    const clienteRes = insertUsuario.run(
      'Sofía Morales',
      'cliente@artesanias.bo',
      hashCliente,
      'fuerte',
      'cliente',
      null,
      0
    );
    clienteId = Number(clienteRes.lastInsertRowid);
  }

  const adminIdPrincipal = adminIds[0];

  const insertCategoria = db.prepare(`
    INSERT INTO categorias (nombre, descripcion) VALUES (?, ?)
  `);

  const categoriasSeed = [
    ['Almohadones Tejidos', 'Almohadones artesanales tejidos a crochet con motivos andinos y rayados multicolores.'],
    ['Almohadones de Gatitos y Búhos', 'Almohadones decorativos temáticos de gatitos y búhos tejidos a mano en crochet y dos agujas.'],
    ['Cubrecamas en Lana Acrílica', 'Cubrecamas y mantas tejidas a mano en lana acrílica suave de alta durabilidad (Bs. 700 a Bs. 950).'],
    ['Cubrecamas en Lana de Alpaca', 'Cubrecamas de colección elaborados en mezcla y fibra natural de alpaca boliviana (Bs. 1450 a Bs. 2000).'],
  ];

  const catIds = {};
  for (const [nombre, desc] of categoriasSeed) {
    const res = insertCategoria.run(nombre, desc);
    catIds[nombre] = Number(res.lastInsertRowid);
  }

  const insertArtesania = db.prepare(`
    INSERT INTO artesanias (
      nombre, descripcion, materiales, dimensiones, significado_cultural, region,
      precio, peso_kg, stock, bajo_demanda, dias_elaboracion, imagen_url, categoria_id, artesano_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const artesaniasSeed = [
    [
      'Almohadón Rayado Andino Multicolor',
      'Almohadón artesanal tejido a crochet con franjas vibrantes en azul cobalto, fucsia, verde esmeralda, naranja y crema con forro posterior reforzado.',
      'Lana acrílica de primera calidad tejida a crochet y relleno siliconado suave',
      '42 cm x 42 cm',
      'Evoca la alegría cromática de los aguayos y tejidos festivos de los valles y el altiplano boliviano.',
      'La Paz',
      90,
      0.55,
      6,
      1,
      4,
      '/images/artesania-1.jpg',
      catIds['Almohadones Tejidos'],
      artesanoId,
    ],
    [
      'Almohadón Escalonado Tierra Andina',
      'Almohadón tejido a mano en punto escalonado con degradado de tonos terracota, canela, chocolate y blanco invierno.',
      'Lana acrílica antialérgica tejida a crochet con relleno mullido',
      '45 cm x 45 cm',
      'Inspirado en la geometría escalonada de la Chakana y los matices cálidos de la tierra altiplánica.',
      'La Paz',
      90,
      0.6,
      5,
      1,
      5,
      '/images/artesania-2.jpg',
      catIds['Almohadones Tejidos'],
      artesanoId,
    ],
    [
      'Almohadón Gatito Gris Ojos Celestes',
      'Tierno almohadón redondo con forma de gatito gris tejido íntegramente a crochet, con orejitas tejidas, ojos celestes en relieve y bigotes bordados a mano.',
      'Lana suave tejida a crochet, hilos de algodón bordados y relleno hipoalergénico',
      '38 cm x 38 cm',
      'Pieza hogareña hecha con paciencia artesanal por la Abuelita, ideal para regalar calidez y ternura.',
      'La Paz',
      180,
      0.65,
      0,
      1,
      7,
      '/images/artesania-3.jpg',
      catIds['Almohadones de Gatitos y Búhos'],
      artesanoId,
    ],
    [
      'Almohadón Mosaico de Gatitos Multicolor',
      'Almohadón cuadrado elaborado en técnica tapestry crochet con nueve siluetas de gatitos en colores vivos enmarcadas en gris perla.',
      'Lana acrílica fina tejida en técnica tapestry crochet y bordado facial en hilo negro',
      '44 cm x 44 cm',
      'Combina la tradición del tejido manual boliviano con un diseño contemporáneo lleno de carácter.',
      'La Paz',
      180,
      0.65,
      3,
      1,
      8,
      '/images/artesania-4.jpg',
      catIds['Almohadones de Gatitos y Búhos'],
      artesanoId,
    ],
    [
      'Almohadón Grande Pareja de Gatitos Abrazados',
      'Almohadón grande de colección tejido a dos agujas con dos gatitos (negro y gris) abrazados sosteniendo un corazón rojo artesanal.',
      'Lana gruesa seleccionada tejida a dos agujas, paño lenci rojo y relleno de alta densidad',
      '52 cm x 46 cm',
      'Simboliza la unión familiar, el afecto y el trabajo manual transmitido de generación en generación.',
      'La Paz',
      200,
      0.95,
      2,
      1,
      10,
      '/images/artesania-5.jpg',
      catIds['Almohadones de Gatitos y Búhos'],
      artesanoId,
    ],
    [
      'Almohadón Grande Búho Andino Multicolor',
      'Almohadón grande con diseño de búho tejido en franjas andinas multicolores, ojos circulares en relieve degradado y pico naranja bordado.',
      'Lana tejida a crochet en tonos tierra, turquesa, rojo y ocre con relleno firme',
      '50 cm x 48 cm',
      'El búho representa sabiduría y protección del hogar en la tradición popular andina.',
      'La Paz',
      200,
      0.9,
      0,
      1,
      9,
      '/images/artesania-6.jpg',
      catIds['Almohadones de Gatitos y Búhos'],
      artesanoId,
    ],
    [
      'Almohadón Búho Turquesa y Azul Real',
      'Almohadón artesanal con forma de búho en lana turquesa brillante con alas azul real, ojos expresivos en blanco/negro y pico amarillo.',
      'Lana acrílica turquesa y azul marino tejida a crochet punto alto con relleno suave',
      '40 cm x 38 cm',
      'Creación alegre del Taller Ancestral de la Abuelita pensada para dormitorios y salas acogedoras.',
      'La Paz',
      180,
      0.6,
      4,
      1,
      7,
      '/images/artesania-7.jpg',
      catIds['Almohadones de Gatitos y Búhos'],
      artesanoId,
    ],
    [
      'Cubrecama Cuadros Bosque y Marfil (Lana Acrílica)',
      'Cubrecama artesanal tejido cuadro a cuadro en lana acrílica resistente con contraste sobrio de verde bosque profundo, gris salvia y centros marfil.',
      '100% lana acrílica suave de primera calidad tejida a crochet en técnica granny square',
      '220 cm x 200 cm (2 plazas)',
      'Tejido tradicional de abuela que brinda abrigo duradero y estética clásica a cualquier dormitorio.',
      'La Paz',
      700,
      2.2,
      3,
      1,
      14,
      '/images/artesania-8.jpg',
      catIds['Cubrecamas en Lana Acrílica'],
      artesanoId,
    ],
    [
      'Manta y Almohadón Gris Pizarra con Medallones',
      'Elegante conjunto de manta/cubrecama de sofá y almohadón a juego en punto relieve gris pizarra con cenefa calada de medallones circulares en tonos vino, ocre y oliva.',
      'Lana acrílica peinada suave gris pizarra y medallones multicolores tejidos a crochet',
      'Manta 180 cm x 140 cm + Almohadón 45 cm x 45 cm',
      'Fusión de sobriedad contemporánea y detalle floral artesanal hecho punto por punto.',
      'La Paz',
      850,
      1.8,
      2,
      1,
      15,
      '/images/artesania-9.jpg',
      catIds['Cubrecamas en Lana Acrílica'],
      artesanoId,
    ],
    [
      'Cubrecama Azul Cobalto y Flores de la Abuelita',
      'Cubrecama abrigado en ondas azul cobalto, celeste y blanco nieve con franjas centrales de cuadros florales multicolores y flecos perimetrales anudados a mano.',
      'Lana acrílica gruesa tejida a crochet con terminación artesanal de flecos largos',
      '230 cm x 210 cm (2 plazas y media)',
      'Homenaje a los cielos despejados del altiplano y a las flores silvestres de los valles bolivianos.',
      'La Paz',
      950,
      2.5,
      1,
      1,
      18,
      '/images/artesania-10.jpg',
      catIds['Cubrecamas en Lana Acrílica'],
      artesanoId,
    ],
    [
      'Cubrecama Geométrico Ocre y Café Andino (Mezcla Alpaca)',
      'Cubrecama señorial tejido en módulos geométricos simétricos combinando naranja ocre, café tostado y gris piedra con terminación festoneada.',
      'Mezcla fina de lana de alpaca (60%) y oveja seleccionada (40%) tejida a crochet',
      '240 cm x 220 cm (Queen)',
      'Paleta inspirada en los atardeceres de la cordillera y las tonalidades naturales de la fibra camélida.',
      'La Paz - Altiplano',
      1450,
      2.7,
      0,
      1,
      21,
      '/images/artesania-11.jpg',
      catIds['Cubrecamas en Lana de Alpaca'],
      artesanoId,
    ],
    [
      'Cubrecama Mosaico Floral Multicolor (Lana de Alpaca)',
      'Obra de colección compuesta por más de 100 cuadros florales en tonos vibrantes unidos sobre una retícula azul índigo en lana de alpaca.',
      'Lana de alpaca seleccionada teñida artesanalmente y tejida a mano en cuadros florales',
      '245 cm x 225 cm (Queen / King)',
      'Cada cuadro simboliza la diversidad cromática y floral de las regiones de Bolivia.',
      'La Paz - Altiplano',
      1750,
      2.9,
      1,
      1,
      25,
      '/images/artesania-12.jpg',
      catIds['Cubrecamas en Lana de Alpaca'],
      artesanoId,
    ],
    [
      'Juego Cubrecama Marfil Real con Almohadones (100% Alpaca)',
      'Pieza maestra en tono marfil natural tejida en finos calados de crochet con franjas de rosetones andinos policromados, acompañada de dos almohadones rectangulares a juego.',
      '100% fibra natural de alpaca boliviana tono marfil e hilos policromados en rosetones',
      'Cubrecama 250 cm x 235 cm + 2 Almohadones 65 cm x 40 cm',
      'Máxima expresión del tejido manual de herencia familiar: abrigo ligero, suavidad superior y distinción boliviana.',
      'La Paz - Altiplano',
      2000,
      3.1,
      0,
      1,
      28,
      '/images/artesania-13.jpg',
      catIds['Cubrecamas en Lana de Alpaca'],
      artesanoId,
    ],
  ];

  const artesaniaIds = [];
  for (const item of artesaniasSeed) {
    const res = insertArtesania.run(...item);
    artesaniaIds.push(Number(res.lastInsertRowid));
  }

  // 3 pedidos de muestra usando las piezas reales del taller de la Abuelita
  const insertPedido = db.prepare(`
    INSERT INTO pedidos (
      codigo_rastreo, cliente_id, tipo_pedido, estado_fabricacion, estado_envio,
      tipo_envio, destino, direccion_envio, subtotal, costo_envio, total,
      dias_elaboracion_estimados, fecha_estimada_entrega, metodo_pago, referencia_pago,
      estado_pago, notas_personalizacion
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertDetalle = db.prepare(`
    INSERT INTO detalle_pedidos (
      pedido_id, artesania_id, artesano_id, cantidad, precio_unitario, es_bajo_demanda, dias_elaboracion, estado_pieza
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertEvento = db.prepare(`
    INSERT INTO seguimiento_eventos (pedido_id, estado, ubicacion, descripcion)
    VALUES (?, ?, ?, ?)
  `);

  const insertNotif = db.prepare(`
    INSERT INTO notificaciones_taller (artesano_id, pedido_id, mensaje, leida)
    VALUES (?, ?, ?, ?)
  `);

  // Pedido 1: Stock entregado (2 Almohadones Rayado Andino + 1 Almohadón Grande Pareja de Gatitos)
  const p1 = insertPedido.run(
    'ART-2026-1001',
    clienteId,
    'stock',
    'Terminado',
    'Entregado',
    'nacional',
    'La Paz',
    'Av. Arce 2450, Sopocachi, La Paz',
    380,
    25,
    405,
    0,
    '2026-11-28',
    'qr',
    'QR-BOL-908112',
    'Pagado',
    'Empaque regalo con tarjeta del Taller de la Abuelita'
  );
  const p1Id = Number(p1.lastInsertRowid);
  insertDetalle.run(p1Id, artesaniaIds[0], artesanoId, 2, 90, 0, 0, 'Terminado');
  insertDetalle.run(p1Id, artesaniaIds[4], artesanoId, 1, 200, 0, 0, 'Terminado');
  insertEvento.run(p1Id, 'Confirmado', 'La Paz - Taller Ancestral de la Abuelita', 'Pago por código QR verificado y piezas reservadas.');
  insertEvento.run(p1Id, 'En tránsito', 'Centro de Distribución La Paz', 'Paquete despachado por mensajería nacional.');
  insertEvento.run(p1Id, 'Entregado', 'Sopocachi, La Paz', 'Entregado conforme a la cliente.');

  // Pedido 2: Bajo demanda en tejido (Juego Cubrecama Marfil Real 100% Alpaca — Bs. 2000)
  const p2 = insertPedido.run(
    'ART-2026-1002',
    clienteId,
    'bajo_demanda',
    'En tallado',
    'En taller artesanal',
    'nacional',
    'Cochabamba',
    'Calle España 412, Cochabamba',
    2000,
    0,
    2000,
    30,
    '2026-12-30',
    'transferencia',
    'TRF-BNB-774521',
    'Pagado',
    'Rosetones en tonos cálidos ocre, carmín y marfil'
  );
  const p2Id = Number(p2.lastInsertRowid);
  insertDetalle.run(p2Id, artesaniaIds[12], artesanoId, 1, 2000, 1, 28, 'En tallado');
  insertEvento.run(p2Id, 'En preparación de material', 'La Paz - Taller Ancestral de la Abuelita', 'Selección de madejas 100% fibra natural de alpaca tono marfil.');
  insertEvento.run(p2Id, 'En tallado', 'La Paz - Taller Ancestral de la Abuelita', 'La Abuelita está tejiendo las franjas centrales y rosetones del cubrecama.');
  insertNotif.run(artesanoId, p2Id, 'Nuevo pedido bajo demanda ART-2026-1002: Juego Cubrecama Marfil Real 100% Alpaca (30 días est.).', 0);

  // Pedido 3: Internacional en tránsito (Cubrecama Azul Cobalto — Bs. 950)
  const p3 = insertPedido.run(
    'ART-2026-1003',
    clienteId,
    'stock',
    'Terminado',
    'En tránsito internacional',
    'internacional',
    'Sudamérica / Mercosur',
    'Av. Corrientes 1240, Buenos Aires, Argentina',
    950,
    342.5,
    1292.5,
    0,
    '2026-12-18',
    'tarjeta',
    'VISA-****-4242',
    'Pagado',
    'Empaque sellado protector contra humedad para envío internacional'
  );
  const p3Id = Number(p3.lastInsertRowid);
  insertDetalle.run(p3Id, artesaniaIds[9], artesanoId, 1, 950, 0, 0, 'Terminado');
  insertEvento.run(p3Id, 'Terminado', 'La Paz - Taller Ancestral de la Abuelita', 'Control de calidad, planchado al vapor y empaque artesanal completado.');
  insertEvento.run(p3Id, 'En tránsito internacional', 'Hub Aduanero Internacional Viru Viru', 'Envío internacional en ruta hacia Buenos Aires.');
  insertNotif.run(artesanoId, p3Id, 'Pedido internacional ART-2026-1003 despachado hacia Sudamérica / Mercosur.', 1);

  // Logs iniciales de acceso
  const insertLog = db.prepare(`
    INSERT INTO logs_acceso (usuario_id, usuario_nombre, usuario_email, ip, evento, browser, user_agent)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertLog.run(adminIdPrincipal, 'Quetzal Astetes Ossio', 'quetzal@artesanias.bo', '192.168.1.10', 'ingreso', 'Chrome 131', 'Mozilla/5.0 Chrome/131.0');
  insertLog.run(adminIdPrincipal, 'Quetzal Astetes Ossio', 'quetzal@artesanias.bo', '192.168.1.10', 'salida', 'Chrome 131', 'Mozilla/5.0 Chrome/131.0');
  insertLog.run(artesanoId, 'Abuelita', 'abuelita@artesanias.bo', '192.168.1.22', 'ingreso', 'Firefox 132', 'Mozilla/5.0 Firefox/132.0');
  insertLog.run(clienteId, 'Sofía Morales', 'cliente@artesanias.bo', '190.181.14.5', 'ingreso', 'Chrome Mobile', 'Mozilla/5.0 Android Chrome/131.0');
}

module.exports = {
  seedDatabase,
  CUENTAS_ADMIN_PRECONFIGURADAS,
  CUENTA_ARTESANO_PRECONFIGURADA,
};
