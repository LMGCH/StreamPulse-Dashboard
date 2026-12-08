
import {
  handleReleases,
  handleRumors,
} from './_lib/content-handlers.js';

const ACTIONS = {
  releases: handleReleases,
  rumors: handleRumors,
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
