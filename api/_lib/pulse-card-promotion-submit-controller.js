
import { randomUUID } from 'node:crypto';

import {
  getPulseCardSessionToken,
  validatePulseCardSession,
  touchPulseCardSession,
  buildPulseCardSessionCookie,
  clearPulseCardSessionCookie,
} from './pulse-card-session.js';

import getPulseCardPromoConsentStatus
  from './pulse-card-promo-consent-status.js';

import {
  PULSE_CARD_PROMO_CONSENT_V2_VERSION,
} from './pulse-card-consent.js';

import {
  processPulseCardPromotionImage,
} from './pulse-card-promotion-image.js';

const BUCKET = 'pulse-card-promotions';
const ALLOWED_THEMES = new Set(['pulse', 'neon', 'gold']);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function sendJson(res, status, data) {
  return res.status(status).json(data);
}

function isAllowedOrigin(req) {
  const allowedOrigins = (
    process.env.STREAMPULSE_ADMIN_ALLOWED_ORIGINS ?? ''
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const requestOrigin = req.headers?.origin;

  return Boolean(
    requestOrigin &&
    allowedOrigins.length > 0 &&
    allowedOrigins.includes(requestOrigin)
  );
}

function getSupabaseConfig() {
  const rawUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!rawUrl || !serviceRoleKey) {
    throw new Error('SUPABASE_CONFIG_MISSING');
  }

  const parsedUrl = new URL(rawUrl);

  if (
    parsedUrl.protocol !== 'https:' ||
    parsedUrl.pathname !== '/' ||
    parsedUrl.search ||
    parsedUrl.hash
  ) {
    throw new Error('SUPABASE_URL_INVALID');
  }

  return {
    supabaseUrl: rawUrl.replace(/\/+$/, ''),
    serviceRoleKey,
  };
}

function getSupabaseHeaders(serviceRoleKey) {
  return {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
  };
}

