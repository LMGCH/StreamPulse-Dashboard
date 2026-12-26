
import {
  buildPulseCardAuthorizationUrl,
} from './pulse-card-oauth.js';

import {
  createPulseCardOAuthState,
} from './pulse-card-oauth-state.js';

export default async function handlePulseCardOAuthStart(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    return res.status(405).json({
      error: 'Método no permitido.',
    });
  }

  try {
    const state = createPulseCardOAuthState(res);
    const authorizationUrl =
      buildPulseCardAuthorizationUrl(state);

    res.setHeader('Location', authorizationUrl);

    return res.status(302).send('');
  } catch (error) {
    console.error(
      'Error al iniciar OAuth de Pulse Card:',
      error.message
    );

    return res.status(500).json({
      error: 'No se pudo iniciar la autenticación con Twitch.',
    });
  }
}
