
import {
  verifyInvitationPassword,
} from './invitation-auth.js';

import {
  createStreamerSession,
  setStreamerSessionCookie,
} from './streamer-session.js';

const REQUEST_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const TWITCH_LOGIN_PATTERN = /^[a-z0-9_]{1,25}$/;

function sendJson(res, status, data) {
  return res.status(status).json(data);
}

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error('Falta configurar Supabase.');
  }

  const parsed = new URL(url);

  if (
    parsed.protocol !== 'https:' ||
    parsed.username ||
    parsed.password ||
    parsed.port ||
    parsed.pathname !== '/' ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error('La configuración de Supabase no es válida.');
  }

  return {
    url: parsed.origin,
    key,
  };
}

async function getInvitation(config, requestId) {
  const url = new URL(
    `${config.url}/rest/v1/streamer_invitations`
  );

  url.search = new URLSearchParams({
    select: 'request_id,twitch_login,password_hash,status,failed_attempts,access_count,expires_at,locked_until',
    request_id: `eq.${requestId}`,
    limit: '1',
  }).toString();

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(
      `Error consultando invitación: ${response.status}`
    );
  }

  const invitations = await response.json();

  return Array.isArray(invitations)
    ? invitations[0] || null
    : null;
}

async function callInvitationRpc(config, name, body) {
  const response = await fetch(
    `${config.url}/rest/v1/rpc/${name}`,
    {
      method: 'POST',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `Error ejecutando ${name}: ${response.status}`
    );
  }

  return response.json();
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');

    return sendJson(res, 405, {
      error: 'Método no permitido.',
    });
  }

  try {
    const requestId = req.body?.request_id;
    const password = req.body?.password;

    if (
      typeof requestId !== 'string' ||
      !REQUEST_ID_PATTERN.test(requestId) ||
      typeof password !== 'string' ||
      password.length === 0 ||
      password.length > 128
    ) {
      return sendJson(res, 400, {
        error: 'Los datos de acceso no son válidos.',
      });
    }

    const config = getSupabaseConfig();

    const invitation = await getInvitation(
      config,
      requestId
    );

    const unavailable = () => sendJson(res, 401, {
      error: 'La invitación no está disponible o los datos de acceso no son correctos.',
    });

    if (
      !invitation ||
      invitation.status !== 'sent' ||
      Number(invitation.access_count) >= 3 ||
      new Date(invitation.expires_at).getTime() <= Date.now() ||
      typeof invitation.password_hash !== 'string' ||
      !/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/i.test(invitation.password_hash) ||
      typeof invitation.twitch_login !== 'string' ||
      !TWITCH_LOGIN_PATTERN.test(invitation.twitch_login)
    ) {
      return unavailable();
    }

    if (
      invitation.locked_until &&
      new Date(invitation.locked_until).getTime() > Date.now()
    ) {
      return sendJson(res, 429, {
        error: 'Se han realizado demasiados intentos. Prueba de nuevo cuando termine el bloqueo temporal.',
      });
    }

    const passwordValid = await verifyInvitationPassword(
      password,
      invitation.password_hash
    );

    if (!passwordValid) {
      const failure = await callInvitationRpc(
        config,
        'register_streamer_invitation_failure',
        {
          p_request_id: requestId,
        }
      );

      if (
        !failure ||
        !['failure_registered', 'rate_limited'].includes(failure.result)
      ) {
        throw new Error(
          'No se pudo registrar el intento de acceso.'
        );
      }

      if (failure.result === 'rate_limited') {
        return sendJson(res, 429, {
          error: 'Se han realizado demasiados intentos. Prueba de nuevo cuando termine el bloqueo temporal.',
        });
      }

      return unavailable();
    }

    const access = await callInvitationRpc(
      config,
      'validate_streamer_invitation_access',
      {
        p_request_id: requestId,
        p_password_hash: invitation.password_hash,
      }
    );

    if (
      !access ||
      access.ok !== true ||
      access.result !== 'valid' ||
      access.twitch_login !== invitation.twitch_login ||
      !Number.isInteger(Number(access.access_count)) ||
      !Number.isInteger(Number(access.accesses_remaining))
    ) {
      return unavailable();
    }

    const session = createStreamerSession(
      requestId,
      invitation.twitch_login
    );

    setStreamerSessionCookie(
      res,
      session.token,
      session.maxAge
    );

    return sendJson(res, 200, {
      ok: true,
      twitch_login: invitation.twitch_login,
      accesses_remaining: Number(access.accesses_remaining),
    });

  } catch (error) {
    console.error(
      '[verify-streamer-invitation]',
      error?.message || error
    );

    return sendJson(res, 500, {
      error: 'No se pudo verificar la invitación.',
    });
  }
}
