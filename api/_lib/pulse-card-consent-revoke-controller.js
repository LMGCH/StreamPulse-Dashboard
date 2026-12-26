
import {
  getPulseCardSessionToken,
  validatePulseCardSession,
  clearPulseCardSessionCookie,
} from './pulse-card-session.js';

import revokePulseCardConsent from './pulse-card-revoke-service.js';

function sendJson(res, status, data) {
  return res.status(status).json(data);
}

function isAllowedOrigin(req) {
  const origin = req.headers?.origin;

  if (typeof origin !== 'string' || !origin) {
    return false;
  }

  const allowedOrigins = (
    process.env.STREAMPULSE_ADMIN_ALLOWED_ORIGINS || ''
  )
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  return allowedOrigins.includes(origin);
}

function hasExactBodyKeys(body, expectedKeys) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body)
  ) {
    return false;
  }

  const keys = Object.keys(body);

  return (
    keys.length === expectedKeys.length &&
    expectedKeys.every((key) => keys.includes(key))
  );
}

export default async function pulseCardConsentRevokeController(
  req,
  res
) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, {
      error: 'METHOD_NOT_ALLOWED',
    });
  }

  if (!isAllowedOrigin(req)) {
    return sendJson(res, 403, {
      error: 'ORIGIN_NOT_ALLOWED',
    });
  }

  if (!hasExactBodyKeys(req.body, ['consentType'])) {
    return sendJson(res, 400, {
      error: 'INVALID_REQUEST_BODY',
    });
  }

  const { consentType } = req.body;

  if (!['promo', 'basic'].includes(consentType)) {
    return sendJson(res, 400, {
      error: 'INVALID_CONSENT_TYPE',
    });
  }

  const sessionToken = getPulseCardSessionToken(req);

  if (!sessionToken) {
    return sendJson(res, 401, {
      error: 'SESSION_REQUIRED',
    });
  }

  try {
    const session = await validatePulseCardSession(sessionToken);

    if (
      !session ||
      typeof session.twitchUserId !== 'string' ||
      !/^[0-9]+$/.test(session.twitchUserId)
    ) {
      return sendJson(res, 401, {
        error: 'INVALID_SESSION',
      });
    }

    await revokePulseCardConsent(
      session.twitchUserId,
      consentType
    );

    if (consentType === 'basic') {
      clearPulseCardSessionCookie(res);

      return sendJson(res, 200, {
        status: 'revoked',
        revoked: 'basic',
        promoConsentActive: false,
      });
    }

    return sendJson(res, 200, {
      status: 'revoked',
      revoked: 'promo',
      promoConsentActive: false,
      basicConsentActive: true,
    });
  } catch (error) {
    console.error(
      '[PULSE_CARD_CONSENT_REVOKE_ERROR]',
      error?.message || error
    );

    return sendJson(res, 500, {
      error: 'CONSENT_REVOCATION_FAILED',
    });
  }
}
