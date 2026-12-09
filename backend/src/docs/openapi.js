const swaggerUi = require('swagger-ui-express');
const { autenticarToken, autorizarRoles } = require('../middleware/auth.middleware');

/**
 * Especificación OpenAPI 3.0 completa para la API de Artesanías Online Bolivia.
 */
const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'API — Sistema Web para Tienda de Artesanías Online',
    version: '1.0.0',
    description:
      'API RESTful para catálogo artesanal con eliminación lógica, pedidos bajo demanda, cotización nacional/internacional, pagos (tarjeta, transferencia, QR SVG), seguimiento en tiempo real, panel del artesano, estadísticas, auditoría de accesos y reportes PDF.',
  },
  servers: [
    {
      url: '/api',
      description: 'Servidor principal API',
    },
  ],
  tags: [
    { name: 'Salud', description: 'Verificación del estado del servicio' },
    { name: 'Autenticación', description: 'Registro, CAPTCHA, login con bloqueo, recuperación y perfil' },
    { name: 'Artesanías', description: 'Catálogo artesanal y CRUD con eliminación lógica' },
    { name: 'Pedidos', description: 'Cotización, compras en stock/bajo demanda, pagos y rastreo' },
    { name: 'Taller', description: 'Panel del artesano, notificaciones y disponibilidad' },
    { name: 'Estadísticas', description: 'KPIs y métricas agregadas para gráficos' },
    { name: 'Reportes PDF', description: 'Descarga de reportes institucionales en formato PDF' },
    { name: 'Usuarios', description: 'Gestión administrativa de usuarios y roles' },
    { name: 'Logs', description: 'Auditoría de accesos al sistema' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          error: { type: 'string', example: 'Mensaje descriptivo del error' },
          detalles: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                campo: { type: 'string' },
                mensaje: { type: 'string' },
              },
            },
          },
        },
      },
      ArtesaniaInput: {
        type: 'object',
        required: [
          'nombre',
          'descripcion',
          'materiales',
          'dimensiones',
          'significado_cultural',
          'region',
          'precio',
          'peso_kg',
          'stock',
          'dias_elaboracion',
          'categoria_id',
        ],
        properties: {
          nombre: { type: 'string', example: 'Aguayo Ceremonial de Tarabuco' },
          descripcion: { type: 'string', example: 'Tejido polícromo de doble cara elaborado manualmente en telar tradicional.' },
          materiales: { type: 'string', example: 'Lana de oveja hilada a mano y tintes naturales' },
          dimensiones: { type: 'string', example: '115 cm x 110 cm' },
          significado_cultural: { type: 'string', example: 'Simboliza la memoria comunitaria yampara y la dualidad andina.' },
          region: { type: 'string', example: 'Chuquisaca - Tarabuco' },
          precio: { type: 'number', example: 480 },
          peso_kg: { type: 'number', example: 0.85 },
          stock: { type: 'integer', example: 4 },
          bajo_demanda: { type: 'boolean', example: true },
          dias_elaboracion: { type: 'integer', example: 14 },
          imagen_url: { type: 'string', example: '/images/artesania-1.jpg' },
          categoria_id: { type: 'integer', example: 1 },
        },
      },
      PedidoItemInput: {
        type: 'object',
        required: ['artesania_id', 'cantidad'],
        properties: {
          artesania_id: { type: 'integer', example: 1 },
          cantidad: { type: 'integer', example: 2 },
        },
      },
      CotizarPedidoInput: {
        type: 'object',
        required: ['items', 'tipo_envio', 'destino'],
        properties: {
          items: { type: 'array', items: { $ref: '#/components/schemas/PedidoItemInput' } },
          tipo_envio: { type: 'string', enum: ['nacional', 'internacional'], example: 'nacional' },
          destino: { type: 'string', example: 'La Paz' },
        },
      },
      CrearPedidoInput: {
        type: 'object',
        required: ['items', 'tipo_envio', 'destino', 'direccion_envio', 'metodo_pago', 'datos_pago'],
        properties: {
          items: { type: 'array', items: { $ref: '#/components/schemas/PedidoItemInput' } },
          tipo_envio: { type: 'string', enum: ['nacional', 'internacional'], example: 'nacional' },
          destino: { type: 'string', example: 'La Paz' },
          direccion_envio: { type: 'string', example: 'Av. Arce 2450, Sopocachi, La Paz' },
          metodo_pago: { type: 'string', enum: ['tarjeta', 'transferencia', 'qr'], example: 'qr' },
          datos_pago: {
            type: 'object',
            example: { confirmado: true, referencia: 'QR-BOL-123456' },
          },
          notas_personalizacion: { type: 'string', example: 'Incluir tarjeta cultural de regalo' },
        },
      },
      ActualizarEstadoPedidoInput: {
        type: 'object',
        properties: {
          estado_fabricacion: { type: 'string', example: 'En tallado' },
          estado_envio: { type: 'string', example: 'En taller artesanal' },
          ubicacion: { type: 'string', example: 'Oruro - Taller Ancestral' },
          descripcion: { type: 'string', example: 'Tallado de detalles principales completado.' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Salud'],
        summary: 'Verifica disponibilidad de la API',
        responses: {
          200: { description: 'Servicio operativo' },
        },
      },
    },
    '/auth/captcha': {
      get: {
        tags: ['Autenticación'],
        summary: 'Genera un CAPTCHA SVG',
        responses: { 200: { description: 'CAPTCHA generado con id y svg' } },
      },
    },
    '/auth/evaluar-contrasena': {
      post: {
        tags: ['Autenticación'],
        summary: 'Evalúa la fortaleza de una contraseña (débil, intermedio, fuerte)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['password'],
                properties: { password: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Resultado de fortaleza' } },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Autenticación'],
        summary: 'Registra un nuevo usuario cliente o artesano',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nombre', 'email', 'password'],
                properties: {
                  nombre: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                  rol: { type: 'string', enum: ['cliente', 'artesano'] },
                  taller_nombre: { type: 'string' },
                  dias_disponibilidad_extra: { type: 'integer' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Usuario registrado correctamente' },
          400: { description: 'Datos inválidos o contraseña débil' },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Autenticación'],
        summary: 'Inicia sesión validando CAPTCHA y bloqueo por 3 intentos fallidos',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password', 'captchaId', 'captchaTexto'],
                properties: {
                  email: { type: 'string' },
                  password: { type: 'string' },
                  captchaId: { type: 'string' },
                  captchaTexto: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Token JWT y datos del usuario' },
          401: { description: 'Credenciales inválidas' },
          423: { description: 'Cuenta bloqueada temporalmente' },
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Autenticación'],
        summary: 'Registra evento de salida en logs de acceso',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Salida registrada' } },
      },
    },
    '/auth/perfil': {
      get: {
        tags: ['Autenticación'],
        summary: 'Obtiene el perfil del usuario autenticado',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Perfil de usuario' } },
      },
    },
    '/auth/olvide-contrasena': {
      post: {
        tags: ['Autenticación'],
        summary: 'Genera token temporal de recuperación de contraseña',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: { email: { type: 'string', format: 'email' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Token/instrucciones generadas' } },
      },
    },
    '/auth/restablecer-contrasena': {
      post: {
        tags: ['Autenticación'],
        summary: 'Restablece la contraseña utilizando el token de recuperación',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['token', 'nuevaPassword'],
                properties: {
                  token: { type: 'string' },
                  nuevaPassword: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Contraseña restablecida' } },
      },
    },
    '/artesanias/categorias': {
      get: {
        tags: ['Artesanías'],
        summary: 'Lista las categorías activas del catálogo',
        responses: { 200: { description: 'Listado de categorías' } },
      },
    },
    '/artesanias': {
      get: {
        tags: ['Artesanías'],
        summary: 'Lista artesanías con filtros de búsqueda, categoría, stock, bajo demanda y eliminados',
        parameters: [
          { name: 'busqueda', in: 'query', schema: { type: 'string' } },
          { name: 'categoria_id', in: 'query', schema: { type: 'integer' } },
          { name: 'solo_stock', in: 'query', schema: { type: 'boolean' } },
          { name: 'bajo_demanda', in: 'query', schema: { type: 'boolean' } },
          { name: 'incluir_eliminados', in: 'query', schema: { type: 'boolean' } },
        ],
        responses: { 200: { description: 'Lista de artesanías' } },
      },
      post: {
        tags: ['Artesanías'],
        summary: 'Crea una nueva artesanía',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ArtesaniaInput' } },
          },
        },
        responses: {
          201: { description: 'Artesanía creada' },
          400: { description: 'Errores de validación' },
        },
      },
    },
    '/artesanias/{id}': {
      get: {
        tags: ['Artesanías'],
        summary: 'Obtiene detalle de una artesanía por ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: { description: 'Detalle de artesanía' },
          404: { description: 'No encontrada' },
        },
      },
      put: {
        tags: ['Artesanías'],
        summary: 'Actualiza una artesanía existente',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ArtesaniaInput' } },
          },
        },
        responses: { 200: { description: 'Artesanía actualizada' } },
      },
      delete: {
        tags: ['Artesanías'],
        summary: 'Elimina lógicamente una artesanía (soft delete)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Artesanía eliminada lógicamente' } },
      },
    },
    '/artesanias/{id}/restaurar': {
      patch: {
        tags: ['Artesanías'],
        summary: 'Restaura una artesanía eliminada lógicamente',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Artesanía restaurada' } },
      },
    },
    '/pedidos/cotizar': {
      post: {
        tags: ['Pedidos'],
        summary: 'Cotiza subtotal, costo de envío y tiempos estimados bajo demanda',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CotizarPedidoInput' } },
          },
        },
        responses: { 200: { description: 'Cotización calculada' } },
      },
    },
    '/pedidos/rastrear/{codigo}': {
      get: {
        tags: ['Pedidos'],
        summary: 'Rastrea públicamente un pedido mediante su código de rastreo',
        parameters: [{ name: 'codigo', in: 'path', required: true, schema: { type: 'string', example: 'ART-2026-1001' } }],
        responses: {
          200: { description: 'Estado e historial público del pedido' },
          404: { description: 'Código no encontrado' },
        },
      },
    },
    '/pedidos': {
      get: {
        tags: ['Pedidos'],
        summary: 'Lista los pedidos visibles según el rol del usuario',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Lista de pedidos' } },
      },
      post: {
        tags: ['Pedidos'],
        summary: 'Crea un nuevo pedido con pago y seguimiento inicial',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CrearPedidoInput' } },
          },
        },
        responses: { 201: { description: 'Pedido creado con QR si aplica' } },
      },
    },
    '/pedidos/{id}': {
      get: {
        tags: ['Pedidos'],
        summary: 'Obtiene detalle completo de un pedido por ID',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detalle del pedido' } },
      },
    },
    '/pedidos/{id}/estado': {
      patch: {
        tags: ['Pedidos'],
        summary: 'Actualiza el estado de fabricación/envío de un pedido y añade evento',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ActualizarEstadoPedidoInput' } },
          },
        },
        responses: { 200: { description: 'Estado actualizado' } },
      },
    },
    '/pedidos/{id}/cancelar': {
      patch: {
        tags: ['Pedidos'],
        summary: 'Cancela un pedido antes de su despacho o entrega, restaura stock y notifica talleres',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  motivo: { type: 'string', example: 'Cambio de preferencia del cliente' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Pedido cancelado correctamente' },
          400: { description: 'El pedido ya fue cancelado, despachado o entregado' },
          403: { description: 'Sin permisos para cancelar el pedido' },
        },
      },
    },
    '/taller/resumen': {
      get: {
        tags: ['Taller'],
        summary: 'Obtiene el resumen operativo del panel del artesano',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Resumen del taller' } },
      },
    },
    '/taller/notificaciones/{id}/leer': {
      patch: {
        tags: ['Taller'],
        summary: 'Marca una notificación del taller como leída',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Notificación marcada como leída' } },
      },
    },
    '/taller/disponibilidad': {
      patch: {
        tags: ['Taller'],
        summary: 'Actualiza días extra de elaboración y nombre del taller',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  dias_disponibilidad_extra: { type: 'integer', example: 3 },
                  taller_nombre: { type: 'string', example: 'Taller Ancestral Qhatu Bolivia' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Disponibilidad actualizada' } },
      },
    },
    '/estadisticas': {
      get: {
        tags: ['Estadísticas'],
        summary: 'Retorna KPIs y series agregadas para gráficos estadísticos',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Estadísticas generales' } },
      },
    },
    '/reportes/catalogo': {
      get: {
        tags: ['Reportes PDF'],
        summary: 'Descarga reporte PDF del catálogo activo',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Archivo application/pdf' } },
      },
    },
    '/reportes/pedidos': {
      get: {
        tags: ['Reportes PDF'],
        summary: 'Descarga reporte PDF de pedidos',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Archivo application/pdf' } },
      },
    },
    '/reportes/pedidos/{id}/comprobante': {
      get: {
        tags: ['Reportes PDF'],
        summary: 'Descarga comprobante PDF de un pedido específico',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Archivo application/pdf' } },
      },
    },
    '/reportes/logs': {
      get: {
        tags: ['Reportes PDF'],
        summary: 'Descarga reporte PDF de logs de acceso (solo admin)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Archivo application/pdf' } },
      },
    },
    '/usuarios': {
      get: {
        tags: ['Usuarios'],
        summary: 'Lista usuarios del sistema (solo admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'incluirEliminados', in: 'query', schema: { type: 'boolean' } }],
        responses: { 200: { description: 'Lista de usuarios' } },
      },
    },
    '/usuarios/{id}/rol': {
      patch: {
        tags: ['Usuarios'],
        summary: 'Cambia el rol de un usuario (solo admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Rol actualizado' } },
      },
    },
    '/usuarios/{id}': {
      delete: {
        tags: ['Usuarios'],
        summary: 'Elimina lógicamente un usuario (solo admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Usuario eliminado lógicamente' } },
      },
    },
    '/usuarios/{id}/restaurar': {
      patch: {
        tags: ['Usuarios'],
        summary: 'Restaura un usuario eliminado lógicamente (solo admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Usuario restaurado' } },
      },
    },
    '/logs': {
      get: {
        tags: ['Logs'],
        summary: 'Consulta registros de logs de acceso',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Lista de logs de acceso' } },
      },
    },
  },
};

