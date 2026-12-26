const ACTIONS = {
  'admin-login': () => import('./_lib/admin-login.js'),
  'admin-logout': () => import('./_lib/admin-logout.js'),
  'admin-session': () => import('./_lib/admin-session.js'),
  'featured-streamer': () => import('./_lib/featured-streamer.js'),
  'featured-streamer-calendar': () => import('./_lib/featured-streamer-calendar.js'),
  'featured-streamer-courtesy': () => import('./_lib/featured-streamer-courtesy.js'),
  'featured-streamer-courtesy-card': () => import('./_lib/featured-streamer-courtesy-card.js'),
  'featured-streamer-list': () => import('./_lib/featured-streamer-list.js'),
  'featured-streamer-pulse-card': () => import('./_lib/featured-streamer-pulse-card.js'),
  'pulse-card-promotion-moderate': () => import('./_lib/pulse-card-promotion-moderate-controller.js'),
  'upload-featured-streamer-image': () => import('./_lib/upload-featured-streamer-image.js'),
  'import-featured-streamer-image': () => import('./_lib/import-featured-streamer-image.js'),
};

export default async function handler(req, res) {
  const action = req.query?.action;
  const loadHandler = ACTIONS[action];

  if (!loadHandler) {
    return res.status(404).json({
      error: 'Operación no encontrada.',
    });
  }

  const { default: selectedHandler } = await loadHandler();

  return selectedHandler(req, res);
}