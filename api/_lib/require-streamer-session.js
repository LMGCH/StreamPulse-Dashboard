
import {
  getStreamerSessionToken,
  readStreamerSession,
} from './streamer-session.js';

const REQUEST_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const TWITCH_LOGIN_PATTERN = /^[a-z0-9_]{1,25}$/;

function sendJson(res, status, code) {
  res.status(status).json({
    ok: false,
    code,
  });
}

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error('SUPABASE_CONFIG_MISSING');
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
    throw new Error('SUPABASE_CONFIG_INVALID');
  }

  return {
    url: parsed.origin,
    key,
  };
}

async function validateInvitationSession(config, requestId) {
  const response = await fetch(
    `${config.url}/rest/v1/rpc/validate_streamer_invitation_session`,
    {
      method: 'POST',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        p_request_id: requestId,
      }),
      signal: AbortSignal.timeout(10000),
    }
  );

  if (!response.ok) {
    throw new Error('INVITATION_SESSION_CHECK_FAILED');
  }

  return response.json();
}

export async function requireStreamerSession(
  req,
  res,
  requestId
) {
  res.setHeader('Cache-Control', 'no-store');

  const token = getStreamerSessionToken(req);
  const session = readStreamerSession(token);

  if (!session) {
    sendJson(res, 401, 'STREAMER_SESSION_REQUIRED');
    return null;
  }

  if (
    typeof requestId !== 'string' ||
    !REQUEST_ID_PATTERN.test(requestId) ||
    requestId.toLowerCase() !== session.requestId
  ) {
    sendJson(res, 401, 'STREAMER_SESSION_INVALID');
    return null;
  }

  if (!TWITCH_LOGIN_PATTERN.test(session.twitchLogin)) {
    sendJson(res, 401, 'STREAMER_SESSION_INVALID');
    return null;
  }

  try {
    const config = getSupabaseConfig();

    const invitation = await validateInvitationSession(
      config,
      session.requestId
    );

    if (
      !invitation ||
      invitation.ok !== true ||
      invitation.result !== 'valid'
    ) {
      sendJson(res, 403, 'STREAMER_INVITATION_UNAVAILABLE');
      return null;
    }

    if (
      typeof invitation.twitch_login !== 'string' ||
      invitation.twitch_login.toLowerCase() !== session.twitchLogin
    ) {
      sendJson(res, 403, 'STREAMER_INVITATION_UNAVAILABLE');
      return null;
    }

    return session;

  } catch (error) {
    console.error(
      '[require-streamer-session]',
      error?.message || 'UNKNOWN_ERROR'
    );

    sendJson(res, 503, 'STREAMER_SESSION_VERIFICATION_UNAVAILABLE');
    return null;
  }
}
