
const ALLOWED_IMAGE_PATH =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

function sendJson(res, status, data) {
  return res.status(status).json(data);
}

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  return url && key ? { url, key } : null;
}

async function getSignedImageUrl(config, imagePath) {
  if (
    typeof imagePath !== 'string' ||
    !ALLOWED_IMAGE_PATH.test(imagePath)
  ) {
    return null;
  }

  try {
    const encodedPath = imagePath
      .split('/')
      .map(encodeURIComponent)
      .join('/');

    const response = await fetch(
      `${config.url}/storage/v1/object/sign/streamer-images/${encodedPath}`,
      {
        method: 'POST',
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          expiresIn: 3600,
        }),
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!response.ok) {
      console.error(
        'No se pudo generar la URL temporal de una imagen del tablón:',
        response.status
      );
      return null;
    }

    const signedData = await response.json();

    if (
      typeof signedData.signedURL !== 'string' ||
      !signedData.signedURL.startsWith('/')
    ) {
      return null;
    }

    return `${config.url}/storage/v1${signedData.signedURL}`;
  } catch (error) {
    console.error(
      'Error generando una URL temporal del tablón:',
      error.message
    );

    return null;
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');

    return sendJson(res, 405, {
      error: 'Método no permitido.',
    });
  }

  const config = getSupabaseConfig();

  if (!config) {
    return sendJson(res, 500, {
      error: 'Supabase no está configurado en el servidor.',
    });
  }

  try {
    const queryUrl = new URL(
      `${config.url}/rest/v1/featured_streamer`
    );

    queryUrl.searchParams.set(
      'select',
      'id,twitch_login,display_name,channel_url,profile_image_url,main_image_url,description,start_date,end_date'
    );

    queryUrl.searchParams.set(
      'status',
      'in.(published,archived)'
    );

    queryUrl.searchParams.set(
      'consent_confirmed',
      'eq.true'
    );

    queryUrl.searchParams.set(
      'order',
      'start_date.desc,id.desc'
    );

    queryUrl.searchParams.set('limit', '12');

    const response = await fetch(queryUrl, {
      method: 'GET',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      console.error(
        'Error consultando el historial de streamers:',
        response.status
      );

      return sendJson(res, 502, {
        error: 'No se ha podido consultar el historial de streamers.',
      });
    }

    const rows = await response.json();

    if (!Array.isArray(rows)) {
      return sendJson(res, 502, {
        error: 'La respuesta del historial no es válida.',
      });
    }

    const streamers = await Promise.all(
      rows.map(async (record) => {
        const imageUrl = await getSignedImageUrl(
          config,
          record.main_image_url
        );

        return {
          displayName: record.display_name,
          twitchLogin: record.twitch_login,
          channelUrl: record.channel_url,
          profileImageUrl: record.profile_image_url,
          imageUrl,
          description: record.description,
          startDate: record.start_date,
          endDate: record.end_date,
        };
      })
    );

    return sendJson(res, 200, {
      streamers,
    });
  } catch (error) {
    console.error(
      'Error en featured-streamer-pioneers:',
      error.message
    );

    return sendJson(res, 502, {
      error: 'No se ha podido recuperar el historial de streamers.',
    });
  }
}
