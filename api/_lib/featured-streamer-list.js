
import {
  getAdminSessionToken,
  isValidAdminSession,
  isAllowedAdminOrigin,
} from './admin-auth.js';

const PAGE_SIZE = 1000;
const QUERY_TIMEOUT_MS = 10000;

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

async function getFeaturedStreamers(config) {
  const url = new URL(
    `${config.url}/rest/v1/featured_streamer`
  );

  url.searchParams.set(
    'select',
    'id,display_name,twitch_login,start_date,end_date,status'
  );
  url.searchParams.set(
    'status',
    'in.(scheduled,published)'
  );
  url.searchParams.set(
    'consent_confirmed',
    'eq.true'
  );
  url.searchParams.set(
    'order',
    'start_date.asc,id.asc'
  );

  const streamers = [];
  let offset = 0;

  while (true) {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        'Range-Unit': 'items',
        Range: `${offset}-${offset + PAGE_SIZE - 1}`,
      },
      signal: AbortSignal.timeout(QUERY_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.error(
        'No se pudieron consultar las fichas destacadas:',
        response.status
      );

      throw new Error('No se pudo consultar el listado.');
    }

    const rows = await response.json();

    if (!Array.isArray(rows)) {
      throw new Error('Respuesta no válida de Supabase.');
    }

    for (const row of rows) {
      if (
        !Number.isSafeInteger(row.id) ||
        row.id <= 0 ||
        typeof row.display_name !== 'string' ||
        typeof row.twitch_login !== 'string' ||
        !['scheduled', 'published'].includes(row.status)
      ) {
        throw new Error('Supabase devolvió una ficha no válida.');
      }

      streamers.push({
        id: row.id,
        displayName: row.display_name,
        twitchLogin: row.twitch_login,
        startDate: row.start_date,
        endDate: row.end_date,
        status: row.status,
      });
    }

    if (rows.length < PAGE_SIZE) {
      break;
    }

    offset += PAGE_SIZE;
  }

  return streamers;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');

    return sendJson(res, 405, {
      error: 'Método no permitido.',
    });
  }

  const requestOrigin = req.headers?.origin;
  const referer = req.headers?.referer;

  let originAllowed = false;

  if (requestOrigin) {
    originAllowed = isAllowedAdminOrigin(req);
  } else if (referer) {
    try {
      const refererOrigin = new URL(referer).origin;

      const allowedOrigins = (
        process.env.STREAMPULSE_ADMIN_ALLOWED_ORIGINS ?? ''
      )
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

      originAllowed = allowedOrigins.includes(refererOrigin);
    } catch {
      originAllowed = false;
    }
  }

  if (!originAllowed) {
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
    const config = getSupabaseConfig();

    if (!config) {
      return sendJson(res, 500, {
        error: 'Supabase no está configurado correctamente.',
      });
    }

    const streamers = await getFeaturedStreamers(config);

    return sendJson(res, 200, {
      success: true,
      streamers,
    });
  } catch (error) {
    console.error(
      'Error en featured-streamer-list:',
      error.message
    );

    return sendJson(res, 502, {
      error: 'No se ha podido recuperar el listado de fichas.',
    });
  }
}
