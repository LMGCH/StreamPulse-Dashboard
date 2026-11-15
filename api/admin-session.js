
import {
  getAdminSessionToken,
  isValidAdminSession,
} from './lib/admin-auth.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método no permitido.' });
  }

  try {
    const token = getAdminSessionToken(req);
    const authenticated = token
      ? isValidAdminSession(token)
      : false;

    return res.status(200).json({ authenticated });
  } catch (error) {
    console.error('Error comprobando la sesión administrativa:', error.message);
    return res.status(500).json({ error: 'No se pudo comprobar la sesión.' });
  }
}
