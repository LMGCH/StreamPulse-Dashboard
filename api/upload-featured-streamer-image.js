
import { randomUUID } from 'node:crypto';

import {
  getAdminSessionToken,
  isValidAdminSession,
  isAllowedAdminOrigin,
} from './lib/admin-auth.js';

import { sanitizeImage } from './lib/image-sanitizer.js';

const MAX_INPUT_BYTES = 4 * 1024 * 1024;
const UPLOAD_TIMEOUT_MS = 10000;

function sendJson(res, status, data) {
  return res.status(status).json(data);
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
    const input = req.body;

    if (!Buffer.isBuffer(input) || input.length === 0) {
      return sendJson(res, 400, {
        error: 'No se ha recibido ningún archivo de imagen válido.',
      });
    }

    if (input.length > MAX_INPUT_BYTES) {
      return sendJson(res, 413, {
        error: 'La imagen no puede superar los 4 MiB.',
      });
    }

    const sanitized = await sanitizeImage(input);
    const config = getSupabaseConfig();

    if (!config) {
      return sendJson(res, 500, {
        error: 'El almacenamiento no está configurado en el servidor.',
      });
    }

    const path = `${randomUUID()}.${sanitized.extension}`;

    const response = await fetch(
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

    if (!response.ok) {
      console.error(
        'Supabase rechazó la subida de imagen:',
        response.status
      );

      return sendJson(res, 502, {
        error: 'No se ha podido guardar la imagen.',
      });
    }

    return sendJson(res, 200, {
      path,
      contentType: sanitized.contentType,
      size: sanitized.buffer.length,
    });
  } catch (error) {
    console.error(
      'Error al procesar la subida de imagen:',
      error.message
    );

    return sendJson(res, 400, {
      error: 'No se ha podido procesar la imagen. Comprueba el archivo y vuelve a intentarlo.',
    });
  }
}
