
import {
  getAdminSessionToken,
  isValidAdminSession,
  isAllowedAdminOrigin,
} from './admin-auth.js';

const MAX_BODY_BYTES = 2048;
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

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}

function isMonday(dateString) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  return date.getUTCDay() === 1;
}

function addDays(dateString, days) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Método no permitido.' });
  }

  if (!isAllowedAdminOrigin(req)) {
    return sendJson(res, 403, { error: 'Origen no permitido.' });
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

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return sendJson(res, 400, { error: 'Datos no válidos.' });
    }

    const {
      twitchLogin,
      displayName,
      channelUrl,
      profileImageUrl,
      mainImagePath,
      description,
      consentConfirmed,
      startDate,
    } = body;

    const login = typeof twitchLogin === 'string'
      ? twitchLogin.trim().toLowerCase()
      : '';

    if (!/^[a-z0-9_]{1,25}$/.test(login)) {
      return sendJson(res, 400, {
        error: 'El nombre del canal de Twitch no es válido.',
      });
    }

    let parsedChannelUrl;

    try {
      parsedChannelUrl = new URL(channelUrl);
    } catch {
      return sendJson(res, 400, {
        error: 'La URL del canal de Twitch no es válida.',
      });
    }

    if (
      parsedChannelUrl.protocol !== 'https:' ||
      !['twitch.tv', 'www.twitch.tv'].includes(
        parsedChannelUrl.hostname.toLowerCase()
      ) ||
      parsedChannelUrl.port ||
      parsedChannelUrl.username ||
      parsedChannelUrl.password ||
      parsedChannelUrl.search ||
      parsedChannelUrl.hash ||
      !new RegExp(`^/${login}/?$`, 'i').test(parsedChannelUrl.pathname)
    ) {
      return sendJson(res, 400, {
        error: 'La URL debe corresponder al canal de Twitch verificado.',
      });
    }

    if (
      typeof displayName !== 'string' ||
      !displayName.trim() ||
      displayName.length > 100
    ) {
      return sendJson(res, 400, {
        error: 'El nombre público del creador no es válido.',
      });
    }

    if (
      typeof description !== 'string' ||
      !description.trim() ||
      description.trim().length > 600
    ) {
      return sendJson(res, 400, {
        error: 'La presentación debe tener entre 1 y 600 caracteres.',
      });
    }

    if (consentConfirmed !== true) {
      return sendJson(res, 400, {
        error: 'Es necesario confirmar el consentimiento del creador.',
      });
    }

    if (!isValidDate(startDate) || !isMonday(startDate)) {
      return sendJson(res, 400, {
        error: 'La fecha de publicación debe corresponder a un lunes.',
      });
    }

    if (
      typeof mainImagePath !== 'string' ||
      !ALLOWED_IMAGE_PATH.test(mainImagePath)
    ) {
      return sendJson(res, 400, {
        error: 'Primero debes subir una imagen válida a Supabase.',
      });
    }

    const config = getSupabaseConfig();

    if (!config) {
      return sendJson(res, 500, {
        error: 'Supabase no está configurado en el servidor.',
      });
    }
    
    // Verificar que la imagen existe en el bucket privado.
    const imageInfoResponse = await fetch(
      `${config.url}/storage/v1/object/info/streamer-images/${mainImagePath}`,
      {
        method: 'GET',
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
        },
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!imageInfoResponse.ok) {
      if (imageInfoResponse.status === 404) {
        return sendJson(res, 400, {
          error: 'La imagen no existe en el almacenamiento privado de Supabase. Vuelve a subirla.',
        });
      }

      console.error(
        'No se pudo verificar la imagen en Supabase Storage:',
        imageInfoResponse.status
      );

      return sendJson(res, 502, {
        error: 'No se ha podido verificar la imagen almacenada.',
      });
    }

    // Registrar la ficha mediante una única operación SQL transaccional.
    const response = await fetch(
      `${config.url}/rest/v1/rpc/register_featured_streamer`,
      {
        method: 'POST',
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          p_twitch_login: login,
          p_display_name: displayName.trim(),
          p_profile_image_url:
            typeof profileImageUrl === 'string' &&
            profileImageUrl.startsWith('https://')
              ? profileImageUrl
              : null,
          p_main_image_path: mainImagePath,
          p_description: description.trim(),
          p_start_date: startDate,
        }),
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!response.ok) {
      const details = await response.text();

      console.error(
        'Error al registrar la ficha mediante RPC:',
        response.status,
        details.slice(0, 300)
      );

      return sendJson(res, 502, {
        error: 'Supabase no ha podido registrar la ficha.',
      });
    }

    const result = await response.json();

    if (result?.ok === false) {
      const conflicts = {
        occupied_week:
          'Esta semana ya tiene una ficha programada o publicada.',
        duplicate_channel:
          'Este canal ya tiene una ficha programada o publicada.',
        previous_week:
          'Este canal ya fue destacado la semana anterior y no puede repetirse en semanas consecutivas.',
        active_invitation:
          'Este canal tiene una invitación activa y no puede programarse todavía.',
        revoked:
          'Este canal tiene una invitación revocada y no puede publicarse.',
      };

      const message = conflicts[result.error_code];

      if (!message) {
        console.error(
          'La función SQL devolvió un conflicto desconocido:',
          result.error_code
        );

        return sendJson(res, 502, {
          error: 'Supabase ha devuelto una respuesta no reconocida.',
        });
      }

      return sendJson(res, 409, { error: message });
    }

    if (
      result?.ok !== true ||
      !result.id ||
      result.status !== 'scheduled' ||
      result.start_date !== startDate ||
      result.end_date !== addDays(startDate, 6)
    ) {
      console.error(
        'Respuesta inesperada al registrar la ficha:',
        result
      );

      return sendJson(res, 502, {
        error: 'Supabase no ha confirmado el guardado de la ficha.',
      });
    }

    return sendJson(res, 201, {
      saved: true,
      status: result.status,
      id: result.id,
      startDate: result.start_date,
      endDate: result.end_date,
      message: 'Ficha guardada y pendiente de publicación.',
    });
  } catch (error) {
    console.error('Error en featured-streamer:', error.message);

    return sendJson(res, 502, {
      error: 'No se ha podido guardar la ficha.',
    });
  }
}
