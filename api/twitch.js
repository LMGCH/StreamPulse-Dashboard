import pulseCardHandler from './_lib/twitch-pulse-card.js';
import verifyStreamerHandler from './_lib/verify-streamer.js';

const ACTIONS = {
  'pulse-card': pulseCardHandler,
  'verify-streamer': verifyStreamerHandler,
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