
import {
  getAdminSessionToken,
  isValidAdminSession,
  isAllowedAdminOrigin,
} from './admin-auth.js';

import {
  getTwitchConfig,
  getAppAccessToken,
} from './twitch.js';

const HELIX_URL = 'https://api.twitch.tv/helix';
const REQUEST_TIMEOUT = 8000;

function sendJson(res, status, data) {
  return res.status(status).json(data);
}

async function fetchHelixData(endpoint, headers, optional = false) {
  const response = await fetch(`${HELIX_URL}/${endpoint}`, {
    headers,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });

  if (optional && response.status === 404) {
    return [];
  }

  if (!response.ok) {
    throw new Error('No se pudieron consultar los datos de Twitch.');
  }

  const result = await response.json();

  if (!Array.isArray(result.data)) {
    throw new Error('La respuesta de Twitch no tiene el formato esperado.');
  }

  return result.data;
}

function normalizeVideo(video) {
  if (
    !video ||
    typeof video.title !== 'string' ||
    !video.title.trim()
  ) {
    return null;
  }

  const viewCount = Number(video.view_count);
  const publishedAt = Date.parse(video.created_at);

  let url;

  try {
    url = new URL(video.url);

    if (url.protocol !== 'https:') {
      return null;
    }
  } catch {
    return null;
  }

  if (
    !Number.isSafeInteger(viewCount) ||
    viewCount < 0 ||
    !Number.isFinite(publishedAt)
  ) {
    return null;
  }

  return {
    title: video.title.trim(),
    viewCount,
    publishedAt: new Date(publishedAt).toISOString(),
    duration:
      typeof video.duration === 'string'
        ? video.duration
        : null,
    url: url.toString(),
  };
}

async function getCategoryRank(stream, userId, headers) {
  if (!stream.game_id || !stream.language) {
    return {
      categoryRank: null,
      categoryRankSampleSize: null,
    };
  }

  try {
    const params = new URLSearchParams({
      game_id: stream.game_id,
      language: stream.language,
      first: '100',
    });

    const streams = await fetchHelixData(
      `streams?${params.toString()}`,
      headers,
      true
    );

    const position = streams.findIndex(
      (item) => item.user_id === userId
    );

    return {
      categoryRank: position >= 0 ? position + 1 : null,
      categoryRankSampleSize: streams.length,
    };
  } catch {
    return {
      categoryRank: null,
      categoryRankSampleSize: null,
    };
  }
}

async function getFeaturedStreamer(id) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    throw new Error('La configuración de Supabase no está disponible.');
  }

  const params = new URLSearchParams({
    select: [
      'id',
      'twitch_login',
      'display_name',
      'consent_confirmed',
      'status',
    ].join(','),
    id: `eq.${id}`,
    consent_confirmed: 'eq.true',
    status: 'in.(scheduled,published,archived)',
  });

  const response = await fetch(
    `${supabaseUrl}/rest/v1/featured_streamer?${params.toString()}`,
    {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    }
  );

  if (!response.ok) {
    throw new Error('No se pudo consultar la ficha del streamer.');
  }

  const rows = await response.json();

  if (!Array.isArray(rows) || rows.length !== 1) {
    return null;
  }

  return rows[0];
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
      error: 'Origen no autorizado.',
    });
  }

  const sessionToken = getAdminSessionToken(req);

  if (!isValidAdminSession(sessionToken)) {
    return sendJson(res, 401, {
      error: 'Sesión administrativa no válida.',
    });
  }

  try {
    const id = Number(req.body?.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return sendJson(res, 400, {
        error: 'Identificador de ficha no válido.',
      });
    }

    const streamer = await getFeaturedStreamer(id);

    if (!streamer) {
      return sendJson(res, 404, {
        error: 'No se encontró una ficha autorizada del streamer.',
      });
    }

    const twitchLogin = streamer.twitch_login;

    if (
      typeof twitchLogin !== 'string' ||
      !/^[a-z0-9_]{1,25}$/i.test(twitchLogin)
    ) {
      return sendJson(res, 422, {
        error: 'El canal Twitch guardado no es válido.',
      });
    }

    const config = getTwitchConfig();

    if (!config) {
      throw new Error('La configuración de Twitch no está disponible.');
    }

    const accessToken = await getAppAccessToken(config);

    const headers = {
      'Client-Id': config.clientId,
      Authorization: `Bearer ${accessToken}`,
    };

    const userParams = new URLSearchParams({
      login: twitchLogin,
    });

    const users = await fetchHelixData(
      `users?${userParams.toString()}`,
      headers
    );

    const user = users[0];

    if (!user || user.login.toLowerCase() !== twitchLogin.toLowerCase()) {
      return sendJson(res, 404, {
        error: 'Twitch no ha podido verificar el canal guardado.',
      });
    }

    const [streams, videos] = await Promise.all([
      fetchHelixData(
        `streams?user_id=${encodeURIComponent(user.id)}`,
        headers,
        true
      ),
      fetchHelixData(
        `videos?user_id=${encodeURIComponent(user.id)}&first=5&sort=time&type=archive`,
        headers,
        true
      ),
    ]);

    const stream = streams[0] || null;

    const normalizedVideos = videos
      .map(normalizeVideo)
      .filter(Boolean);

    const mostViewedVideo = normalizedVideos.reduce(
      (best, video) =>
        !best || video.viewCount > best.viewCount
          ? video
          : best,
      null
    );

    const categoryRank = stream
      ? await getCategoryRank(stream, user.id, headers)
      : {
          categoryRank: null,
          categoryRankSampleSize: null,
        };

    const data = {
      user: {
        id: user.id,
        login: user.login,
        displayName: user.display_name,
        avatar: user.profile_image_url,
        description: user.description || '',
        broadcasterType: user.broadcaster_type || '',
      },
      isLive: Boolean(stream),
      live: stream
        ? {
            title: stream.title,
            gameName: stream.game_name,
            viewers: stream.viewer_count,
            startedAt: stream.started_at,
            ...categoryRank,
          }
        : null,
      recentVideos: {
        count: normalizedVideos.length,
        mostViewed: mostViewedVideo,
      },
      capturedAt: new Date().toISOString(),
    };

    return sendJson(res, 200, {
      status: 'ok',
      data,
    });
  } catch (error) {
    console.error(
      '[featured-streamer-pulse-card]',
      error.message
    );

    return sendJson(res, 500, {
      error: 'No se pudo generar la información de la Pulse Card.',
    });
  }
}
