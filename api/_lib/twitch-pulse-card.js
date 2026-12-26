
import {
  getTwitchConfig,
  getAppAccessToken,
} from './twitch.js';

import {
  getPulseCardSessionToken,
  validatePulseCardSession,
  touchPulseCardSession,
  revokePulseCardSession,
  buildPulseCardSessionCookie,
  clearPulseCardSessionCookie,
} from './pulse-card-session.js';

import hasActivePulseCardBasicConsent
  from './pulse-card-consent-status.js';

async function fetchHelixData(
  endpoint,
  config,
  accessToken,
  options = {}
) {
  const response = await fetch(
    `https://api.twitch.tv/helix/${endpoint}`,
    {
      headers: {
        'Client-Id': config.clientId,
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(8000),
    }
  );

  if (response.status === 404 && options.notFoundIsEmpty) {
    return [];
  }

  if (!response.ok) {
    throw new Error(
      `TWITCH_HELIX_HTTP_${response.status}`
    );
  }

  const result = await response.json();

  if (
    !result ||
    typeof result !== 'object' ||
    !Array.isArray(result.data)
  ) {
    throw new Error('TWITCH_HELIX_INVALID_RESPONSE');
  }

  return result.data;
}

function isValidHttpsUrl(value) {
  if (typeof value !== 'string') {
    return false;
  }

  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeVideos(videos) {
  return videos.filter((video) => (
    video &&
    typeof video.title === 'string' &&
    Number.isSafeInteger(video.view_count) &&
    video.view_count >= 0 &&
    typeof video.created_at === 'string' &&
    Number.isFinite(Date.parse(video.created_at)) &&
    typeof video.duration === 'string' &&
    isValidHttpsUrl(video.url)
  ));
}

function getMostViewedVideo(videos) {
  if (videos.length === 0) {
    return null;
  }

  const selected = videos.reduce((best, current) => (
    !best || current.view_count > best.view_count
      ? current
      : best
  ), null);

  return {
    title: selected.title,
    viewCount: selected.view_count,
    publishedAt: selected.created_at,
    duration: selected.duration,
    url: selected.url,
  };
}

async function getCategoryRank(
  stream,
  twitchUserId,
  config,
  accessToken
) {
  if (
    !stream ||
    typeof stream.game_id !== 'string' ||
    !stream.game_id ||
    typeof stream.language !== 'string' ||
    !stream.language
  ) {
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

    const results = await fetchHelixData(
      `streams?${params.toString()}`,
      config,
      accessToken
    );

    const position = results.findIndex(
      (item) => item.user_id === twitchUserId
    );

    return {
      categoryRank: position >= 0 ? position + 1 : null,
      categoryRankSampleSize: results.length,
    };
  } catch (error) {
    console.error(
      'No se pudo calcular el contexto de categoría Pulse Card:',
      error?.message || 'UNKNOWN_ERROR'
    );

    return {
      categoryRank: null,
      categoryRankSampleSize: null,
    };
  }
}

function sendUnauthenticated(res) {
  clearPulseCardSessionCookie(res);

  return res.status(401).json({
    status: 'unauthenticated',
  });
}

export default async function handlePulseCardData(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'Método no permitido.',
    });
  }

  const sessionToken = getPulseCardSessionToken(req);

  if (!sessionToken) {
    return sendUnauthenticated(res);
  }

  try {
    const session = await validatePulseCardSession(
      sessionToken
    );

    if (
      !session ||
      typeof session.twitchUserId !== 'string' ||
      !/^[0-9]+$/.test(session.twitchUserId)
    ) {
      return sendUnauthenticated(res);
    }

    const consentActive =
      await hasActivePulseCardBasicConsent(
        session.twitchUserId
      );

    if (!consentActive) {
      await revokePulseCardSession(sessionToken);

      clearPulseCardSessionCookie(res);

      return res.status(403).json({
        status: 'consent_required',
      });
    }

    const expiresAt = await touchPulseCardSession(
      sessionToken
    );

    if (!expiresAt) {
      return sendUnauthenticated(res);
    }

    res.setHeader(
      'Set-Cookie',
      buildPulseCardSessionCookie(
        sessionToken,
        expiresAt
      )
    );

    const config = getTwitchConfig();

    if (!config) {
      throw new Error('TWITCH_CONFIG_MISSING');
    }

    const accessToken = await getAppAccessToken(config);

    const twitchUserId = session.twitchUserId;

    const userParams = new URLSearchParams({
      id: twitchUserId,
    });

    const streamParams = new URLSearchParams({
      user_id: twitchUserId,
    });

    const videoParams = new URLSearchParams({
      user_id: twitchUserId,
      first: '5',
      sort: 'time',
      type: 'archive',
    });

    const [
      users,
      streams,
      returnedVideos,
    ] = await Promise.all([
      fetchHelixData(
        `users?${userParams.toString()}`,
        config,
        accessToken
      ),
      fetchHelixData(
        `streams?${streamParams.toString()}`,
        config,
        accessToken
      ),
      fetchHelixData(
        `videos?${videoParams.toString()}`,
        config,
        accessToken,
        { notFoundIsEmpty: true }
      ),
    ]);

    const profile = users[0];

    if (
      !profile ||
      profile.id !== twitchUserId
    ) {
      throw new Error('PULSE_CARD_TWITCH_PROFILE_UNAVAILABLE');
    }

    const stream = streams.find(
      (item) => item.user_id === twitchUserId
    ) || null;

    const validVideos = normalizeVideos(returnedVideos);

    const categoryRank = await getCategoryRank(
      stream,
      twitchUserId,
      config,
      accessToken
    );

    const cardData = {
      user: {
        id: profile.id,
        login: profile.login,
        displayName: profile.display_name,
        avatar: profile.profile_image_url,
        description: profile.description,
        broadcasterType: profile.broadcaster_type,
      },

      isLive: Boolean(stream),

      live: stream
        ? {
            title: stream.title,
            gameName: stream.game_name,
            viewers: stream.viewer_count,
            startedAt: stream.started_at,
            categoryRank: categoryRank.categoryRank,
            categoryRankSampleSize:
              categoryRank.categoryRankSampleSize,
          }
        : null,

      recentVideos: {
        count: validVideos.length,
        mostViewed: getMostViewedVideo(validVideos),
      },

      capturedAt: new Date().toISOString(),
    };

    return res.status(200).json({
      status: 'ok',
      data: cardData,
    });
  } catch (error) {
    console.error(
      'Error al obtener datos de Pulse Card:',
      error?.message || 'UNKNOWN_ERROR'
    );

    return res.status(502).json({
      error: 'No se han podido consultar los datos de Twitch.',
    });
  }
}
