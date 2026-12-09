const TOKEN_KEY = 'artesanias_token';

/**
 * Obtiene el token JWT almacenado en localStorage.
 * @returns {string|null} Token JWT o null si no existe.
 */
export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

/**
 * Guarda o elimina el token JWT en localStorage.
 * @param {string|null|undefined} token Token JWT a persistir; si es nulo se elimina.
 */
export function setToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignorar errores de almacenamiento en entornos restringidos
  }
}

/**
 * Normaliza la ruta de API para aceptar tanto '/api/...' como '/...'.
 * @param {string} path Ruta solicitada.
 * @returns {string} Ruta lista para fetch.
 */
function buildApiUrl(path) {
  if (!path) return '/api';
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  if (path.startsWith('/api')) {
    return path;
  }
  return `/api${path.startsWith('/') ? '' : '/'}${path}`;
}

/**
 * Realiza una petición HTTP JSON contra la API del backend.
 * @param {string} path Ruta del endpoint.
 * @param {object} [options] Opciones de la petición.
 * @param {string} [options.method='GET'] Método HTTP.
 * @param {any} [options.body] Cuerpo de la petición (se serializa a JSON salvo FormData).
 * @param {boolean} [options.auth=true] Si debe adjuntar el header Authorization Bearer.
 * @returns {Promise<any>} Respuesta JSON parseada.
 */
export async function apiRequest(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  const token = auth ? getToken() : null;

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let payload;
  if (body !== undefined && body !== null) {
    if (body instanceof FormData) {
      payload = body;
    } else {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
  }

  const res = await fetch(buildApiUrl(path), {
    method,
    headers,
    body: payload,
    credentials: 'same-origin',
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const message =
      data.error || data.mensaje || data.message || `Error en la solicitud (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    err.data = {
      ...data,
      detalles: data.detalles ?? null,
      bloqueadoHasta: data.bloqueadoHasta ?? null,
      segundosRestantes: data.segundosRestantes ?? null,
    };
    throw err;
  }

  return data;
}

/**
 * Descarga un archivo PDF autenticado y dispara su descarga en el navegador.
 * @param {string} path Ruta del endpoint PDF.
 * @param {string} [nombreArchivo='reporte.pdf'] Nombre sugerido para el archivo.
 * @returns {Promise<void>}
 */
export async function descargarPdf(path, nombreArchivo = 'reporte.pdf') {
  const headers = {};
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(buildApiUrl(path), {
    method: 'GET',
    headers,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const err = new Error(data.error || data.mensaje || `No se pudo descargar el PDF (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nombreArchivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
