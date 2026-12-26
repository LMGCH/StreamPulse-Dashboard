
const BUCKET = 'pulse-card-promotions';
const MAX_SHOWCASE_CARDS = 12;
const SIGNED_URL_EXPIRES_SECONDS = 15 * 60;
const REQUEST_TIMEOUT_MS = 10000;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const VALID_THEMES = new Set([
  'pulse',
  'neon',
  'gold',
]);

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

    return {
      url: parsed.origin,
      key,
    };
  } catch {
    return null;
  }
}

function getSupabaseHeaders(key) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
  };
}

async function getActivePromotions(config) {
  const url = new URL(
    `${config.url}/rest/v1/pulse_card_promotions`
  );

  url.searchParams.set(
    'select',
    'promotion_id,twitch_user_id,showcase_position,theme,image_object_path'
  );

  url.searchParams.set('status', 'eq.active');
  url.searchParams.set('order', 'showcase_position.asc');
  url.searchParams.set('limit', String(MAX_SHOWCASE_CARDS + 1));

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      ...getSupabaseHeaders(config.key),
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(
      `SUPABASE_SHOWCASE_QUERY_HTTP_${response.status}`
    );
  }

  const rows = await response.json();

  if (!Array.isArray(rows)) {
    throw new Error('SUPABASE_SHOWCASE_INVALID_RESPONSE');
  }

  if (rows.length > MAX_SHOWCASE_CARDS) {
    throw new Error('SUPABASE_SHOWCASE_CAPACITY_EXCEEDED');
  }

  const usedPositions = new Set();

  for (const row of rows) {
    if (
      typeof row.promotion_id !== 'string' ||
      !UUID_PATTERN.test(row.promotion_id) ||
      !Number.isInteger(row.showcase_position) ||
      row.showcase_position < 1 ||
      row.showcase_position > MAX_SHOWCASE_CARDS ||
      !VALID_THEMES.has(row.theme)
    ) {
      throw new Error('SUPABASE_SHOWCASE_ROW_INVALID');
    }

    if (usedPositions.has(row.showcase_position)) {
      throw new Error('SUPABASE_SHOWCASE_DUPLICATE_POSITION');
    }

    usedPositions.add(row.showcase_position);

    if (
      typeof row.image_object_path !== 'string' ||
      row.image_object_path !==
        `promotions/${row.promotion_id}.png`
    ) {
      throw new Error('SUPABASE_SHOWCASE_IMAGE_PATH_INVALID');
    }
  }

  return rows;
}

