
import { createHash } from 'node:crypto';

import {
  getPulseCardPublicProfile,
  validatePulseCardUserToken,
} from './pulse-card-oauth.js';

import {
  getPulseCardOAuthState,
  buildClearPulseCardOAuthStateCookie,
} from './pulse-card-oauth-state.js';

import {
  getPendingPulseCardCookie,
  clearPendingPulseCardCookie,
} from './pulse-card-pending-cookies.js';

import {
  claimPendingPulseCardOAuth,
  releasePendingPulseCardOAuth,
  completePendingPulseCardOAuth,
} from './pulse-card-pending-oauth.js';

import hasActivePulseCardBasicConsent
  from './pulse-card-consent-status.js';

import hasActivePulseCardPromoConsent
  from './pulse-card-promo-consent-status.js';

import grantPulseCardBasicConsent
  from './pulse-card-consent-service.js';

import grantPulseCardPromoConsent
  from './pulse-card-promo-consent-service.js';

import upsertPulseCardCreator
  from './pulse-card-creator-service.js';

import {
  createPulseCardSessionMaterial,
  createPulseCardSession,
  buildPulseCardSessionCookie,
  revokePulseCardSession,
} from './pulse-card-session.js';

function sendError(res, status, message) {
  return res.status(status).json({ error: message });
}

function getOperationId(pendingId, permission) {
  if (
    typeof pendingId !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      pendingId
    )
  ) {
    throw new Error('PULSE_CARD_PENDING_ID_INVALID');
  }

  const bytes = createHash('sha256')
    .update(
      `streampulse:pulse-card:${permission}:${pendingId}`,
      'utf8'
    )
    .digest()
    .subarray(0, 16);

  bytes[6] = (bytes[6] & 0x0f) | 0x80;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = bytes.toString('hex');

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');
}

function validateRequestBody(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body)
  ) {
    return false;
  }

  const allowedKeys = new Set([
    'acceptBasic',
    'acceptPromo',
  ]);

  if (
    Object.keys(body).some(
      (key) => !allowedKeys.has(key)
    )
  ) {
    return false;
  }

  if (
    body.acceptBasic !== undefined &&
    typeof body.acceptBasic !== 'boolean'
  ) {
    return false;
  }

  if (
    body.acceptPromo !== undefined &&
    typeof body.acceptPromo !== 'boolean'
  ) {
    return false;
  }

  return true;
}

export default async function handlePulseCardConsent(
  req,
  res
) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return sendError(res, 405, 'Método no permitido.');
  }

  if (!validateRequestBody(req.body)) {
    return sendError(
      res,
      400,
      'La solicitud de autorización no es válida.'
    );
  }

  const pendingToken = getPendingPulseCardCookie(req);
  const oauthState = getPulseCardOAuthState(req);

  if (!pendingToken || !oauthState) {
    return sendError(
      res,
      400,
      'La operación ha caducado. Inicia de nuevo la conexión con Twitch.'
    );
  }

  let pending = null;
  let pendingCompleted = false;
  let sessionMaterial = null;

  try {
    pending = await claimPendingPulseCardOAuth({
      pendingToken,
      oauthState,
    });

    if (!pending) {
      return sendError(
        res,
        409,
        'La operación ya no está disponible. Inicia de nuevo la conexión con Twitch.'
      );
    }

    const identity = await validatePulseCardUserToken(
      pending.accessToken
    );

    if (
      identity.twitchUserId !== pending.twitchUserId
    ) {
      throw new Error('PULSE_CARD_TWITCH_ID_MISMATCH');
    }

    const profile = await getPulseCardPublicProfile(
      pending.twitchUserId
    );

    if (
      profile.twitchUserId !== pending.twitchUserId
    ) {
      throw new Error('PULSE_CARD_PROFILE_ID_MISMATCH');
    }

    const [
      basicActive,
      promoActive,
    ] = await Promise.all([
      hasActivePulseCardBasicConsent(
        pending.twitchUserId
      ),
      hasActivePulseCardPromoConsent(
        pending.twitchUserId
      ),
    ]);

    if (!basicActive && req.body.acceptBasic !== true) {
      return sendError(
        res,
        409,
        'Es necesario aceptar la autorización básica para utilizar Pulse Card.'
      );
    }

    // El perfil debe existir antes de registrar cualquier consentimiento.
    await upsertPulseCardCreator(profile);

    if (!basicActive) {
      await grantPulseCardBasicConsent(
        pending.twitchUserId,
        getOperationId(pending.pendingId, 'basic')
      );
    }

    if (
      req.body.acceptPromo === true &&
      !promoActive
    ) {
      await grantPulseCardPromoConsent(
        pending.twitchUserId,
        getOperationId(pending.pendingId, 'promo')
      );
    }

    sessionMaterial = createPulseCardSessionMaterial();

    const session = await createPulseCardSession({
      twitchUserId: pending.twitchUserId,
      sessionId: sessionMaterial.sessionId,
      sessionHash: sessionMaterial.sessionHash,
      accessToken: pending.accessToken,
      refreshToken: pending.refreshToken,
    });

    const completed = await completePendingPulseCardOAuth({
      pendingToken,
      claimToken: pending.claimToken,
    });

    if (!completed) {
      throw new Error('PULSE_CARD_PENDING_COMPLETION_FAILED');
    }

    pendingCompleted = true;

    res.setHeader('Set-Cookie', [
      buildPulseCardSessionCookie(
        sessionMaterial.sessionToken,
        session.expiresAt
      ),
      clearPendingPulseCardCookie(),
      buildClearPulseCardOAuthStateCookie(),
    ]);

    return res.status(200).json({
      status: 'authenticated',
      creator: profile,
      expiresAt: session.expiresAt,
    });
  } catch (error) {
    console.error(
      'Error en consentimiento Pulse Card:',
      error?.message || 'UNKNOWN_ERROR'
    );

    return sendError(
      res,
      502,
      'No se ha podido completar la autorización. Puedes intentarlo de nuevo.'
    );
  } finally {
    if (pending && !pendingCompleted) {
      if (sessionMaterial) {
        await revokePulseCardSession(
          sessionMaterial.sessionHash
        ).catch(() => false);
      }

      await releasePendingPulseCardOAuth({
        pendingToken,
        claimToken: pending.claimToken,
      }).catch(() => false);
    }
  }
}
