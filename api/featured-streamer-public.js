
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

function getMadridDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  return Object.fromEntries(
    parts
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, Number(part.value)])
  );
}

function getCurrentWeekRange(referenceDate = new Date()) {
  const { year, month, day } = getMadridDateParts(referenceDate);

  const todayUtc = new Date(Date.UTC(year, month - 1, day));
  const dayOfWeek = todayUtc.getUTCDay();
  const daysSinceMonday = (dayOfWeek + 6) % 7;

  const monday = new Date(todayUtc);
  monday.setUTCDate(todayUtc.getUTCDate() - daysSinceMonday);

  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  const formatDate = (date) => date.toISOString().slice(0, 10);

  return {
    monday: formatDate(monday),
    sunday: formatDate(sunday),
  };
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

  const allowLocalWeekTest =
    process.env.NODE_ENV !== 'production' &&
    process.env.VERCEL_ENV !== 'production' &&
    process.env.STREAMPULSE_LOCAL_WEEK_TEST === 'true';

  let referenceDate = new Date();

  if (allowLocalWeekTest) {
    const requestedTestDate = new URL(
      req.url,
      'http://localhost'
    ).searchParams.get('testDate');

    if (requestedTestDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedTestDate)) {
      const [year, month, day] = requestedTestDate.split('-').map(Number);
      const candidate = new Date(Date.UTC(year, month - 1, day));

      if (
        candidate.getUTCFullYear() === year &&
        candidate.getUTCMonth() === month - 1 &&
        candidate.getUTCDate() === day
      ) {
        referenceDate = candidate;
      }
    }
  }

  try {
    // Consultar fichas correspondientes a la semana actual.
    const { monday, sunday } = getCurrentWeekRange(referenceDate);
    
    const queryUrl = new URL(
      `${config.url}/rest/v1/featured_streamer`
    );

    queryUrl.searchParams.set(
      'select',
      'id,twitch_login,display_name,channel_url,profile_image_url,main_image_url,description,start_date,end_date'
    );
    queryUrl.searchParams.set('status', 'in.(scheduled,published)');
    queryUrl.searchParams.set('consent_confirmed', 'eq.true');
    queryUrl.searchParams.set('start_date', `lte.${monday}`);
    queryUrl.searchParams.set('end_date', `gte.${sunday}`);
    queryUrl.searchParams.set(
      'order',
      'status.asc,start_date.desc,id.desc'
    );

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
        'Error consultando la ficha publicada:',
        response.status
      );

      return sendJson(res, 502, {
        error: 'No se ha podido consultar la ficha destacada.',
      });
    }

    const rows = await response.json();
    const record = Array.isArray(rows) ? rows[0] : null;

    if (!record) {
      return sendJson(res, 200, {
        streamer: null,
      });
    }

    let imageUrl = null;

    // Crear una URL temporal solo para una ruta válida del bucket privado.
    if (
      typeof record.main_image_url === 'string' &&
      ALLOWED_IMAGE_PATH.test(record.main_image_url)
    ) {
      const imagePath = record.main_image_url
        .split('/')
        .map(encodeURIComponent)
        .join('/');

      const signResponse = await fetch(
        `${config.url}/storage/v1/object/sign/streamer-images/${imagePath}`,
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

      if (signResponse.ok) {
        const signedData = await signResponse.json();

        if (
          typeof signedData.signedURL === 'string' &&
          signedData.signedURL.startsWith('/')
        ) {
          imageUrl = `${config.url}/storage/v1${signedData.signedURL}`;
        }
      } else {
        console.error(
          'No se pudo generar la URL temporal de la imagen:',
          signResponse.status
        );
      }
    }

    return sendJson(res, 200, {
      streamer: {
        displayName: record.display_name,
        twitchLogin: record.twitch_login,
        channelUrl: record.channel_url,
        profileImageUrl: record.profile_image_url,
        imageUrl,
        description: record.description,
        startDate: record.start_date,
        endDate: record.end_date,
      },
    });
  } catch (error) {
    console.error(
      'Error en featured-streamer-public:',
      error.message
    );

    return sendJson(res, 502, {
      error: 'No se ha podido recuperar la ficha destacada.',
    });
  }
}