async function getCreatorLogins(config, twitchUserIds) {
  const logins = new Map();

  for (const twitchUserId of twitchUserIds) {
    const response = await fetch(
      `${config.url}/rest/v1/rpc/pulse_card_get_creator`,
      {
        method: 'POST',
        headers: {
          ...getSupabaseHeaders(config.key),
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          p_twitch_user_id: twitchUserId,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );

    if (!response.ok) {
      throw new Error(
        `SUPABASE_SHOWCASE_CREATOR_HTTP_${response.status}`
      );
    }

    const rows = await response.json();

    if (!Array.isArray(rows) || rows.length !== 1) {
      throw new Error('SUPABASE_SHOWCASE_CREATOR_INVALID');
    }

    const creator = rows[0];

    if (
      creator.twitch_user_id !== twitchUserId ||
      typeof creator.login !== 'string' ||
      !/^[a-zA-Z0-9_]{1,25}$/.test(creator.login)
    ) {
      throw new Error('SUPABASE_SHOWCASE_CREATOR_ROW_INVALID');
    }

    logins.set(twitchUserId, creator.login);
  }

  return logins;
}

async function getPendingPromotionsCount(config) {
  const url = new URL(
    `${config.url}/rest/v1/pulse_card_promotions`
  );

  url.searchParams.set('select', 'promotion_id');
  url.searchParams.set('status', 'eq.pending');

  const response = await fetch(url, {
    method: 'HEAD',
    headers: {
      ...getSupabaseHeaders(config.key),
      Prefer: 'count=exact',
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(
      `SUPABASE_SHOWCASE_QUEUE_HTTP_${response.status}`
    );
  }

  const contentRange = response.headers.get('content-range');
  const match = contentRange?.match(/\/(\d+)$/);

  if (!match) {
    throw new Error('SUPABASE_SHOWCASE_QUEUE_COUNT_INVALID');
  }

  const count = Number(match[1]);

  if (!Number.isSafeInteger(count) || count < 0) {
    throw new Error('SUPABASE_SHOWCASE_QUEUE_COUNT_INVALID');
  }

  return count;
}

async function createSignedImageUrls(config, paths) {
  const signedUrls = new Map();

  if (paths.length === 0) {
    return signedUrls;
  }

  const response = await fetch(
    `${config.url}/storage/v1/object/sign/${BUCKET}`,
    {
      method: 'POST',
      headers: {
        ...getSupabaseHeaders(config.key),
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        expiresIn: SIGNED_URL_EXPIRES_SECONDS,
        paths,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }
  );

  if (!response.ok) {
    throw new Error(
      `SUPABASE_SHOWCASE_SIGN_HTTP_${response.status}`
    );
  }

  const results = await response.json();

  if (!Array.isArray(results)) {
    throw new Error('SUPABASE_SHOWCASE_SIGN_INVALID');
  }

  for (const result of results) {
    if (
      typeof result.path !== 'string' ||
      typeof result.signedURL !== 'string' ||
      !result.signedURL.startsWith('/object/sign/')
    ) {
      throw new Error('SUPABASE_SHOWCASE_SIGNED_URL_INVALID');
    }

    if (
      !paths.includes(result.path) ||
      signedUrls.has(result.path)
    ) {
      throw new Error('SUPABASE_SHOWCASE_SIGNED_PATH_INVALID');
    }

    signedUrls.set(
      result.path,
      `${config.url}/storage/v1${result.signedURL}`
    );
  }

  if (
    results.length !== paths.length ||
    signedUrls.size !== paths.length
  ) {
    throw new Error('SUPABASE_SHOWCASE_SIGNED_URLS_INCOMPLETE');
  }

  return signedUrls;
}

export default async function handlePulseCardShowcase(
  req,
  res
) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');

    return sendJson(res, 405, {
      error: 'Método no permitido.',
    });
  }

  try {
    const config = getSupabaseConfig();

    if (!config) {
      return sendJson(res, 500, {
        error: 'Supabase no está configurado correctamente.',
      });
    }

    const rows = await getActivePromotions(config);

    const twitchUserIds = [
      ...new Set(rows.map((row) => row.twitch_user_id)),
    ];

    const creatorLogins = await getCreatorLogins(
      config,
      twitchUserIds
    );

    let queueCount = null;

    try {
      queueCount = await getPendingPromotionsCount(config);
    } catch (error) {
      console.warn(
        '[pulse-card-showcase-queue]',
        error?.message || 'UNKNOWN_ERROR'
      );
    }

    const imagePaths = rows.map(
      (row) => row.image_object_path
    );

    const signedUrls = await createSignedImageUrls(
      config,
      imagePaths
    );

    const cards = rows.map((row) => {
      const login = creatorLogins.get(row.twitch_user_id);

      return {
        position: row.showcase_position,
        theme: row.theme,
        imageUrl: signedUrls.get(row.image_object_path),
        channelUrl: `https://www.twitch.tv/${login}`,
      };
    });

    return sendJson(res, 200, {
      success: true,
      cards,
      availableSpaces: Math.max(
        0,
        MAX_SHOWCASE_CARDS - cards.length
      ),
      queueCount,
    });
  } catch (error) {
    console.error(
      '[pulse-card-showcase]',
      error?.message || 'UNKNOWN_ERROR'
    );

    return sendJson(res, 502, {
      error: 'No se ha podido recuperar la vitrina Pulse Card.',
    });
  }
}
