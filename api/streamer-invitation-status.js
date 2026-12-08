
import {
  getAdminSessionToken,
  isValidAdminSession,
} from './_lib/admin-auth.js';

function sendJson(res, status, data) {
  return res.status(status).json(data);
}

function isAllowedInvitationStatusOrigin(req) {
  const allowedOrigins = (
    process.env.STREAMPULSE_ADMIN_ALLOWED_ORIGINS ?? ''
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (allowedOrigins.length === 0) {
    return false;
  }

  const requestOrigin = req.headers?.origin;

  if (requestOrigin) {
    return allowedOrigins.includes(requestOrigin);
  }

  const referer = req.headers?.referer;

  if (!referer) {
    return false;
  }

  try {
    const refererUrl = new URL(referer);

    if (refererUrl.username || refererUrl.password) {
      return false;
    }

    return allowedOrigins.includes(refererUrl.origin);
  } catch {
    return false;
  }
}

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error('Falta configurar Supabase.');
  }

  const parsed = new URL(url);

  if (
    parsed.protocol !== 'https:' ||
    parsed.username ||
    parsed.password ||
    parsed.port ||
    parsed.pathname !== '/' ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error('La configuración de Supabase no es válida.');
  }

  return { url: parsed.origin, key };
}

async function fetchSupabase(config, table, params) {
  const url = new URL(`${config.url}/rest/v1/${table}`);
  url.search = params.toString();

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Error consultando ${table}: ${response.status}`);
  }

  return response.json();
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, {
      error: 'Método no permitido.',
    });
  }

  if (!isAllowedInvitationStatusOrigin(req)) {
    return sendJson(res, 403, {
      error: 'Origen no permitido.',
    });
  }

  try {
    const token = getAdminSessionToken(req);

    if (!token || !(await isValidAdminSession(token))) {
      return sendJson(res, 401, {
        error: 'Sesión administrativa no válida.',
      });
    }

    const requestUrl = new URL(
      req.url,
      'http://localhost'
    );

    const twitchLogin = (
      requestUrl.searchParams.get('twitch_login') || ''
    ).trim().toLowerCase();

    if (!/^[a-z0-9_]{1,25}$/.test(twitchLogin)) {
      return sendJson(res, 400, {
        error: 'El canal de Twitch no es válido.',
      });
    }

    const config = getSupabaseConfig();

    const invitationParams = new URLSearchParams({
      select: 'request_id,twitch_login,status,failed_attempts,sent_at,expires_at,created_at',
      twitch_login: `eq.${twitchLogin}`,
      order: 'created_at.desc',
      limit: '1',
    });

    const editorialParams = new URLSearchParams({
      select: 'status,start_date,end_date',
      twitch_login: `eq.${twitchLogin}`,
      order: 'start_date.desc',
      limit: '1000',
    });

    const [invitations, editorialRecords] = await Promise.all([
      fetchSupabase(
        config,
        'streamer_invitations',
        invitationParams
      ),
      fetchSupabase(
        config,
        'featured_streamer',
        editorialParams
      ),
    ]);

    const invitation = invitations[0] || null;

    const editorial = {
      latest: editorialRecords[0] || null,
      has_published_history: editorialRecords.some(
        (record) =>
          record.status === 'published' ||
          record.status === 'archived'
      ),
      scheduled: editorialRecords.some(
        (record) => record.status === 'scheduled'
      ),
    };

    let channelStatus = 'new';

    if (invitation?.status === 'revoked') {
      channelStatus = 'revoked';
    } else if (editorial.has_published_history) {
      channelStatus = 'published';
    } else if (invitation?.status === 'completed') {
      channelStatus = 'completed';
    } else if (invitation?.status === 'sent') {
      channelStatus = 'sent';
    } else if (invitation?.status === 'expired') {
      channelStatus = 'expired';
    }

    return sendJson(res, 200, {
      twitch_login: twitchLogin,
      channel_status: channelStatus,
      invitation,
      editorial,
    });
  } catch (error) {
    console.error(
      '[streamer-invitation-status]',
      error?.message || error
    );

    return sendJson(res, 500, {
      error: 'No se pudo consultar el estado del canal.',
    });
  }
}
