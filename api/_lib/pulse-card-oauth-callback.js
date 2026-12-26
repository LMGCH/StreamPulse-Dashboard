
import {
  exchangePulseCardAuthorizationCode,
  validatePulseCardUserToken,
  getPulseCardPublicProfile,
} from './pulse-card-oauth.js';

import {
  validatePulseCardOAuthState,
  buildClearPulseCardOAuthStateCookie,
} from './pulse-card-oauth-state.js';

import {
  buildPendingPulseCardCookie,
} from './pulse-card-pending-cookies.js';

import {
  createPendingPulseCardOAuth,
} from './pulse-card-pending-oauth.js';

import hasActivePulseCardBasicConsent
  from './pulse-card-consent-status.js';

import hasActivePulseCardPromoConsent
  from './pulse-card-promo-consent-status.js';

function setCookies(res, cookies) {
  res.setHeader('Set-Cookie', cookies);
}

function getQueryValue(value) {
  return typeof value === 'string' ? value : null;
}

function clearStateCookie(res) {
  setCookies(res, [
    buildClearPulseCardOAuthStateCookie(),
  ]);
}

function sendError(res, status, message) {
  return res.status(status).json({
    error: message,
  });
}

function getPulseCardFrontendRedirectUrl() {
  const configuredUrl = process.env.PULSE_CARD_FRONTEND_URL;

  if (!configuredUrl) {
    throw new Error('PULSE_CARD_FRONTEND_URL_MISSING');
  }

  let url;

  try {
    url = new URL(configuredUrl);
  } catch {
    throw new Error('PULSE_CARD_FRONTEND_URL_INVALID');
  }

  const isProduction =
    process.env.VERCEL === '1' ||
    process.env.NODE_ENV === 'production';

  if (
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    (
      isProduction
        ? url.protocol !== 'https:'
        : !(
            url.protocol === 'https:' ||
            (
              url.protocol === 'http:' &&
              ['localhost', '127.0.0.1'].includes(url.hostname)
            )
          )
    )
  ) {
    throw new Error('PULSE_CARD_FRONTEND_URL_INVALID');
  }

  return `${url.origin}/?pulse-card=continue`;
}

export default async function handlePulseCardOAuthCallback(
  req,
  res
) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    return sendError(res, 405, 'Método no permitido.');
  }

  const state = getQueryValue(req.query?.state);
  const code = getQueryValue(req.query?.code);
  const oauthError = getQueryValue(req.query?.error);

  const authorizationScope = getQueryValue(
    req.query?.scope
  );

  try {
    if (
      !state ||
      !validatePulseCardOAuthState(req, state)
    ) {
      clearStateCookie(res);

      return sendError(
        res,
        400,
        'La autenticación no ha podido validarse. Inicia el proceso de nuevo.'
      );
    }

    if (oauthError) {
      clearStateCookie(res);

      return sendError(
        res,
        400,
        'La autenticación con Twitch no se ha completado.'
      );
    }

    if (!code) {
      clearStateCookie(res);

      return sendError(
        res,
        400,
        'Twitch no ha devuelto un código de autorización válido.'
      );
    }

    if (authorizationScope !== '') {
      clearStateCookie(res);

      return sendError(
        res,
        400,
        'Twitch no ha confirmado la autorización sin permisos adicionales.'
      );
    }

    const tokens = await exchangePulseCardAuthorizationCode(
      code
    );

    const identity = await validatePulseCardUserToken(
      tokens.accessToken,
      {
        authorizationScope,
        tokenResponseScopes: tokens.scopes,
      }
    );

    const profile = await getPulseCardPublicProfile(
      identity.twitchUserId
    );

    if (
      profile.twitchUserId !== identity.twitchUserId
    ) {
      throw new Error('PULSE_CARD_TWITCH_ID_MISMATCH');
    }

    const [
      basicConsentActive,
      promoConsentActive,
    ] = await Promise.all([
      hasActivePulseCardBasicConsent(
        identity.twitchUserId
      ),
      hasActivePulseCardPromoConsent(
        identity.twitchUserId
      ),
    ]);

    const pending = await createPendingPulseCardOAuth({
      twitchUserId: identity.twitchUserId,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      oauthState: state,
    });

    setCookies(res, [
      buildPendingPulseCardCookie(
        pending.pendingToken
      ),
    ]);

    res.setHeader(
      'Location',
      getPulseCardFrontendRedirectUrl()
    );

    return res.status(302).send('');

  } catch (error) {
    clearStateCookie(res);

    console.error(
      'Error en callback OAuth de Pulse Card:',
      error?.message || 'UNKNOWN_ERROR'
    );

    return sendError(
      res,
      502,
      'No se ha podido completar la conexión con Twitch. Puedes intentarlo de nuevo.'
    );
  }
}
