import {
    getPulseCardSessionToken,
    validatePulseCardSession,
    touchPulseCardSession,
    clearPulseCardSessionCookie,
    buildPulseCardSessionCookie,
  } from './pulse-card-session.js';

  import getPulseCardPromotionRejections
    from './pulse-card-promotion-rejections.js';

  import getPulseCardCreator
    from './pulse-card-creator-read-service.js';

  import getPulseCardPromoConsentStatus
    from './pulse-card-promo-consent-status.js';

  function sendError(res, status, message) {
    return res.status(status).json({
      error: message,
    });
  }

  function sendUnauthenticated(res) {
    clearPulseCardSessionCookie(res);

    return res.status(200).json({
      status: 'unauthenticated',
    });
  }

  export default async function handlePulseCardSession(
    req,
    res
  ) {
    res.setHeader('Cache-Control', 'no-store');

    if (req.method !== 'POST') {
      return sendError(res, 405, 'Método no permitido.');
    }

    const sessionToken = getPulseCardSessionToken(req);

    if (!sessionToken) {
      return sendUnauthenticated(res);
    }

    try {
      const session = await validatePulseCardSession(
        sessionToken
      );

      if (!session) {
        return sendUnauthenticated(res);
      }

      const expiresAt = await touchPulseCardSession(
        sessionToken
      );

      if (!expiresAt) {
        return sendUnauthenticated(res);
      }

      const promotionRejections = await getPulseCardPromotionRejections(
        session.twitchUserId
      );

      const creator = await getPulseCardCreator(
        session.twitchUserId
      );

      if (!creator) {
        throw new Error('PULSE_CARD_CREATOR_NOT_FOUND');
      }

      const promoConsentStatus =
        await getPulseCardPromoConsentStatus(session.twitchUserId);

      if (
        !promoConsentStatus ||
        typeof promoConsentStatus.active !== 'boolean' ||
        !(
          promoConsentStatus.version === null ||
          typeof promoConsentStatus.version === 'string'
        ) ||
        !(
          promoConsentStatus.eventType === null ||
          typeof promoConsentStatus.eventType === 'string'
        ) ||
        (
          promoConsentStatus.active &&
          (
            promoConsentStatus.eventType !== 'promo_granted' ||
            !promoConsentStatus.version
          )
        ) ||
        (
          !promoConsentStatus.active &&
          promoConsentStatus.eventType === 'promo_granted'
        )
      ) {
        throw new Error(
          'PULSE_CARD_PROMO_CONSENT_STATUS_INCONSISTENT'
        );
      }

      const promoConsentActive = promoConsentStatus.active;

      const promoConsentVersion =
        promoConsentActive
          ? promoConsentStatus.version
          : null;

      res.setHeader(
        'Set-Cookie',
        buildPulseCardSessionCookie(sessionToken, expiresAt)
      );

      return res.status(200).json({
        status: 'authenticated',
        creator,
        basicConsentActive: true,
        promoConsentActive,
        promoConsentVersion,
        promotionRejections,
        expiresAt,
      });

    } catch (error) {
      console.error(
        'Error al recuperar la sesión Pulse Card:',
        error?.message || 'UNKNOWN_ERROR'
      );

      return sendError(
        res,
        502,
        'No se ha podido comprobar tu sesión. Inténtalo de nuevo.'
      );
    }
  }