/**
 * Genera el documento HTML para servir la documentación interactiva con Scalar
 * incluyendo un fallback visible hacia Swagger UI y el JSON OpenAPI.
 * @returns {string} HTML completo.
 */
function generarHtmlScalar() {
  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Artesanías Online API — Scalar</title>
    <style>
      body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #faf7f5; color: #1f2937; }
      .fallback-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 18px;
        background: #7c2d12;
        color: #fff;
        font-size: 14px;
      }
      .fallback-bar a {
        color: #fde68a;
        font-weight: 600;
        text-decoration: underline;
        margin-left: 12px;
      }
    </style>
  </head>
  <body>
    <div class="fallback-bar">
      <span><strong>Artesanías Online API</strong> — Referencia OpenAPI 3.0 (Scalar)</span>
      <div>
        <a href="/api/docs.json" target="_blank" rel="noopener">Ver OpenAPI JSON (/api/docs.json)</a>
        <a href="/api/docs" target="_blank" rel="noopener">Abrir Swagger UI (/api/docs)</a>
      </div>
    </div>
    <script id="api-reference" data-url="/api/docs.json"></script>
    <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
  </body>
</html>`;
}

/**
 * Monta los endpoints de documentación OpenAPI JSON, Swagger UI y Scalar en la aplicación Express.
 * Acceso restringido exclusivamente a usuarios con rol `admin`.
 * @param {import('express').Express} app Instancia de Express.
 */
function montarDocumentacionApi(app) {
  const soloAdmin = [autenticarToken, autorizarRoles('admin')];

  app.get('/api/docs.json', ...soloAdmin, (req, res) => {
    return res.status(200).json(openApiSpec);
  });

  app.use(
    '/api/docs',
    ...soloAdmin,
    swaggerUi.serve,
    swaggerUi.setup(openApiSpec, {
      customSiteTitle: 'Artesanías Online API — Swagger UI',
    })
  );

  app.get('/api/scalar', ...soloAdmin, (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(generarHtmlScalar());
  });
}

module.exports = {
  openApiSpec,
  montarDocumentacionApi,
};
