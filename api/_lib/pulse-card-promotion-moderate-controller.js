
import {
  getAdminSessionToken,
  isValidAdminSession,
  isAllowedAdminOrigin,
} from './admin-auth.js';

import {
    PULSE_CARD_PROMO_CONSENT_VERSION,
  } from './pulse-card-consent.js';

const REQUEST_TIMEOUT = 8000;

const MODERATION_ACTIONS = new Set([
  'admit',
  'reject',
  'complete',
  'sanction',
]);

const REJECTION_REASONS = new Set([
  'THEME_MISMATCH',
  'UNLAWFUL_ACTIVITY',
  'VIOLENCE_THREATS',
  'HATE_DISCRIMINATION',
  'HARASSMENT_OR_ATTACKS',
  'POLITICAL_CONTENT',
  'RELIGIOUS_PROMOTION',
  'GAMBLING_PROMOTION',
  'SEXUAL_CONTENT',
  'THIRD_PARTY_ADVERTISING',
  'THIRD_PARTY_RIGHTS',
  'COMMUNITY_RULES',
]);

function sendJson(res, status, data) {
  return res.status(status).json(data);
}

function isValidUuid(value) {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  );
}

function isValidRequestBody(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body)
  ) {
    return false;
  }

  const keys = Object.keys(body);

  if (
    typeof body.action !== 'string' ||
    !MODERATION_ACTIONS.has(body.action)
  ) {
    return false;
  }

  if (body.action === 'sanction') {
    return (
      keys.length === 4 &&
      keys.every((key) =>
        [
          'action',
          'twitchUserId',
          'reason',
          'durationDays',
        ].includes(key)
      ) &&
      typeof body.twitchUserId === 'string' &&
      /^[0-9]+$/.test(body.twitchUserId) &&
      typeof body.reason === 'string' &&
      body.reason.trim().length >= 1 &&
      body.reason.trim().length <= 500 &&
      Number.isInteger(body.durationDays) &&
      body.durationDays >= 7
    );
  }

  if (
    !keys.includes('promotionId') ||
    keys.some(
      (key) =>
        !['promotionId', 'action', 'reason'].includes(key)
    ) ||
    !isValidUuid(body.promotionId)
  ) {
    return false;
  }

  if (body.action === 'reject') {
    return (
      keys.length === 3 &&
      typeof body.reason === 'string' &&
      REJECTION_REASONS.has(body.reason)
    );
  }

  return (
    keys.length === 2 &&
    !keys.includes('reason')
  );
}

async function moderatePromotion({
  promotionId,
  action,
  reason,
}) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    throw new Error('SUPABASE_CONFIG_MISSING');
  }

  const url = new URL(
    '/rest/v1/rpc/pulse_card_moderate_promotion',
    supabaseUrl
  );

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      p_promotion_id: promotionId,
      p_action: action,
      p_review_reason: reason ?? null,
      p_consent_version: PULSE_CARD_PROMO_CONSENT_VERSION,
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });

  if (!response.ok) {
    const responseText = await response.text();

    let supabaseError = null;

    try {
      supabaseError = JSON.parse(responseText);
    } catch {
      // La respuesta no contiene JSON válido.
    }

    console.error(
      '[pulse-card-promotion-moderate] Supabase error:',
      response.status,
      responseText.slice(0, 500)
    );

    if (
      response.status === 400 &&
      supabaseError?.code === 'P0001'
    ) {
      if (
        supabaseError.message ===
        'PROMOTION_NOT_FOUND_OR_INVALID_STATE'
      ) {
        throw new Error(
          'PROMOTION_NOT_FOUND_OR_INVALID_STATE'
        );
      }

      if (
        [
          'INVALID_PROMOTION_ID',
          'INVALID_MODERATION_ACTION',
          'INVALID_REJECTION_REASON',
          'UNEXPECTED_REJECTION_REASON',
        ].includes(supabaseError.message)
      ) {
        throw new Error('INVALID_MODERATION_REQUEST');
      }
    }

    throw new Error('SUPABASE_MODERATION_FAILED');
  }

  const result = await response.json();

  if (
    !Array.isArray(result) ||
    result.length !== 1 ||
    !result[0] ||
    result[0].promotion_id !== promotionId
  ) {
    throw new Error('INVALID_MODERATION_RESPONSE');
  }

  return result[0];
}


