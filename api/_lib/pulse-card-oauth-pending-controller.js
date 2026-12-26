
import {
  validatePulseCardUserToken,
  getPulseCardPublicProfile,
} from './pulse-card-oauth.js';

import {
  getPulseCardOAuthState,
} from './pulse-card-oauth-state.js';

import {
  getPendingPulseCardCookie,
} from './pulse-card-pending-cookies.js';

import {
  claimPendingPulseCardOAuth,
  releasePendingPulseCardOAuth,
} from './pulse-card-pending-oauth.js';

import hasActivePulseCardBasicConsent
  from './pulse-card-consent-status.js';

import getPulseCardPromoConsentStatus
  from './pulse-card-promo-consent-status.js';

function sendError(res, status, message) {
  return res.status(status).json({
    error: message,
  });
}

export default async function handlePulseCardOAuthPending(
  req,
  res
) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return sendError(res, 405, 'Método no permitido.');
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

    if (identity.twitchUserId !== pending.twitchUserId) {
      throw new Error('PULSE_CARD_TWITCH_ID_MISMATCH');
    }

    const profile = await getPulseCardPublicProfile(
      pending.twitchUserId
    );

    if (profile.twitchUserId !== pending.twitchUserId) {
      throw new Error('PULSE_CARD_PROFILE_ID_MISMATCH');
    }

    const [
      basicConsentActive,
      promoConsentStatus,
    ] = await Promise.all([
      hasActivePulseCardBasicConsent(
        pending.twitchUserId
      ),
      getPulseCardPromoConsentStatus(
        pending.twitchUserId
      ),
    ]);

    const promoConsentActive =
      promoConsentStatus.active === true &&
      promoConsentStatus.eventType === 'promo_granted';

    const promoConsentVersion =
      promoConsentActive
        ? promoConsentStatus.version
        : null;

    return res.status(200).json({
      status: 'consent_required',
      creator: profile,
      basicConsentActive,
      promoConsentActive,
      promoConsentVersion,
      expiresAt: pending.expiresAt,
    });
  } catch (error) {
    console.error(
      'Error al recuperar la operación OAuth pendiente:',
      error?.message || 'UNKNOWN_ERROR'
    );

    return sendError(
      res,
      502,
      'No se ha podido recuperar la conexión con Twitch. Puedes intentarlo de nuevo.'
    );
  } finally {
    if (pending) {
      await releasePendingPulseCardOAuth({
        pendingToken,
        claimToken: pending.claimToken,
      }).catch(() => false);
    }
  }
}