async function findPromotionByOperation(
  supabaseUrl,
  serviceRoleKey,
  operationId
) {
  const query = new URLSearchParams({
    select: 'promotion_id,twitch_user_id,status',
    operation_id: `eq.${operationId}`,
    limit: '1',
  });

  const response = await fetch(
    `${supabaseUrl}/rest/v1/pulse_card_promotions?${query}`,
    {
      headers: {
        ...getSupabaseHeaders(serviceRoleKey),
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) {
    const details = await response.text();

    console.error(
      '[Pulse Card] Supabase rechazó la consulta:',
      response.status,
      details
    );

    throw new Error(
      `SUPABASE_PROMOTION_LOOKUP_HTTP_${response.status}`
    );
  }

  const rows = await response.json();

  if (!Array.isArray(rows)) {
    throw new Error('SUPABASE_PROMOTION_LOOKUP_INVALID');
  }

  return rows[0] ?? null;
}

async function hasActiveAdminSanction(
  supabaseUrl,
  serviceRoleKey,
  twitchUserId
) {
  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/pulse_card_has_active_admin_sanction`,
    {
      method: 'POST',
      headers: {
        ...getSupabaseHeaders(serviceRoleKey),
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        p_twitch_user_id: twitchUserId,
      }),
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `SUPABASE_ADMIN_SANCTION_CHECK_HTTP_${response.status}`
    );
  }

  const result = await response.json();

  if (typeof result !== 'boolean') {
    throw new Error(
      'SUPABASE_ADMIN_SANCTION_CHECK_INVALID'
    );
  }

  return result;
}

async function uploadPromotionImage(
  supabaseUrl,
  serviceRoleKey,
  objectPath,
  imageBuffer
) {
  const response = await fetch(
    `${supabaseUrl}/storage/v1/object/${BUCKET}/${objectPath}`,
    {
      method: 'POST',
      headers: {
        ...getSupabaseHeaders(serviceRoleKey),
        'Content-Type': 'image/png',
        'x-upsert': 'false',
      },
      body: imageBuffer,
      signal: AbortSignal.timeout(15000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `SUPABASE_PROMOTION_UPLOAD_HTTP_${response.status}`
    );
  }
}

async function deletePromotionImage(
  supabaseUrl,
  serviceRoleKey,
  objectPath
) {
  const response = await fetch(
    `${supabaseUrl}/storage/v1/object/${BUCKET}/${objectPath}`,
    {
      method: 'DELETE',
      headers: getSupabaseHeaders(serviceRoleKey),
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `SUPABASE_PROMOTION_DELETE_HTTP_${response.status}`
    );
  }
}

async function insertPromotion(
  supabaseUrl,
  serviceRoleKey,
  record
) {
  const response = await fetch(
    `${supabaseUrl}/rest/v1/pulse_card_promotions`,
    {
      method: 'POST',
      headers: {
        ...getSupabaseHeaders(serviceRoleKey),
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify(record),
      signal: AbortSignal.timeout(10000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `SUPABASE_PROMOTION_INSERT_HTTP_${response.status}`
    );
  }

  const rows = await response.json();

  if (
    !Array.isArray(rows) ||
    rows.length !== 1 ||
    rows[0].promotion_id !== record.promotion_id
  ) {
    throw new Error('SUPABASE_PROMOTION_INSERT_INVALID');
  }

  return rows[0];
}

export default async function handlePulseCardPromotionSubmit(
  req,
  res
) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return sendJson(res, 405, {
      error: 'Método no permitido.',
    });
  }

  if (!isAllowedOrigin(req)) {
    return sendJson(res, 403, {
      error: 'Origen no autorizado.',
    });
  }

  const sessionToken = getPulseCardSessionToken(req);

  if (!sessionToken) {
    clearPulseCardSessionCookie(res);

    return sendJson(res, 401, {
      error: 'Tu sesión ha caducado. Vuelve a conectar tu cuenta.',
    });
  }

  let uploadedObjectPath = null;
  let supabaseConfig = null;
  let submittedOperationId = null;
  let submittingTwitchUserId = null;

  try {
    const session = await validatePulseCardSession(sessionToken);

    if (!session) {
      clearPulseCardSessionCookie(res);

      return sendJson(res, 401, {
        error: 'Tu sesión ha caducado. Vuelve a conectar tu cuenta.',
      });
    }

    const expiresAt = await touchPulseCardSession(sessionToken);

    if (!expiresAt) {
      clearPulseCardSessionCookie(res);

      return sendJson(res, 401, {
        error: 'Tu sesión ha caducado. Vuelve a conectar tu cuenta.',
      });
    }

    res.setHeader(
      'Set-Cookie',
      buildPulseCardSessionCookie(sessionToken, expiresAt)
    );

    const body = req.body;

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
    ) {
      return sendJson(res, 400, {
        error: 'La solicitud no tiene un formato válido.',
      });
    }

    const { operationId, theme, imageDataUrl } = body;

    submittedOperationId = operationId;
    submittingTwitchUserId = session.twitchUserId;

    if (
      typeof operationId !== 'string' ||
      !UUID_PATTERN.test(operationId)
    ) {
      return sendJson(res, 400, {
        error: 'El identificador de la operación no es válido.',
      });
    }

    if (!ALLOWED_THEMES.has(theme)) {
      return sendJson(res, 400, {
        error: 'El tema de la tarjeta no es válido.',
      });
    }

    if (typeof imageDataUrl !== 'string') {
      return sendJson(res, 400, {
        error: 'No se ha recibido la imagen de la tarjeta.',
      });
    }

    supabaseConfig = getSupabaseConfig();

    const {
      supabaseUrl,
      serviceRoleKey,
    } = supabaseConfig;

    const existing = await findPromotionByOperation(
      supabaseUrl,
      serviceRoleKey,
      operationId
    );

    if (existing) {
      if (existing.twitch_user_id !== session.twitchUserId) {
        return sendJson(res, 409, {
          error: 'El identificador de operación ya está utilizado.',
        });
      }

      return sendJson(res, 200, {
        status: 'already_received',
        promotionId: existing.promotion_id,
        reviewStatus: existing.status,
      });
    }

    const hasSanction = await hasActiveAdminSanction(
      supabaseUrl,
      serviceRoleKey,
      session.twitchUserId
    );

    if (hasSanction) {
      return sendJson(res, 403, {
        code: 'PROMO_ADMIN_SANCTION_ACTIVE',
        error: 'Tu participación promocional está temporalmente suspendida por una sanción administrativa.',
      });
    }

    const promoConsentStatus =
      await getPulseCardPromoConsentStatus(session.twitchUserId);

    if (
      !promoConsentStatus.active ||
      promoConsentStatus.eventType !== 'promo_granted'
    ) {
      return sendJson(res, 403, {
        error: 'No tienes una autorización promocional activa.',
      });
    }

    if (
      promoConsentStatus.version !==
      PULSE_CARD_PROMO_CONSENT_V2_VERSION
    ) {
      return sendJson(res, 403, {
        code: 'PROMO_CONSENT_UPDATE_REQUIRED',
        error: 'Debes revisar y aceptar la versión vigente de la autorización promocional antes de enviar tu tarjeta.',
      });
    }

    const processedImage =
      await processPulseCardPromotionImage(imageDataUrl);

    const promotionId = randomUUID();
    const objectPath = `promotions/${promotionId}.png`;

    await uploadPromotionImage(
      supabaseUrl,
      serviceRoleKey,
      objectPath,
      processedImage.buffer
    );

    uploadedObjectPath = objectPath;

    const record = {
      promotion_id: promotionId,
      operation_id: operationId,
      twitch_user_id: session.twitchUserId,
      theme,
      status: 'review',
      image_object_path: objectPath,
    };


    const inserted = await insertPromotion(
      supabaseUrl,
      serviceRoleKey,
      record
    );

    uploadedObjectPath = null;

    // Notificación interna: nunca altera el resultado de la solicitud.
    try {
      const scriptUrl = process.env.STREAMPULSE_SCRIPT_URL;
      const secret = process.env.STREAMPULSE_SECRET;

      if (!scriptUrl || !secret) {
        throw new Error('APPS_SCRIPT_NOT_CONFIGURED');
      }

      const notificationResponse = await fetch(scriptUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          secret,
          type: 'pulse_card_review_notification',
          promotionId: inserted.promotion_id,
          twitchUserId: record.twitch_user_id,
          theme: inserted.theme,
          createdAt: inserted.created_at,
          status: inserted.status,
        }),
        signal: AbortSignal.timeout(10000),
      });

      const notificationText = await notificationResponse.text();
      let notificationResult;

      try {
        notificationResult = JSON.parse(notificationText);
      } catch {
        throw new Error('APPS_SCRIPT_NON_JSON_RESPONSE');
      }

      if (
        !notificationResponse.ok ||
        notificationResult?.ok !== true
      ) {
        throw new Error(
          notificationResult?.code || 'NOTIFICATION_FAILED'
        );
      }
    } catch (error) {
      console.error(
        '[Pulse Card] Solicitud registrada, pero no se pudo notificar:',
        error?.message || 'NOTIFICATION_FAILED'
      );
    }

    return sendJson(res, 201, {
      status: 'received',
      promotionId: inserted.promotion_id,
      reviewStatus: inserted.status,
    });


} catch (error) {
  if (
    uploadedObjectPath &&
    supabaseConfig &&
    submittedOperationId &&
    submittingTwitchUserId
  ) {
    try {
      const recovered = await findPromotionByOperation(
        supabaseConfig.supabaseUrl,
        supabaseConfig.serviceRoleKey,
        submittedOperationId
      );

      if (
        recovered &&
        recovered.twitch_user_id === submittingTwitchUserId
      ) {
        return sendJson(res, 200, {
          status: 'already_received',
          promotionId: recovered.promotion_id,
          reviewStatus: recovered.status,
        });
      }
    } catch (recoveryError) {
      console.error(
        'No se pudo comprobar el resultado del envío:',
        recoveryError?.message || 'UNKNOWN_ERROR'
      );

      uploadedObjectPath = null;
    }
  }

  if (uploadedObjectPath && supabaseConfig) {
    try {
      await deletePromotionImage(
        supabaseConfig.supabaseUrl,
        supabaseConfig.serviceRoleKey,
        uploadedObjectPath
      );
    } catch (cleanupError) {
      console.error(
        'No se pudo limpiar una imagen promocional:',
        cleanupError?.message || 'UNKNOWN_ERROR'
      );
    }
  }

  const message = error?.message || 'UNKNOWN_ERROR';

  if (
    message.includes('La imagen') ||
    message.includes('Las dimensiones') ||
    message.includes('No se ha podido optimizar')
  ) {
    return sendJson(res, 400, {
      error: message,
    });
  }

  if (message.includes('SUPABASE_PROMOTION_INSERT_HTTP_')) {
    const status = Number(
      message.split('_HTTP_').pop()
    );

    if (status === 409 || status === 400) {
      return sendJson(res, 409, {
        error: 'Ya existe una solicitud abierta o no se puede admitir otra tarjeta en este momento.',
      });
    }
  }

  console.error(
    'Error al recibir una tarjeta promocional:',
    message
  );

  return sendJson(res, 502, {
    error: 'No se ha podido registrar la tarjeta. Puedes intentarlo de nuevo.',
  });
}
}