async function applyAdminSanction({
  twitchUserId,
  reason,
  durationDays,
}) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    throw new Error('SUPABASE_CONFIG_MISSING');
  }

  const url = new URL(
    '/rest/v1/rpc/pulse_card_apply_admin_sanction',
    supabaseUrl
  );

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      p_twitch_user_id: twitchUserId,
      p_reason: reason,
      p_duration_days: durationDays,
      p_consent_version: PULSE_CARD_PROMO_CONSENT_VERSION,
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });

  if (!response.ok) {
    const responseText = await response.text();

    console.error(
      '[pulse-card-admin-sanction] Supabase error:',
      response.status,
      responseText.slice(0, 500)
    );

    throw new Error('SUPABASE_ADMIN_SANCTION_FAILED');
  }

  const result = await response.json();

  if (
    !Array.isArray(result) ||
    result.length !== 1 ||
    !result[0] ||
    typeof result[0].sanction_id !== 'string' ||
    typeof result[0].ends_at !== 'string' ||
    !Number.isInteger(result[0].withdrawn_count) ||
    !Number.isInteger(result[0].activated_count)
  ) {
    throw new Error('INVALID_ADMIN_SANCTION_RESPONSE');
  }

  return result[0];
}

export default async function handlePulseCardPromotionModerate(
  req,
  res
) {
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

  if (!isValidRequestBody(req.body)) {
    return sendJson(res, 400, {
      error: 'La solicitud de moderación no es válida.',
    });
  }

  try {

    if (req.body.action === 'sanction') {
      const result = await applyAdminSanction({
        twitchUserId: req.body.twitchUserId,
        reason: req.body.reason,
        durationDays: req.body.durationDays,
      });

      return sendJson(res, 200, {
        success: true,
        sanction: {
          sanctionId: result.sanction_id,
          endsAt: result.ends_at,
          withdrawnCount: result.withdrawn_count,
          activatedCount: result.activated_count,
        },
      });
    }

    const result = await moderatePromotion({
      promotionId: req.body.promotionId,
      action: req.body.action,
      reason: req.body.reason,
    });

    return sendJson(res, 200, {
      success: true,
      promotion: {
        promotionId: result.promotion_id,
        status: result.status,
        reviewReason: result.review_reason,
        reviewedAt: result.reviewed_at,
        activatedAt: result.activated_at,
        rejectedAt: result.rejected_at,
        completedAt: result.completed_at,
      },
    });
  } catch (error) {
    console.error(
      '[pulse-card-promotion-moderate]',
      error?.message || 'UNKNOWN_ERROR'
    );

    if (
      error?.message ===
      'PROMOTION_NOT_FOUND_OR_INVALID_STATE'
    ) {
      return sendJson(res, 409, {
        error: 'La solicitud ya no existe o ha cambiado de estado.',
      });
    }

    if (
        error?.message === 'INVALID_MODERATION_REQUEST'
      ) {
        return sendJson(res, 400, {
          error: 'Los datos de moderación no son válidos.',
        });
      }

    if (
      [
        'INVALID_TWITCH_USER_ID',
        'INVALID_SANCTION_REASON',
        'INVALID_SANCTION_DURATION',
        'CONSENT_VERSION_REQUIRED',
      ].includes(error?.message)
    ) {
      return sendJson(res, 400, {
        error: 'Los datos de la sanción no son válidos. Comprueba el identificador, el motivo y la duración mínima de siete días.',
      });
    }

    return sendJson(res, 500, {
      error: 'No se ha podido completar la operación de moderación.',
    });
  }
}
