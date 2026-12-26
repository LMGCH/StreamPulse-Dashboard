
import {
  createHash,
  randomBytes,
  randomUUID,
} from 'node:crypto';

import {
  encryptPulseCardToken,
  decryptPulseCardToken,
} from './pulse-card-crypto.js';

const USER_ID_PATTERN = /^[0-9]+$/;
const STATE_PATTERN = /^[a-f0-9]{64}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error('SUPABASE_CONFIG_MISSING');
  }

  return { url, key };
}

function hashValue(value) {
  return createHash('sha256')
    .update(value, 'utf8')
    .digest('hex');
}

async function callSupabaseRpc(functionName, args) {
  const config = getSupabaseConfig();

  const response = await fetch(
    `${config.url}/rest/v1/rpc/${functionName}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `SUPABASE_PULSE_CARD_PENDING_${functionName.toUpperCase()}_HTTP_${response.status}`
    );
  }

  try {
    return await response.json();
  } catch {
    throw new Error('PULSE_CARD_PENDING_INVALID_RESPONSE');
  }
}

function validatePendingToken(token) {
  return (
    typeof token === 'string' &&
    TOKEN_PATTERN.test(token)
  );
}

function validateClaimToken(token) {
  return (
    typeof token === 'string' &&
    TOKEN_PATTERN.test(token)
  );
}

export async function createPendingPulseCardOAuth({
  twitchUserId,
  accessToken,
  refreshToken,
  oauthState,
}) {
  if (
    typeof twitchUserId !== 'string' ||
    !USER_ID_PATTERN.test(twitchUserId)
  ) {
    throw new Error('PULSE_CARD_TWITCH_USER_ID_INVALID');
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

  if (
    typeof oauthState !== 'string' ||
    !STATE_PATTERN.test(oauthState)
  ) {
    throw new Error('PULSE_CARD_OAUTH_STATE_INVALID');
  }

  const pendingId = randomUUID();
  const pendingToken = randomBytes(32).toString('base64url');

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

  const expiresAt = await callSupabaseRpc(
    'pulse_card_create_pending_oauth',
    {
      p_pending_id: pendingId,
      p_pending_hash: hashValue(pendingToken),
      p_oauth_state_hash: hashValue(oauthState),
      p_twitch_user_id: twitchUserId,
      p_access_token_ciphertext:
        encryptedAccessToken.ciphertext,
      p_refresh_token_ciphertext:
        encryptedRefreshToken.ciphertext,
      p_encryption_key_version:
        String(encryptedAccessToken.keyVersion),
    }
  );

  if (
    typeof expiresAt !== 'string' ||
    !Number.isFinite(Date.parse(expiresAt))
  ) {
    throw new Error('PULSE_CARD_PENDING_EXPIRATION_INVALID');
  }

  return {
    pendingToken,
    expiresAt: new Date(expiresAt).toISOString(),
  };
}

export async function claimPendingPulseCardOAuth({
  pendingToken,
  oauthState,
}) {
  if (!validatePendingToken(pendingToken)) {
    return null;
  }

  if (
    typeof oauthState !== 'string' ||
    !STATE_PATTERN.test(oauthState)
  ) {
    return null;
  }

  const claimToken = randomBytes(32).toString('base64url');
  const pendingHash = hashValue(pendingToken);
  const claimHash = hashValue(claimToken);

  const result = await callSupabaseRpc(
    'pulse_card_claim_pending_oauth',
    {
      p_pending_hash: pendingHash,
      p_oauth_state_hash: hashValue(oauthState),
      p_claim_hash: claimHash,
    }
  );

  if (!Array.isArray(result) || result.length !== 1) {
    return null;
  }

  const pending = result[0];

  try {
    if (
      typeof pending.pending_id !== 'string' ||
      !UUID_PATTERN.test(pending.pending_id) ||
      typeof pending.twitch_user_id !== 'string' ||
      !USER_ID_PATTERN.test(pending.twitch_user_id) ||
      typeof pending.access_token_ciphertext !== 'string' ||
      typeof pending.refresh_token_ciphertext !== 'string' ||
      typeof pending.encryption_key_version !== 'string' ||
      !/^[1-9][0-9]*$/.test(pending.encryption_key_version) ||
      typeof pending.expires_at !== 'string' ||
      !Number.isFinite(Date.parse(pending.expires_at)) ||
      Date.parse(pending.expires_at) <= Date.now()
    ) {
      throw new Error('PULSE_CARD_PENDING_DATA_INVALID');
    }

    const keyVersion = Number(pending.encryption_key_version);

    if (!Number.isSafeInteger(keyVersion)) {
      throw new Error('PULSE_CARD_ENCRYPTION_VERSION_INVALID');
    }

    const accessToken = decryptPulseCardToken(
      pending.access_token_ciphertext,
      keyVersion
    );

    const refreshToken = decryptPulseCardToken(
      pending.refresh_token_ciphertext,
      keyVersion
    );

    return {
      pendingId: pending.pending_id,
      twitchUserId: pending.twitch_user_id,
      accessToken,
      refreshToken,
      claimToken,
      expiresAt: new Date(pending.expires_at).toISOString(),
    };
  } catch {
    await releasePendingPulseCardOAuth({
      pendingToken,
      claimToken,
    }).catch(() => {});

    throw new Error('PULSE_CARD_PENDING_DECRYPT_FAILED');
  }
}

export async function releasePendingPulseCardOAuth({
  pendingToken,
  claimToken,
}) {
  if (
    !validatePendingToken(pendingToken) ||
    !validateClaimToken(claimToken)
  ) {
    return false;
  }

  const result = await callSupabaseRpc(
    'pulse_card_release_pending_oauth',
    {
      p_pending_hash: hashValue(pendingToken),
      p_claim_hash: hashValue(claimToken),
    }
  );

  return result === true;
}

export async function completePendingPulseCardOAuth({
  pendingToken,
  claimToken,
}) {
  if (
    !validatePendingToken(pendingToken) ||
    !validateClaimToken(claimToken)
  ) {
    return false;
  }

  const result = await callSupabaseRpc(
    'pulse_card_delete_pending_oauth',
    {
      p_pending_hash: hashValue(pendingToken),
      p_claim_hash: hashValue(claimToken),
    }
  );

  return result === true;
}
