import {
  getAdminSessionToken,
  isValidAdminSession,
  isAllowedAdminOrigin,
} from './lib/admin-auth.js';
const MAX_BODY_BYTES = 4 * 1024 * 1024;
const MAX_CARD_IMAGE_BYTES = 2.5 * 1024 * 1024;
const IMAGE_URL_DURATION_SECONDS = 600;
const ALLOWED_IMAGE_PATH =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

const ALLOWED_STATUSES = new Set([
  'scheduled',
  'published',
  'archived',
]);
function validateCardImage(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const match = value.match(
    /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/
  );
  if (!match) {
    return null;
  }
  const format = match[1];
  const base64 = match[2];
  if (
    base64.length % 4 !== 0 ||
    base64.length > Math.ceil(MAX_CARD_IMAGE_BYTES / 3) * 4
  ) {
    return null;
  }
  const buffer = Buffer.from(base64, 'base64');
  if (
    buffer.length === 0 ||
    buffer.length > MAX_CARD_IMAGE_BYTES ||
    buffer.toString('base64') !== base64
  ) {
    return null;
  }
  const signatures = {
    png: Buffer.from([
      0x89, 0x50, 0x4e, 0x47,
      0x0d, 0x0a, 0x1a, 0x0a,
    ]),
    jpeg: Buffer.from([
      0xff, 0xd8, 0xff,
    ]),
  };
  if (!buffer.subarray(0, signatures[format].length).equals(
    signatures[format]
  )) {
    return null;
  }
  return {
    base64,
    mimeType: format === 'jpeg' ? 'image/jpeg' : 'image/png',
  };
}
function sendJson(res, status, data) {
  return res.status(status).json(data);
}
function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  return url && key ? { url, key } : null;
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, {
      error: 'Método no permitido.',
    });
  }
  if (!isAllowedAdminOrigin(req)) {
    return sendJson(res, 403, {
      error: 'Origen no permitido.',
    });
  }
  const token = getAdminSessionToken(req);
  if (!token || !isValidAdminSession(token)) {
    return sendJson(res, 401, {
      error: 'La sesión del administrador no es válida.',
    });
  }
  try {
    let body = req.body;
    if (typeof body === 'string') {
      if (Buffer.byteLength(body, 'utf8') > MAX_BODY_BYTES) {
        return sendJson(res, 413, {
          error: 'La petición es demasiado grande.',
        });
      }
      try {
        body = JSON.parse(body);
      } catch {
        return sendJson(res, 400, {
          error: 'La petición no contiene JSON válido.',
        });
      }
    }
    if (
      body &&
      typeof body === 'object' &&
      !Buffer.isBuffer(body) &&
      Buffer.byteLength(JSON.stringify(body), 'utf8') > MAX_BODY_BYTES
    ) {
      return sendJson(res, 413, {
        error: 'La petición es demasiado grande.',
      });
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return sendJson(res, 400, {
        error: 'Datos no válidos.',
      });
    }
    const validatedCardImage = validateCardImage(body.cardImage);
    if (!validatedCardImage) {
      return sendJson(res, 400, {
        error: 'La captura de la tarjeta no es válida o supera el tamaño permitido.',
      });
    }
    const { base64: cardImageBase64, mimeType: cardImageMimeType } =
      validatedCardImage;

    const id =
    typeof body.id === 'string'
      ? body.id.trim()
      : typeof body.id === 'number' &&
          Number.isSafeInteger(body.id) &&
          body.id > 0
        ? String(body.id)
        : '';
    if (!/^[1-9]\d{0,18}$/.test(id)) {
      return sendJson(res, 400, {
        error: 'El identificador de la ficha no es válido.',
      });
    }
    const config = getSupabaseConfig();
    if (!config) {
      return sendJson(res, 500, {
        error: 'Supabase no está configurado en el servidor.',
      });
    }
    // Recuperar exclusivamente la ficha solicitada.
    const queryUrl = new URL(
      `${config.url}/rest/v1/featured_streamer`
    );
    queryUrl.searchParams.set(
      'select',
      'id,twitch_login,display_name,channel_url,profile_image_url,main_image_url,description,start_date,end_date,status,consent_confirmed'
    );
    queryUrl.searchParams.set('id', `eq.${id}`);
    queryUrl.searchParams.set('limit', '2');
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
        'Error consultando la ficha para cortesía:',
        response.status
      );
      return sendJson(res, 502, {
        error: 'No se ha podido consultar la ficha.',
      });
    }
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length === 0) {
      return sendJson(res, 404, {
        error: 'No se ha encontrado la ficha solicitada.',
      });
    }
    if (rows.length !== 1) {
      return sendJson(res, 502, {
        error: 'La consulta no ha devuelto una ficha única.',
      });
    }
    const record = rows[0];
    if (
      record.consent_confirmed !== true ||
      !ALLOWED_STATUSES.has(record.status)
    ) {
      return sendJson(res, 409, {
        error: 'La ficha no cumple los requisitos para generar la cortesía.',
      });
    }
    if (
      typeof record.main_image_url !== 'string' ||
      !ALLOWED_IMAGE_PATH.test(record.main_image_url)
    ) {
      return sendJson(res, 409, {
        error: 'La ficha no contiene una imagen válida.',
      });
    }
    // Crear una URL temporal para recuperar la imagen privada.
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
          expiresIn: IMAGE_URL_DURATION_SECONDS,
        }),
        signal: AbortSignal.timeout(10000),
      }
    );
    if (!signResponse.ok) {
      console.error(
        'No se pudo generar la URL temporal para cortesía:',
        signResponse.status
      );
      return sendJson(res, 502, {
        error: 'No se ha podido recuperar la imagen de la ficha.',
      });
    }
    const signedData = await signResponse.json();
    if (
      typeof signedData.signedURL !== 'string' ||
      !signedData.signedURL.startsWith('/')
    ) {
      return sendJson(res, 502, {
        error: 'Supabase no ha devuelto una URL de imagen válida.',
      });
    }
    const imageUrl =
      `${config.url}/storage/v1${signedData.signedURL}`;

    const scriptUrl = process.env.STREAMPULSE_SCRIPT_URL;
    const secret = process.env.STREAMPULSE_SECRET;
    if (!scriptUrl || !secret) {
    return sendJson(res, 500, {
        error: 'La conexión con el servicio de cortesía no está configurada.',
    });
    }
    let scriptResponse;
    let scriptResult;
    try {
    scriptResponse = await fetch(scriptUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: {
        'Content-Type': 'application/json',
        },
        body: JSON.stringify({
        secret,
        type: 'streamer_courtesy_pdf',
        imageUrl,
        cardImageBase64,
        cardImageMimeType,
        streamer: {
            displayName: record.display_name,
            twitchLogin: record.twitch_login,
            channelUrl: record.channel_url,
            description: record.description,
            startDate: record.start_date,
            endDate: record.end_date,
            consentConfirmed: record.consent_confirmed,
            status: record.status,
        },
        }),
        signal: AbortSignal.timeout(30000),
    });
    const responseText = await scriptResponse.text();
    try {
    scriptResult = JSON.parse(responseText);
    } catch {
    throw new Error('APPS_SCRIPT_NON_JSON_RESPONSE');
    }
    } catch (error) {
    console.error('Error comunicando con Apps Script:', error);
    return sendJson(res, 502, {
        error: 'No se ha podido obtener el PDF desde el servicio de cortesía.',
    });
    }
    if (
    !scriptResponse.ok ||
    scriptResult?.ok !== true ||
    scriptResult?.mimeType !== 'application/pdf'
    ) {
    console.error(
        'Error devuelto por Apps Script:',
        scriptResult?.code || 'UNKNOWN_ERROR'
    );
    return sendJson(res, 502, {
        error: 'No se ha podido obtener el PDF desde el servicio de cortesía.',
    });
    }
    // Comprobar que la respuesta contiene Base64 válido.
    const pdfBase64 = scriptResult.pdfBase64;
    if (
    typeof pdfBase64 !== 'string' ||
    pdfBase64.length === 0 ||
    pdfBase64.length > Math.ceil((4 * 1024 * 1024) / 3) * 4 ||
    pdfBase64.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(pdfBase64)
    ) {
    return sendJson(res, 502, {
        error: 'La respuesta de Apps Script no contiene un PDF válido.',
    });
    }
    const pdfBuffer = Buffer.from(pdfBase64, 'base64');
    // Comprobar el encabezado real del archivo PDF.
    if (
      pdfBuffer.length === 0 ||
      pdfBuffer.length > 4 * 1024 * 1024 ||
      pdfBuffer.subarray(0, 5).toString('ascii') !== '%PDF-'
    ) {
      return sendJson(res, 502, {
        error: 'El archivo recibido no es un PDF válido o supera el tamaño permitido.',
      });
    }
    const fileName =
    'StreamPulse-cortesia-' +
    record.twitch_login +
    '-' +
    record.start_date +
    '.pdf';
    res.status(200);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
    'Content-Disposition',
    `attachment; filename="${fileName}"`
    );
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Cache-Control', 'no-store');
    return res.send(pdfBuffer);
  } catch (error) {
    console.error(
      'Error en featured-streamer-courtesy:',
      error.message
    );
    return sendJson(res, 502, {
      error: 'No se ha podido preparar la ficha para la cortesía.',
    });
  }
}