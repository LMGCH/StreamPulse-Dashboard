
  import {
    getAdminSessionToken,
    isValidAdminSession,
    isAllowedAdminOrigin,
  } from './admin-auth.js';

  const BUCKET = 'pulse-card-promotions';
  const PAGE_SIZE = 1000;
  const SIGNED_URL_BATCH_SIZE = 100;
  const SIGNED_URL_EXPIRES_SECONDS = 15 * 60;
  const QUERY_TIMEOUT_MS = 10000;

  const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  const VISIBLE_STATUSES = new Set(['review', 'pending', 'active']);

  function sendJson(res, status, data) {
    return res.status(status).json(data);
  }

  function isAllowedOrigin(req) {
    if (req.headers?.origin) {
      return isAllowedAdminOrigin(req);
    }

    const referer = req.headers?.referer;

    if (!referer) return false;

    try {
      const refererOrigin = new URL(referer).origin;

      const allowedOrigins = (
        process.env.STREAMPULSE_ADMIN_ALLOWED_ORIGINS ?? ''
      )
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

      return allowedOrigins.includes(refererOrigin);
    } catch {
      return false;
    }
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

  async function getReviewPromotions(config) {
    const url = new URL(
      `${config.url}/rest/v1/pulse_card_promotions`
    );

    url.searchParams.set(
      'select',
      'promotion_id,twitch_user_id,theme,status,created_at,image_object_path'
    );

    url.searchParams.set(
      'status',
      'in.(review,pending,active)'
    );

    url.searchParams.set(
      'order',
      'created_at.asc,promotion_id.asc'
    );

    const promotions = [];
    let offset = 0;

    while (true) {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          ...getSupabaseHeaders(config.key),
          Accept: 'application/json',
          'Range-Unit': 'items',
          Range: `${offset}-${offset + PAGE_SIZE - 1}`,
        },
        signal: AbortSignal.timeout(QUERY_TIMEOUT_MS),
      });

      if (!response.ok) {
        throw new Error(
          `SUPABASE_REVIEW_LIST_HTTP_${response.status}`
        );
      }

      const rows = await response.json();

      if (!Array.isArray(rows)) {
        throw new Error('SUPABASE_REVIEW_LIST_INVALID');
      }

      for (const row of rows) {
        if (
          typeof row.promotion_id !== 'string' ||
          !UUID_PATTERN.test(row.promotion_id) ||
          typeof row.twitch_user_id !== 'string' ||
          !/^[0-9]+$/.test(row.twitch_user_id) ||
          !['pulse', 'neon', 'gold'].includes(row.theme) ||
          !VISIBLE_STATUSES.has(row.status) ||
          typeof row.created_at !== 'string' ||
          Number.isNaN(Date.parse(row.created_at))
        ) {
          throw new Error('SUPABASE_REVIEW_ROW_INVALID');
        }

        if (
          row.image_object_path !== null &&
          (
            typeof row.image_object_path !== 'string' ||
            row.image_object_path !==
              `promotions/${row.promotion_id}.png`
          )
        ) {
          throw new Error('SUPABASE_REVIEW_IMAGE_PATH_INVALID');
        }

        promotions.push(row);
      }

      if (rows.length < PAGE_SIZE) {
        break;
      }

      offset += PAGE_SIZE;
    }

    return promotions;
  }

  async function createSignedImageUrls(config, paths) {
    const signedUrls = new Map();

    for (
      let offset = 0;
      offset < paths.length;
      offset += SIGNED_URL_BATCH_SIZE
    ) {
      const batch = paths.slice(
        offset,
        offset + SIGNED_URL_BATCH_SIZE
      );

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
            paths: batch,
          }),
          signal: AbortSignal.timeout(QUERY_TIMEOUT_MS),
        }
      );

      if (!response.ok) {
        throw new Error(
          `SUPABASE_SIGNED_URLS_HTTP_${response.status}`
        );
      }

      const results = await response.json();

      if (!Array.isArray(results)) {
        throw new Error('SUPABASE_SIGNED_URLS_INVALID');
      }

      for (const result of results) {
        if (
          typeof result.path !== 'string' ||
          typeof result.signedURL !== 'string' ||
          !result.signedURL.startsWith('/object/sign/')
        ) {
          throw new Error('SUPABASE_SIGNED_URL_INVALID');
        }

        const expectedPath = batch.find(
          (path) => path === result.path
        );

        if (!expectedPath || signedUrls.has(expectedPath)) {
          throw new Error('SUPABASE_SIGNED_URL_PATH_INVALID');
        }

        signedUrls.set(
          expectedPath,
          `${config.url}/storage/v1${result.signedURL}`
        );
      }

      if (results.length !== batch.length) {
        throw new Error('SUPABASE_SIGNED_URLS_INCOMPLETE');
      }
    }

    if (signedUrls.size !== paths.length) {
      throw new Error('SUPABASE_SIGNED_URLS_INCOMPLETE');
    }

    return signedUrls;
  }

  export default async function handlePulseCardPromotionReviewList(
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

    if (!isAllowedOrigin(req)) {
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

      const rows = await getReviewPromotions(config);

      const imagePaths = [
        ...new Set(
          rows
            .map((row) => row.image_object_path)
            .filter(Boolean)
        ),
      ];

      const signedUrls = await createSignedImageUrls(
        config,
        imagePaths
      );

      const promotions = rows.map((row) => ({
        promotionId: row.promotion_id,
        twitchUserId: row.twitch_user_id,
        theme: row.theme,
        status: row.status,
        createdAt: row.created_at,
        imageUrl: row.image_object_path
          ? signedUrls.get(row.image_object_path) ?? null
          : null,
      }));

      return sendJson(res, 200, {
        success: true,
        promotions,
      });
    } catch (error) {
      console.error(
        'Error al consultar las solicitudes Pulse Card:',
        error?.message || 'UNKNOWN_ERROR'
      );

      return sendJson(res, 502, {
        error: 'No se ha podido recuperar la bandeja de solicitudes.',
      });
    }
  }
