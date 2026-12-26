import prepareInvitationHandler from './_lib/prepare-streamer-invitation.js';
import startInvitationHandler from './_lib/start-streamer-invitation.js';
import verifyInvitationHandler from './_lib/verify-streamer-invitation.js';
import streamerInvitationSessionHandler from './_lib/streamer-invitation-session.js';
import streamerInvitationStatusHandler from './_lib/streamer-invitation-status.js';

const ACTIONS = {
  prepare: prepareInvitationHandler,
  start: startInvitationHandler,
  verify: verifyInvitationHandler,
  session: streamerInvitationSessionHandler,
  status: streamerInvitationStatusHandler,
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