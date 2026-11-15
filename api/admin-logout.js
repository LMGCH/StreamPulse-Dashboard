
import {
    clearAdminSessionCookie,
    isAllowedAdminOrigin,
} from './lib/admin-auth.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método no permitido.' });
  }

  if (!isAllowedAdminOrigin(req)) {
    return res.status(403).json({ error: 'Origen no permitido.' });
  }

  clearAdminSessionCookie(res);

  return res.status(200).json({ authenticated: false });
}
