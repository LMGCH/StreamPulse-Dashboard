
import {
  getTwitchConfig,
  extractChannelLogin,
  verifyChannel,
} from './_lib/twitch.js';

import { requireStreamerSession } from './_lib/require-streamer-session.js';

const MAX_BODY_BYTES = 12_000;
const SCRIPT_URL = process.env.STREAMPULSE_SCRIPT_URL;
const SCRIPT_SECRET = process.env.STREAMPULSE_SECRET;
const SIMULAR_AUTORIZACION =
  process.env.STREAMPULSE_SIMULATE_AUTH === 'true' &&
  process.env.NODE_ENV !== 'production' &&
  process.env.VERCEL !== '1';

const AUTHORIZATION_VERSION = 'STREAMER-SEMANA-v2.0';

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function validEmail(value) {
  return (
    typeof value === 'string' &&
    value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  );
}

function validTwitchUrl(value) {
  if (typeof value !== 'string' || value.length > 300) return null;

  const match = value.trim().match(
    /^https:\/\/(?:www\.)?twitch\.tv\/([a-zA-Z0-9_]{1,25})\/?$/i
  );

  return match ? `https://www.twitch.tv/${match[1]}` : null;
}

function validOptionalUrl(value) {
  if (value === undefined || value === null || value === '') {
    return '';
  }

  if (typeof value !== 'string' || value.length > 1000) return null;

  try {
    const url = new URL(value.trim());

    if (url.protocol !== 'https:') return null;

    return url.toString();
  } catch {
    return null;
  }
}

function respond(res, status, data) {
  return res.status(status).json(data);
}

async function completeStreamerInvitation(requestId) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('SUPABASE_CONFIG_MISSING');
  }

  const parsedUrl = new URL(supabaseUrl);

  if (
    parsedUrl.protocol !== 'https:' ||
    parsedUrl.username ||
    parsedUrl.password ||
    parsedUrl.port ||
    parsedUrl.pathname !== '/' ||
    parsedUrl.search ||
    parsedUrl.hash
  ) {
    throw new Error('SUPABASE_CONFIG_INVALID');
  }

  const response = await fetch(
    `${parsedUrl.origin}/rest/v1/rpc/complete_streamer_invitation`,
    {
      method: 'POST',
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        p_request_id: requestId,
      }),
      signal: AbortSignal.timeout(10_000),
    }
  );

  if (!response.ok) {
    let errorData = null;

    try {
      errorData = await response.json();
    } catch {
      // La respuesta HTTP no contenía JSON válido.
    }

    console.error(
      '[StreamPulse] Supabase rechazó el cierre de la invitación:',
      {
        requestId,
        httpStatus: response.status,
        responseCode: errorData?.code || null,
        responseMessage: errorData?.message || null,
      }
    );

    throw new Error(`INVITATION_COMPLETION_HTTP_${response.status}`);
  }

  const result = await response.json();

  if (
    result?.ok !== true ||
    !['completed', 'already_completed'].includes(result.result)
  ) {
    console.error(
      '[StreamPulse] Supabase respondió, pero no confirmó el cierre:',
      {
        requestId,
        result: result?.result || null,
        ok: result?.ok === true,
      }
    );

    throw new Error(
      result?.result || 'INVITATION_COMPLETION_REJECTED'
    );
  }

  console.info(
    '[StreamPulse] Invitación cerrada correctamente:',
    {
      requestId,
      result: result.result,
    }
  );

  return result;
}

