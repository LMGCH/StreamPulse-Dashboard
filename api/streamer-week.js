
import publicHandler from './_lib/featured-streamer-public.js';
import cronHandler from './_lib/featured-streamer-cron.js';
import pioneersHandler from './_lib/featured-streamer-pioneers.js';

const ACTIONS = {
  public: publicHandler,
  cron: cronHandler,
  pioneers: pioneersHandler,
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
