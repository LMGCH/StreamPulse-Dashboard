import handlePulseCardOAuthCallback
  from './_lib/pulse-card-oauth-callback.js';

import handlePulseCardConsent
  from './_lib/pulse-card-consent-controller.js';

import handlePulseCardOAuthPending
  from './_lib/pulse-card-oauth-pending-controller.js';

import handlePulseCardOAuthStart
  from './_lib/pulse-card-oauth-start.js';

const ACTIONS = {
  callback: handlePulseCardOAuthCallback,
  consent: handlePulseCardConsent,
  pending: handlePulseCardOAuthPending,
  start: handlePulseCardOAuthStart,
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