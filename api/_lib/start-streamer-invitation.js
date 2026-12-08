
import {
  getAdminSessionToken,
  isValidAdminSession,
  isAllowedAdminOrigin,
} from './admin-auth.js';

import {
  verifyPreparationReceipt,
} from './invitation-receipt.js';

function sendJson(res, status, data) {
  return res.status(status).json(data);
}

function getInvitationSecret() {
  const secret = process.env.STREAMPULSE_INVITATION_SECRET;

  if (!secret || secret.length < 64) {
    throw new Error('Falta configurar la clave de invitaciones.');
  }

  return secret;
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

  try {
    const token = getAdminSessionToken(req);

    if (!token || !(await isValidAdminSession(token))) {
      return sendJson(res, 401, {
        error: 'Sesión administrativa no válida.',
      });
    }

    const receipt = req.body?.preparation_receipt;

    const payload = verifyPreparationReceipt(
      receipt,
      getInvitationSecret()
    );

    if (!payload) {
      return sendJson(res, 400, {
        error: 'El justificante no es válido o ha caducado.',
      });
    }

    const validUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (
      !validUuid.test(payload.request_id) ||
      !/^[a-z0-9_]{1,25}$/.test(payload.twitch_login) ||
      typeof payload.email !== 'string' ||
      payload.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email) ||
      typeof payload.contact_email !== 'string' ||
      payload.contact_email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.contact_email) ||
      !Number.isFinite(payload.email_updated_at) ||
      payload.email_updated_at !== payload.prepared_at ||
      typeof payload.password_hash !== 'string' ||
      !/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/i.test(payload.password_hash)
    ) {
      return sendJson(res, 400, {
        error: 'Los datos del justificante no son válidos.',
      });
    }

    const config = getSupabaseConfig();

    const response = await fetch(
      `${config.url}/rest/v1/rpc/start_streamer_invitation`,
      {
        method: 'POST',
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          p_request_id: payload.request_id,
          p_twitch_login: payload.twitch_login,
          p_email: payload.email,
          p_contact_email: payload.contact_email,
          p_email_updated_at: new Date(
            payload.email_updated_at
          ).toISOString(),
          p_password_hash: payload.password_hash,
        }),
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!response.ok) {
      throw new Error(
        `Error ejecutando la función SQL: ${response.status}`
      );
    }

    const result = await response.json();

    if (!result || result.ok !== true) {
      const conflicts = {
        revoked: 'Este canal tiene una invitación bloqueada.',
        active_invitation: 'Este canal ya tiene una invitación activa.',
        editorial_conflict:
          'Este canal tiene una ficha editorial programada o publicada.',
        duplicate_request:
          'El identificador de esta invitación ya ha sido utilizado.',
      };

      const message = conflicts[result?.error_code];

      if (message) {
        return sendJson(res, 409, {
          error: message,
        });
      }

      throw new Error(
        `La función SQL rechazó la operación: ${result?.error_code || 'respuesta desconocida'}`
      );
    }

    return sendJson(res, 200, {
      ok: true,
      request_id: result.request_id,
      twitch_login: result.twitch_login,
      status: result.status,
      sent_at: result.sent_at,
      expires_at: result.expires_at,
      confirmation_available_at:
        result.confirmation_available_at,
    });

  } catch (error) {
    console.error(
      '[start-streamer-invitation]',
      error?.message || error
    );

    return sendJson(res, 500, {
      error: 'No se pudo registrar el envío de la invitación.',
    });
  }
}
