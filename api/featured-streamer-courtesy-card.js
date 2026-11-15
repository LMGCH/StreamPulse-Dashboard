
import {
  getAdminSessionToken,
  isValidAdminSession,
  isAllowedAdminOrigin,
} from './lib/admin-auth.js';

const MAX_BODY_BYTES = 2048;

const ALLOWED_IMAGE_PATH =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

function sendJson(res, status, data) {
  return res.status(status).json(data);
}

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  return url && key ? { url, key } : null;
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
      if (Buffer.byteLength(body, 'utf8') > MAX_BODY_BYTES) {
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

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return sendJson(res, 400, {
        error: 'Datos no válidos.',
      });
    }

    const id = Number(body.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return sendJson(res, 400, {
        error: 'El identificador de la ficha no es válido.',
      });
    }

    const config = getSupabaseConfig();

    if (!config) {
      return sendJson(res, 500, {
        error: 'Supabase no está configurado en el servidor.',
      });
    }

    const queryUrl = new URL(
      `${config.url}/rest/v1/featured_streamer`
    );

    queryUrl.searchParams.set(
      'select',
      'id,twitch_login,display_name,channel_url,profile_image_url,main_image_url,description,start_date,end_date,status,consent_confirmed'
    );
    queryUrl.searchParams.set('id', `eq.${id}`);
    queryUrl.searchParams.set(
      'status',
      'in.(scheduled,published,archived)'
    );
    queryUrl.searchParams.set('consent_confirmed', 'eq.true');
    queryUrl.searchParams.set('limit', '2');

    const response = await fetch(queryUrl, {
      method: 'GET',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      console.error(
        'Error recuperando la ficha para el PDF de cortesía:',
        response.status
      );

      return sendJson(res, 502, {
        error: 'No se ha podido recuperar la ficha guardada.',
      });
    }

    const rows = await response.json();

    if (!Array.isArray(rows) || rows.length !== 1) {
      return sendJson(res, 404, {
        error: 'No se ha encontrado una ficha válida con ese identificador.',
      });
    }

    const record = rows[0];

    if (
      typeof record.main_image_url !== 'string' ||
      !ALLOWED_IMAGE_PATH.test(record.main_image_url)
    ) {
      return sendJson(res, 422, {
        error: 'La imagen de la ficha no tiene una ruta válida.',
      });
    }

    const imagePath = record.main_image_url
      .split('/')
      .map(encodeURIComponent)
      .join('/');

    const signResponse = await fetch(
      `${config.url}/storage/v1/object/sign/streamer-images/${imagePath}`,
      {
        method: 'POST',
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          expiresIn: 600,
        }),
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!signResponse.ok) {
      console.error(
        'No se pudo generar la URL temporal de la imagen de cortesía:',
        signResponse.status
      );

      return sendJson(res, 502, {
        error: 'No se ha podido recuperar la imagen de la ficha.',
      });
    }

    const signedData = await signResponse.json();

    if (
      typeof signedData.signedURL !== 'string' ||
      !signedData.signedURL.startsWith('/')
    ) {
      return sendJson(res, 502, {
        error: 'Supabase no ha devuelto una URL de imagen válida.',
      });
    }

    return sendJson(res, 200, {
      streamer: {
        id: record.id,
        displayName: record.display_name,
        twitchLogin: record.twitch_login,
        channelUrl: record.channel_url,
        profileImageUrl: record.profile_image_url,
        imageUrl: `${config.url}/storage/v1${signedData.signedURL}`,
        description: record.description,
        startDate: record.start_date,
        endDate: record.end_date,
      },
    });
  } catch (error) {
    console.error(
      'Error en featured-streamer-courtesy-card:',
      error.message
    );

    return sendJson(res, 502, {
      error: 'No se ha podido recuperar la ficha para el PDF.',
    });
  }
}
