import {
  getTwitchConfig,
  extractChannelLogin,
  verifyChannel,
} from './_lib/twitch.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');

    return res.status(405).json({
      error: 'Método no permitido.',
    });
  }

  try {
    let body = req.body;

    if (typeof body === 'string') {
      if (Buffer.byteLength(body, 'utf8') > 2048) {
        return res.status(413).json({
          error: 'La petición es demasiado grande.',
        });
      }

      try {
        body = JSON.parse(body);
      } catch {
        return res.status(400).json({
          error: 'La petición no contiene JSON válido.',
        });
      }
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({
        error: 'Datos de la petición no válidos.',
      });
    }

    const login = extractChannelLogin(body.channelUrl);

    if (!login) {
      return res.status(400).json({
        error: 'Introduce la URL de un canal válido de Twitch.',
      });
    }

    const config = getTwitchConfig();

    if (!config) {
      return res.status(500).json({
        error: 'La verificación de Twitch no está configurada en el servidor.',
      });
    }

    const result = await verifyChannel(login, config);

    if (!result.found) {
      return res.status(404).json({
        found: false,
        error: 'No hemos encontrado ese canal en Twitch. Comprueba el enlace.',
      });
    }

    return res.status(200).json(result);
  } catch (error) {
    console.error(
      'Error en /api/verify-streamer:',
      error.name ?? 'Error'
    );

    return res.status(502).json({
      error: 'Twitch no está disponible para verificar el canal ahora mismo. Inténtalo de nuevo.',
    });
  }
}