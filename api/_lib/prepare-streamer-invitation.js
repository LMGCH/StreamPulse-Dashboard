
import {
    randomUUID,
  } from 'node:crypto';

import {
createPreparationReceipt,
} from './invitation-receipt.js';

import {
  getAdminSessionToken,
  isValidAdminSession,
  isAllowedAdminOrigin,
} from './admin-auth.js';

import {
  generateInvitationPassword,
  hashInvitationPassword,
} from './invitation-auth.js';

import {
  getTwitchConfig,
  verifyChannel,
} from './twitch.js';

const RECEIPT_DURATION_MS = 60 * 60 * 1000;
const PUBLIC_APP_URL = (
  process.env.STREAMPULSE_PUBLIC_APP_URL ||
  'https://streampulsedashboard.vercel.app'
).replace(/\/+$/, '');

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


function isValidEmail(email) {
  return (
    typeof email === 'string' &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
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

async function getChannelInvitations(config, twitchLogin) {
  const url = new URL(
    `${config.url}/rest/v1/streamer_invitations`
  );

  url.search = new URLSearchParams({
    select: 'request_id,status,failed_attempts,expires_at,created_at',
    twitch_login: `eq.${twitchLogin}`,
    order: 'created_at.desc',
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
      `Error consultando invitaciones: ${response.status}`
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

    const {
      twitch_login,
      email,
      contact_email,
    } = req.body || {};

    const twitchLogin = (
      typeof twitch_login === 'string'
        ? twitch_login.trim().toLowerCase()
        : ''
    );

    const recipientEmail = (
      typeof email === 'string'
        ? email.trim()
        : ''
    );

    const contactEmail = (
      typeof contact_email === 'string'
        ? contact_email.trim()
        : ''
    );

    if (!/^[a-z0-9_]{1,25}$/.test(twitchLogin)) {
      return sendJson(res, 400, {
        error: 'El canal de Twitch no es válido.',
      });
    }

    if (!isValidEmail(recipientEmail)) {
      return sendJson(res, 400, {
        error: 'El correo del primer contacto no es válido.',
      });
    }

    if (!isValidEmail(contactEmail)) {
      return sendJson(res, 400, {
        error: 'El correo de respuesta no es válido.',
      });
    }

    const configSupabase = getSupabaseConfig();

    const invitations = await getChannelInvitations(
      configSupabase,
      twitchLogin
    );

    if (invitations.some(
      (invitation) => invitation.status === 'revoked'
    )) {
      return sendJson(res, 409, {
        error: 'Este canal tiene una invitación bloqueada.',
      });
    }

    const now = Date.now();

    const activeInvitation = invitations.find((invitation) => {
      if (invitation.status !== 'sent') {
        return false;
      }

      return (
        Number(invitation.failed_attempts) < 3 &&
        new Date(invitation.expires_at).getTime() > now
      );
    });

    if (activeInvitation) {
      return sendJson(res, 409, {
        error: 'Este canal ya tiene una invitación activa.',
      });
    }

    const configTwitch = getTwitchConfig();
    const channel = await verifyChannel(
      twitchLogin,
      configTwitch
    );

    if (!channel.found || channel.channel.login !== twitchLogin) {
      return sendJson(res, 404, {
        error: 'No se ha podido verificar el canal de Twitch.',
      });
    }

    const secret = getInvitationSecret();

    const requestId = randomUUID();
    const password = generateInvitationPassword();
    const passwordHash = await hashInvitationPassword(password);

    const preparedAt = Date.now();
    const emailUpdatedAt = preparedAt;
    const expiresAt = preparedAt + RECEIPT_DURATION_MS;

    const receiptPayload = {
      request_id: requestId,
      twitch_login: channel.channel.login,
      email: recipientEmail,
      contact_email: contactEmail,
      email_updated_at: emailUpdatedAt,
      password_hash: passwordHash,
      prepared_at: preparedAt,
      expires_at: expiresAt,
    };

    const preparationReceipt = createPreparationReceipt(
      receiptPayload,
      secret
    );

    const invitationUrl =
      `${PUBLIC_APP_URL}/autorizacion?invitation=${requestId}`;

    return sendJson(res, 200, {
      request_id: requestId,
      twitch_login: channel.channel.login,
      display_name: channel.channel.displayName,
      email: recipientEmail,
      contact_email: contactEmail,
      email_updated_at: new Date(emailUpdatedAt).toISOString(),
      password,
      invitation_url: invitationUrl,
      preparation_receipt: preparationReceipt,
      prepared_at: new Date(preparedAt).toISOString(),
      expires_at: new Date(expiresAt).toISOString(),
    });
  } catch (error) {
    console.error(
      '[prepare-streamer-invitation]',
      error?.message || error
    );

    return sendJson(res, 500, {
      error: 'No se pudo preparar la invitación.',
    });
  }
}
