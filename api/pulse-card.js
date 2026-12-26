import {
  PULSE_CARD_BASIC_CONSENT_VERSION,
  PULSE_CARD_BASIC_CONSENT_TEXT,
  PULSE_CARD_PROMO_CONSENT_V2_VERSION,
  PULSE_CARD_PROMO_CONSENT_V2_TEXT,
} from './_lib/pulse-card-consent.js';

import handlePulseCardConsentRevoke
  from './_lib/pulse-card-consent-revoke-controller.js';

import handlePulseCardPromoConsent
  from './_lib/pulse-card-promo-consent-controller.js';

import handlePulseCardPromotionReviewList
  from './_lib/pulse-card-promotion-review-list-controller.js';

import handlePulseCardPromotionSubmit
  from './_lib/pulse-card-promotion-submit-controller.js';

import handlePulseCardSession
  from './_lib/pulse-card-session-controller.js';

import handlePulseCardShowcase
  from './_lib/pulse-card-showcase-controller.js';

import handlePulseCardCleanup
  from './_lib/pulse-card-cleanup.js';

import handlePulseCardOAuthCallback
  from './_lib/pulse-card-oauth-callback.js';

import handlePulseCardOAuthConsent
  from './_lib/pulse-card-consent-controller.js';

import handlePulseCardOAuthPending
  from './_lib/pulse-card-oauth-pending-controller.js';

import handlePulseCardOAuthStart
  from './_lib/pulse-card-oauth-start.js';

function handleConsentInfo(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');

    return res.status(405).json({
      error: 'Método no permitido.',
    });
  }

  return res.status(200).json({
    basic: {
      version: PULSE_CARD_BASIC_CONSENT_VERSION,
      text: PULSE_CARD_BASIC_CONSENT_TEXT,
    },
    promo: {
      version: PULSE_CARD_PROMO_CONSENT_V2_VERSION,
      text: PULSE_CARD_PROMO_CONSENT_V2_TEXT,
    },
  });
}

const ACTIONS = {
  'consent-info': handleConsentInfo,
  'consent-revoke': handlePulseCardConsentRevoke,
  'promo-consent': handlePulseCardPromoConsent,
  'promotion-review-list': handlePulseCardPromotionReviewList,
  'promotion-submit': handlePulseCardPromotionSubmit,
  session: handlePulseCardSession,
  showcase: handlePulseCardShowcase,
  cleanup: handlePulseCardCleanup,

  'oauth-callback': handlePulseCardOAuthCallback,
  'oauth-consent': handlePulseCardOAuthConsent,
  'oauth-pending': handlePulseCardOAuthPending,
  'oauth-start': handlePulseCardOAuthStart,
};

export default async function handler(req, res) {
  const action = req.query?.action;
  const selectedHandler = ACTIONS[action];

  if (!selectedHandler) {
    return res.status(404).json({
      error: 'Operación no encontrada.',
    });
  }

  return selectedHandler(req, res);
}
