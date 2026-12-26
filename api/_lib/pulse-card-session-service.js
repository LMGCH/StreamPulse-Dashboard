
import {
  decryptPulseCardToken,
} from './pulse-card-crypto.js';

import createPulseCardSession from './pulse-card-credentials.js';

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error('SUPABASE_CONFIG_MISSING');
  }

  return { url, key };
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
      `SUPABASE_PULSE_CARD_${functionName.toUpperCase()}_HTTP_${response.status}`
    );
  }

  return response.json();
}

export {
  createPulseCardSession,
};

export async function validatePulseCardSession(sessionHash) {
  if (
    typeof sessionHash !== 'string' ||
    !/^[a-f0-9]{64}$/.test(sessionHash)
  ) {
    return null;
  }

  const result = await callSupabaseRpc(
    'pulse_card_validate_session',
    {
      p_session_hash: sessionHash,
    }
  );

  if (!Array.isArray(result) || result.length !== 1) {
    return null;
  }

  const session = result[0];

  if (
    typeof session.twitch_user_id !== 'string' ||
    !/^[0-9]+$/.test(session.twitch_user_id) ||
    typeof session.expires_at !== 'string' ||
    !Number.isFinite(Date.parse(session.expires_at))
  ) {
    return null;
  }

  return {
    twitchUserId: session.twitch_user_id,
    expiresAt: new Date(session.expires_at).toISOString(),
  };
}

export async function touchPulseCardSession(sessionHash) {
  if (
    typeof sessionHash !== 'string' ||
    !/^[a-f0-9]{64}$/.test(sessionHash)
  ) {
    return null;
  }

  const result = await callSupabaseRpc(
    'pulse_card_touch_session',
    {
      p_session_hash: sessionHash,
    }
  );

  if (
    typeof result !== 'string' ||
    !Number.isFinite(Date.parse(result))
  ) {
    return null;
  }

  return new Date(result).toISOString();
}

export async function getPulseCardCredentials(sessionHash) {
  if (
    typeof sessionHash !== 'string' ||
    !/^[a-f0-9]{64}$/.test(sessionHash)
  ) {
    return null;
  }

  const result = await callSupabaseRpc(
    'pulse_card_get_credentials',
    {
      p_session_hash: sessionHash,
    }
  );

  if (!Array.isArray(result) || result.length !== 1) {
    return null;
  }

  const credentials = result[0];

  if (
    typeof credentials.access_token_ciphertext !== 'string' ||
    typeof credentials.refresh_token_ciphertext !== 'string' ||
    typeof credentials.encryption_key_version !== 'string' ||
    !/^[1-9][0-9]*$/.test(credentials.encryption_key_version)
  ) {
    throw new Error('PULSE_CARD_CREDENTIALS_INVALID');
  }

  const keyVersion = Number(
    credentials.encryption_key_version
  );

  if (!Number.isSafeInteger(keyVersion)) {
    throw new Error('PULSE_CARD_ENCRYPTION_VERSION_INVALID');
  }

  try {
    const accessToken = decryptPulseCardToken(
      credentials.access_token_ciphertext,
      keyVersion
    );

    const refreshToken = decryptPulseCardToken(
      credentials.refresh_token_ciphertext,
      keyVersion
    );

    return {
      accessToken,
      refreshToken,
    };
  } catch {
    throw new Error('PULSE_CARD_CREDENTIALS_DECRYPT_FAILED');
  }
}

export async function revokePulseCardSession(sessionHash) {
  if (
    typeof sessionHash !== 'string' ||
    !/^[a-f0-9]{64}$/.test(sessionHash)
  ) {
    return false;
  }

  const result = await callSupabaseRpc(
    'pulse_card_revoke_session',
    {
      p_session_hash: sessionHash,
    }
  );

  return result === true;
}
