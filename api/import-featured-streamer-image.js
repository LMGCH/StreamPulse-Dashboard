
import { randomUUID } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import https from 'node:https';

import ipaddr from 'ipaddr.js';

import { sanitizeImage } from './lib/image-sanitizer.js';

import {
  getAdminSessionToken,
  isValidAdminSession,
  isAllowedAdminOrigin,
} from './lib/admin-auth.js';

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_URL_LENGTH = 2048;
const DOWNLOAD_TIMEOUT_MS = 8000;
const DNS_TIMEOUT_MS = 3000;
const UPLOAD_TIMEOUT_MS = 10000;

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function sendJson(res, status, data) {
  return res.status(status).json(data);
}


function getImportErrorResponse(error) {
  const message = error?.message || '';

  const errors = {
    'Dominio no permitido.': {
      status: 400,
      error: 'El dominio o la dirección no están permitidos.',
    },
    'IP no pública.': {
      status: 400,
      error: 'El dominio o la dirección no están permitidos.',
    },
    'El dominio no apunta exclusivamente a IP públicas.': {
      status: 400,
      error: 'No se ha podido verificar la dirección de la imagen.',
    },
    'Tiempo DNS agotado.': {
      status: 504,
      error: 'La verificación del dominio ha tardado demasiado.',
    },
    'Respuesta HTTP no válida.': {
      status: 502,
      error: 'El servidor de imágenes no ha respondido correctamente.',
    },
    'Redirección no permitida.': {
      status: 400,
      error: 'La dirección proporcionada no puede redirigir a otra página.',
    },
    'Tipo de contenido no permitido.': {
      status: 400,
      error: 'La imagen debe estar en formato JPEG, PNG o WebP.',
    },
    'Longitud HTTP no válida.': {
      status: 502,
      error: 'El servidor de imágenes ha proporcionado una respuesta no válida.',
    },
    'Imagen demasiado grande.': {
      status: 400,
      error: 'La imagen supera el tamaño permitido.',
    },
    'Imagen vacía.': {
      status: 400,
      error: 'La imagen descargada está vacía.',
    },
    'Descarga incompleta.': {
      status: 502,
      error: 'No se ha podido descargar la imagen completa.',
    },
    'Tiempo de descarga agotado.': {
      status: 504,
      error: 'La descarga ha tardado demasiado.',
    },
    'Conexión inactiva.': {
      status: 504,
      error: 'La conexión con el servidor de imágenes ha expirado.',
    },
    'Imagen vacía o inválida.': {
      status: 400,
      error: 'El archivo recibido no es una imagen válida.',
    },
    'Formato o dimensiones no permitidos.': {
      status: 400,
      error: 'El formato o las dimensiones de la imagen no están permitidos.',
    },
    SANITIZED_IMAGE_TOO_LARGE: {
      status: 400,
      error: 'La imagen supera el tamaño permitido después del procesamiento.',
    },
  };

  return Object.hasOwn(errors, message) ? errors[message] : {
    status: 500,
    error: 'Se ha producido un error interno al importar la imagen.',
  };
}


function getSupabaseConfig() {
  const value = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!value || !key) return null;

  try {
    const parsed = new URL(value);

    if (
      parsed.protocol !== 'https:' ||
      parsed.port ||
      parsed.username ||
      parsed.password ||
      parsed.pathname !== '/' ||
      parsed.search ||
      parsed.hash
    ) {
      return null;
    }

    return { url: parsed.origin, key };
  } catch {
    return null;
  }
}

/*
 * Acepta únicamente direcciones clasificadas como unicast
 * por ipaddr.js. Se aplica a todas las respuestas DNS.
 */
function isPublicIP(value) {
  try {
    const address = ipaddr.parse(value);
    return address.range() === 'unicast';
  } catch {
    return false;
  }
}

function normalizeHostname(value) {
  return value
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '')
    .toLowerCase();
}

async function resolvePublicAddress(hostname) {
  const host = normalizeHostname(hostname);

  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.test') ||
    host.endsWith('.invalid')
  ) {
    throw new Error('Dominio no permitido.');
  }

  if (isIP(host)) {
    if (!isPublicIP(host)) {
      throw new Error('IP no pública.');
    }

    return host;
  }

  let timer;

  try {
    const records = await Promise.race([
      lookup(host, { all: true, verbatim: true }),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Tiempo DNS agotado.')),
          DNS_TIMEOUT_MS
        );
      }),
    ]);

    if (
      !records.length ||
      records.some(({ address }) => !isPublicIP(address))
    ) {
      throw new Error('El dominio no apunta exclusivamente a IP públicas.');
    }

    return records[0].address;
  } finally {
    clearTimeout(timer);
  }
}