function isUuidV4(value) {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return respond(res, 405, {
      ok: false,
      code: 'METHOD_NOT_ALLOWED',
    });
  }

  if (!SCRIPT_URL || !SCRIPT_SECRET) {
    return respond(res, 500, {
      ok: false,
      code: 'SERVER_CONFIG_ERROR',
    });
  }

  const contentLength = Number(req.headers['content-length'] || 0);

  if (
    !Number.isFinite(contentLength) ||
    contentLength < 0 ||
    contentLength > MAX_BODY_BYTES
  ) {
    return respond(res, 413, {
      ok: false,
      code: 'REQUEST_TOO_LARGE',
    });
  }

  let body = req.body;

  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return respond(res, 400, {
        ok: false,
        code: 'INVALID_JSON',
      });
    }
  }

  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body)
  ) {
    return respond(res, 400, {
      ok: false,
      code: 'INVALID_JSON',
    });
  }

  let bodySize;

  try {
    bodySize = Buffer.byteLength(JSON.stringify(body), 'utf8');
  } catch {
    return respond(res, 400, {
      ok: false,
      code: 'INVALID_REQUEST',
    });
  }

  if (bodySize > MAX_BODY_BYTES) {
    return respond(res, 413, {
      ok: false,
      code: 'REQUEST_TOO_LARGE',
    });
  }

  if (cleanText(body.website, 200)) {
    return respond(res, 400, {
      ok: false,
      code: 'INVALID_REQUEST',
    });
  }

  const requestId = cleanText(body.requestId, 36);
  const uploadId = cleanText(body.uploadId, 36);

  if (!isUuidV4(requestId)) {
    return respond(res, 400, {
      ok: false,
      code: 'INVALID_REQUEST_ID',
    });
  }

  const streamerSession = await requireStreamerSession(
    req,
    res,
    requestId
  );

  if (!streamerSession) {
    return;
  }

  const aliasRecibido = cleanText(body.alias, 80);
  const canal = validTwitchUrl(body.canal);
  const email = cleanText(body.email, 254);
  const nombreLegal = cleanText(body.nombreLegal, 150);
  const comentarios = cleanText(body.comentarios, 1500);

  const descripcion = cleanText(body.descripcion, 2000);

  if (!descripcion) {
    return respond(res, 400, {
      ok: false,
      code: 'MISSING_DESCRIPTION',
      message: 'El texto de presentación es obligatorio.',
    });
  }

  const enlaceImagen = validOptionalUrl(body.enlaceImagen);
  const imagenOriginalId = cleanText(body.imagenOriginalId, 100);
  if (enlaceImagen === null) {
    return respond(res, 400, {
      ok: false,
      code: 'INVALID_URL',
      message: 'La URL de la imagen no es válida.',
    });
  }
  if (!imagenOriginalId) {
    return respond(res, 400, {
      ok: false,
      code: 'MISSING_IMAGE',
      message: 'No se ha podido confirmar el almacenamiento de la imagen original.',
    });
  }
  if (!isUuidV4(uploadId)) {
    return respond(res, 400, {
      ok: false,
      code: 'INVALID_UPLOAD_ID',
    });
  }

  const permisosRecibidos =
    body.permisos &&
    typeof body.permisos === 'object' &&
    !Array.isArray(body.permisos)
      ? body.permisos
      : {};

  const permisos = {
    enlaceCanal: permisosRecibidos.enlaceCanal === true,
    presentacion: permisosRecibidos.presentacion === true,
    avatar: permisosRecibidos.avatar === true,
    fotografia: permisosRecibidos.fotografia === true,
  };

  const mayorEdad = body.mayorEdad === true;

  const tienePermisoPublicacion =
    permisos.enlaceCanal &&
    permisos.presentacion &&
    permisos.avatar &&
    permisos.fotografia;

    if (
      !aliasRecibido ||
      !canal ||
      !validEmail(email) ||
      !nombreLegal ||
      !mayorEdad ||
      body.acepta !== true ||
      !tienePermisoPublicacion
    ) {
      return respond(res, 400, {
        ok: false,
        code: 'INVALID_REQUEST',
      });
    }

  // Verificación real del canal en el servidor.
  const configTwitch = getTwitchConfig();

  if (!configTwitch) {
    return respond(res, 500, {
      ok: false,
      code: 'TWITCH_CONFIG_ERROR',
    });
  }

  const loginSolicitado = extractChannelLogin(canal);

  if (!loginSolicitado) {
    return respond(res, 400, {
      ok: false,
      code: 'INVALID_TWITCH_CHANNEL',
    });
  }

  if (
    loginSolicitado.toLowerCase() !==
    streamerSession.twitchLogin.toLowerCase()
  ) {
    return respond(res, 403, {
      ok: false,
      code: 'STREAMER_INVITATION_UNAVAILABLE',
    });
  }

  let verificacionTwitch;

  try {
    verificacionTwitch = await verifyChannel(
      loginSolicitado,
      configTwitch
    );
  } catch (error) {
    console.error(
      'Error verificando Twitch en submit-streamer-application:',
      error.name ?? 'Error'
    );

    return respond(res, 502, {
      ok: false,
      code: 'TWITCH_VERIFICATION_UNAVAILABLE',
      message: 'No se ha podido verificar el canal. Inténtalo de nuevo.',
    });
  }

  if (!verificacionTwitch.found) {
    return respond(res, 400, {
      ok: false,
      code: 'TWITCH_CHANNEL_NOT_FOUND',
      message: 'No hemos encontrado ese canal en Twitch.',
    });
  }

  const canalVerificado = verificacionTwitch.channel;

  if (
    canalVerificado.login.toLowerCase() !== loginSolicitado ||
    aliasRecibido.trim().toLowerCase() !==
      canalVerificado.displayName.trim().toLowerCase()
  ) {
    return respond(res, 400, {
      ok: false,
      code: 'TWITCH_CHANNEL_MISMATCH',
      message: 'Los datos del canal no coinciden con la información oficial de Twitch.',
    });
  }

  // No confiamos en el alias ni en el avatar enviados por el navegador.
  const alias = canalVerificado.displayName;
  const enlaceAvatar = validOptionalUrl(
    canalVerificado.profileImageUrl
  );

  if (enlaceAvatar === null) {
    return respond(res, 502, {
      ok: false,
      code: 'TWITCH_AVATAR_INVALID',
    });
  }

  const payload = {
    secret: SCRIPT_SECRET,
    type: 'streamer_application',
    requestId,
    uploadId,
    authorizationVersion: AUTHORIZATION_VERSION,
    mayorEdad,
    acepta: true,
    alias,
    canal: canalVerificado.channelUrl,
    email,
    nombreLegal,
    permisos,
    comentarios,
    enlaceAvatar,
    enlaceImagen,
    imagenOriginalId,
    descripcion,
  };

  if (SIMULAR_AUTORIZACION) {
    console.warn('[StreamPulse] AUTORIZACIÓN SIMULADA. No se contactará con Apps Script ni se cerrará la invitación.', {
      requestId,
    });

    return respond(res, 200, {
      ok: true,
      requestId,
      authorizationVersion: AUTHORIZATION_VERSION,
      receivedAt: new Date().toISOString(),
      simulated: true,
    });
  }

  try {
    const response = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: AbortSignal.timeout(15_000),
    });

    const result = await response.json().catch(() => null);

    // Apps Script confirma que la autorización ya está registrada.
    if (result?.authorization_registered === true) {
      console.info(
        '[StreamPulse] Apps Script confirmó el registro de autorización:',
        {
          requestId,
          httpStatus: response.status,
          appScriptOk: result.ok === true,
          appScriptCode: result.code || null,
        }
      );

      try {
        await completeStreamerInvitation(requestId);
      } catch (error) {
        console.error(
          '[StreamPulse] Autorización registrada, pero no se pudo cerrar la invitación:',
          {
            requestId,
            error: error?.message || 'UNKNOWN_ERROR',
          }
        );

        return respond(res, 503, {
          ok: false,
          code: 'AUTHORIZATION_REGISTERED_COMPLETION_PENDING',
          authorization_registered: true,
          requestId,
        });
      }

      const allowedPendingCodes = new Set([
        'PDF_RETRY_ALLOWED',
        'MANUAL_REVIEW_REQUIRED',
      ]);

      const deliveryStatus = result.ok === true
        ? 'sent'
        : 'pending_review';

      return respond(res, 200, {
        ok: true,
        authorization_registered: true,
        requestId,
        authorizationVersion: AUTHORIZATION_VERSION,
        receivedAt: result.receivedAt || null,
        deliveryStatus,
        noticeCode: deliveryStatus === 'pending_review' &&
          allowedPendingCodes.has(result.code)
            ? result.code
            : null,
      });
    }
    // Una respuesta exitosa sin confirmación de registro no es válida.
    if (result?.ok === true) {
      return respond(res, 502, {
        ok: false,
        code: 'REGISTRATION_RESPONSE_INVALID',
      });
    }

    // La autorización todavía no está registrada.
    if (!response.ok || !result?.ok) {
      console.warn('[StreamPulse] Fallo en Apps Script:', {
        httpStatus: response.status,
        responseCode: result?.code || 'NO_CODE_OR_INVALID_JSON',
        responseOk: result?.ok === true,
        responseDetails: result?.details || null,
      });

      const allowedCodes = new Set([
        'DAILY_LIMIT_REACHED',
        'MAIL_QUOTA_EXHAUSTED',
        'MANUAL_REVIEW_REQUIRED',
        'REQUEST_ID_CONFLICT',
        'REGISTRY_UNAVAILABLE',
        'PDF_RETRY_ALLOWED',
      ]);

      const code = allowedCodes.has(result?.code)
        ? result.code
        : 'REGISTRATION_FAILED';

      return respond(res, 502, { ok: false, code });
    }
  } catch (error) {
    console.warn('[StreamPulse] Error de conexión con Apps Script:', {
      errorName: error?.name || 'UnknownError',
    });

    return respond(res, 502, {
      ok: false,
      code: 'REGISTRATION_UNAVAILABLE',
    });
  }
}
