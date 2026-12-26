
import {
  encryptPulseCardToken,
} from './pulse-card-crypto.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const HASH_PATTERN = /^[a-f0-9]{64}$/;

function validateSessionData({
  twitchUserId,
  sessionId,
  sessionHash,
  accessToken,
  refreshToken,
}) {
  if (
    typeof twitchUserId !== 'string' ||
    !/^[0-9]+$/.test(twitchUserId)
  ) {
    throw new Error('PULSE_CARD_TWITCH_USER_ID_INVALID');
  }

  if (
    typeof sessionId !== 'string' ||
    !UUID_PATTERN.test(sessionId)
  ) {
    throw new Error('PULSE_CARD_SESSION_ID_INVALID');
  }

  if (
    typeof sessionHash !== 'string' ||
    !HASH_PATTERN.test(sessionHash)
  ) {
    throw new Error('PULSE_CARD_SESSION_HASH_INVALID');
  }

  if (
    typeof accessToken !== 'string' ||
    !accessToken.trim() ||
    accessToken.length > 8192
  ) {
    throw new Error('PULSE_CARD_ACCESS_TOKEN_INVALID');
  }

  if (
    typeof refreshToken !== 'string' ||
    !refreshToken.trim() ||
    refreshToken.length > 8192
  ) {
    throw new Error('PULSE_CARD_REFRESH_TOKEN_INVALID');
  }
}

export default async function createPulseCardSession({
  twitchUserId,
  sessionId,
  sessionHash,
  accessToken,
  refreshToken,
}) {
  validateSessionData({
    twitchUserId,
    sessionId,
    sessionHash,
    accessToken,
    refreshToken,
  });

  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('SUPABASE_CONFIG_MISSING');
  }

  const encryptedAccessToken =
    encryptPulseCardToken(accessToken);

  const encryptedRefreshToken =
    encryptPulseCardToken(refreshToken);

  if (
    encryptedAccessToken.keyVersion !==
    encryptedRefreshToken.keyVersion
  ) {
    throw new Error('PULSE_CARD_ENCRYPTION_VERSION_MISMATCH');
  }

  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/pulse_card_create_session`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({
        p_twitch_user_id: twitchUserId,
        p_session_id: sessionId,
        p_session_hash: sessionHash,
        p_access_token_ciphertext:
          encryptedAccessToken.ciphertext,
        p_refresh_token_ciphertext:
          encryptedRefreshToken.ciphertext,
        p_encryption_key_version:
          String(encryptedAccessToken.keyVersion),
      }),
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `SUPABASE_PULSE_CARD_SESSION_HTTP_${response.status}`
    );
  }

  let expiresAt;

  try {
    expiresAt = await response.json();
  } catch {
    throw new Error('SUPABASE_PULSE_CARD_SESSION_INVALID_RESPONSE');
  }

  if (
    typeof expiresAt !== 'string' ||
    !Number.isFinite(Date.parse(expiresAt))
  ) {
    throw new Error('SUPABASE_PULSE_CARD_SESSION_INVALID_RESPONSE');
  }

  return {
    sessionId,
    expiresAt: new Date(expiresAt).toISOString(),
  };
}