function downloadImage(url, pinnedIP) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let total = 0;
    const chunks = [];

    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);

      if (error) reject(error);
      else resolve(result);
    };

    const hostname = normalizeHostname(url.hostname);
    const family = isIP(pinnedIP);

    const options = {
      method: 'GET',
      agent: false,
      headers: {
        Accept: 'image/jpeg,image/png,image/webp',
        'User-Agent': 'StreamPulse-ImageImporter/1.0',
      },
      lookup: (_host, lookupOptions, callback) => {
        if (lookupOptions?.all) {
          callback(null, [{ address: pinnedIP, family }]);
        } else {
          callback(null, pinnedIP, family);
        }
      },
    };

    // No enviar SNI cuando el destino es una dirección IP literal.
    if (!isIP(hostname)) {
      options.servername = hostname;
    }

    const request = https.request(url, options, (response) => {
      if (response.statusCode !== 200) {
        response.destroy();
        finish(new Error('Respuesta HTTP no válida.'));
        return;
      }

      // No se siguen redirecciones.
      if (response.headers.location) {
        response.destroy();
        finish(new Error('Redirección no permitida.'));
        return;
      }

      const declaredType = String(
        response.headers['content-type'] || ''
      )
        .split(';')[0]
        .trim()
        .toLowerCase();

      if (!ALLOWED_TYPES.has(declaredType)) {
        response.destroy();
        finish(new Error('Tipo de contenido no permitido.'));
        return;
      }

      const rawLength = response.headers['content-length'];

      if (rawLength !== undefined) {
        if (!/^\d+$/.test(String(rawLength))) {
          response.destroy();
          finish(new Error('Longitud HTTP no válida.'));
          return;
        }

        if (Number(rawLength) > MAX_BYTES) {
          response.destroy();
          finish(new Error('Imagen demasiado grande.'));
          return;
        }
      }

      response.on('data', (chunk) => {
        if (settled) return;

        total += chunk.length;

        if (total > MAX_BYTES) {
          response.destroy();
          request.destroy();
          finish(new Error('Imagen demasiado grande.'));
          return;
        }

        chunks.push(chunk);
      });

      response.on('end', () => {
        if (total === 0) {
          finish(new Error('Imagen vacía.'));
          return;
        }

        finish(null, Buffer.concat(chunks, total));
      });

      response.on('aborted', () => {
        finish(new Error('Descarga incompleta.'));
      });

      response.on('error', (error) => finish(error));
    });

    // Límite total, no solamente de inactividad del socket.
    const deadline = setTimeout(() => {
      request.destroy(new Error('Tiempo de descarga agotado.'));
      finish(new Error('Tiempo de descarga agotado.'));
    }, DOWNLOAD_TIMEOUT_MS);

    request.setTimeout(DOWNLOAD_TIMEOUT_MS, () => {
      request.destroy(new Error('Conexión inactiva.'));
    });

    request.on('error', (error) => finish(error));
    request.end();
  });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, {
      error: 'Método no permitido.',
    });
  }

  if (!isAllowedAdminOrigin(req)) {
    return sendJson(res, 403, {
      error: 'Origen no permitido.',
    });
  }

  const token = getAdminSessionToken(req);

  if (!token || !isValidAdminSession(token)) {
    return sendJson(res, 401, {
      error: 'La sesión del administrador no es válida.',
    });
  }

  try {
    let body = req.body;

    if (typeof body === 'string') {
      if (Buffer.byteLength(body, 'utf8') > MAX_URL_LENGTH + 100) {
        return sendJson(res, 413, {
          error: 'La petición es demasiado grande.',
        });
      }

      try {
        body = JSON.parse(body);
      } catch {
        return sendJson(res, 400, {
          error: 'La petición no contiene JSON válido.',
        });
      }
    }

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      Object.keys(body).length !== 1 ||
      typeof body.url !== 'string' ||
      !body.url.trim() ||
      body.url.length > MAX_URL_LENGTH
    ) {
      return sendJson(res, 400, {
        error: 'Indica una única URL de imagen válida.',
      });
    }

    let imageUrl;

    try {
      imageUrl = new URL(body.url);
    } catch {
      return sendJson(res, 400, {
        error: 'La URL no es válida.',
      });
    }

    if (
      imageUrl.protocol !== 'https:' ||
      imageUrl.username ||
      imageUrl.password ||
      imageUrl.port ||
      imageUrl.hash
    ) {
      return sendJson(res, 400, {
        error: 'Utiliza HTTPS sin credenciales, puerto ni fragmento.',
      });
    }

    const pinnedIP = await resolvePublicAddress(imageUrl.hostname);
    const downloaded = await downloadImage(imageUrl, pinnedIP);
    const sanitized = await sanitizeImage(downloaded);
    const config = getSupabaseConfig();

    if (!config) {
      return sendJson(res, 500, {
        error: 'El almacenamiento no está configurado correctamente.',
      });
    }

    const path = `${randomUUID()}.${sanitized.extension}`;

    const uploadResponse = await fetch(
      `${config.url}/storage/v1/object/streamer-images/${path}`,
      {
        method: 'POST',
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          'Content-Type': sanitized.contentType,
          'x-upsert': 'false',
        },
        body: sanitized.buffer,
        signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
      }
    );

    if (!uploadResponse.ok) {
      console.error(
        'Supabase rechazó el almacenamiento:',
        uploadResponse.status
      );

      return sendJson(res, 502, {
        error: 'No se ha podido guardar la imagen.',
      });
    }

    return sendJson(res, 200, {
      imported: true,
      path,
      contentType: sanitized.contentType,
      size: sanitized.buffer.length,
    });
    
  } catch (error) {
    console.error(
      'Error en la importación de imagen:',
      error
    );

    const result = getImportErrorResponse(error);

    return sendJson(res, result.status, {
      error: result.error,
    });
  }
}
