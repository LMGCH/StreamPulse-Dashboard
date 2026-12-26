
import { createHash, randomUUID } from 'node:crypto';

import {
  getPulseCardSessionToken,
  buildPulseCardSessionCookie,
} from './pulse-card-session.js';

import {
  validatePulseCardSession,
  touchPulseCardSession,
} from './pulse-card-session-service.js';

import getPulseCardPromoConsentStatus
  from './pulse-card-promo-consent-status.js';

import grantPulseCardPromoConsent
  from './pulse-card-promo-consent-service.js';

import {
  PULSE_CARD_PROMO_CONSENT_V2_VERSION,
} from './pulse-card-consent.js';

function sendJson(res, status, data) {
  return res.status(status).json(data);
}

function isAllowedOrigin(req) {
  const origin = req.headers.origin;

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

function isValidRequestBody(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body)
  ) {
    return false;
  }

  const keys = Object.keys(body);

  return (
    keys.length === 2 &&
    keys.includes('acceptPromo') &&
    keys.includes('consentVersion') &&
    body.acceptPromo === true &&
    body.consentVersion === PULSE_CARD_PROMO_CONSENT_V2_VERSION
  );
}

export default async function handlePulseCardPromoConsent(req, res) {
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

  if (!isValidRequestBody(req.body)) {
    return sendJson(res, 400, {
      error: 'INVALID_REQUEST_BODY',
    });
  }

  let sessionToken;

  try {
    sessionToken = getPulseCardSessionToken(req);

    if (!sessionToken) {
      return sendJson(res, 401, {
        error: 'PULSE_CARD_SESSION_REQUIRED',
      });
    }

    const sessionHash = createHash('sha256')
      .update(sessionToken, 'utf8')
      .digest('hex');

    const session = await validatePulseCardSession(sessionHash);

    if (
      !session ||
      typeof session.twitchUserId !== 'string' ||
      !/^[0-9]+$/.test(session.twitchUserId)
    ) {
      return sendJson(res, 401, {
        error: 'PULSE_CARD_SESSION_INVALID',
      });
    }

    const consentStatus = await getPulseCardPromoConsentStatus(
      session.twitchUserId
    );

    if (
      !consentStatus ||
      typeof consentStatus.active !== 'boolean' ||
      !(
        consentStatus.version === null ||
        typeof consentStatus.version === 'string'
      ) ||
      !(
        consentStatus.eventType === null ||
        typeof consentStatus.eventType === 'string'
      ) ||
      (
        consentStatus.active &&
        (
          consentStatus.eventType !== 'promo_granted' ||
          !consentStatus.version
        )
      ) ||
      (
        !consentStatus.active &&
        (
          consentStatus.eventType === 'promo_granted' ||
          consentStatus.version !== null
        )
      )
    ) {
      throw new Error(
        'PULSE_CARD_PROMO_CONSENT_STATUS_INCONSISTENT'
      );
    }

    if (consentStatus.active) {
      if (
        consentStatus.eventType !== 'promo_granted' ||
        typeof consentStatus.version !== 'string'
      ) {
        throw new Error('PULSE_CARD_PROMO_CONSENT_STATUS_INCONSISTENT');
      }

      if (
        consentStatus.version !==
        PULSE_CARD_PROMO_CONSENT_V2_VERSION
      ) {
        if (
          consentStatus.version !== 'PULSE-CARD-PROMO-v2.0'
        ) {
          return sendJson(res, 409, {
            error: 'PULSE_CARD_PROMO_CONSENT_VERSION_UNSUPPORTED',
          });
        }

        await grantPulseCardPromoConsent(
          session.twitchUserId,
          randomUUID()
        );
      }
    } else {
      await grantPulseCardPromoConsent(
        session.twitchUserId,
        randomUUID()
      );
    }

    const expiresAt = await touchPulseCardSession(sessionHash);

    res.setHeader(
      'Set-Cookie',
      buildPulseCardSessionCookie(sessionToken, expiresAt)
    );

    return sendJson(res, 200, {
      status: 'authorized',
      promoConsentActive: true,
      promoConsentVersion: PULSE_CARD_PROMO_CONSENT_V2_VERSION,
      expiresAt,
    });
  } catch (error) {
    console.error(
      '[pulse-card-promo-consent]',
      error?.message || 'UNKNOWN_ERROR'
    );

    return sendJson(res, 502, {
      error: 'PULSE_CARD_PROMO_CONSENT_FAILED',
      message: 'No se ha podido registrar la autorización promocional.',
    });
  }
}
