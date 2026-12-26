
import {
  getTwitchConfig,
  getAppAccessToken,
} from './twitch.js';

const AUTHORIZE_URL =
  'https://id.twitch.tv/oauth2/authorize';

const TOKEN_URL =
  'https://id.twitch.tv/oauth2/token';

const VALIDATE_URL =
  'https://id.twitch.tv/oauth2/validate';

const HELIX_USERS_URL =
  'https://api.twitch.tv/helix/users';

const STATE_PATTERN = /^[a-f0-9]{64}$/i;
const USER_ID_PATTERN = /^[0-9]+$/;

function getOAuthConfig() {
  const twitch = getTwitchConfig();
  const redirectUri = process.env.PULSE_CARD_OAUTH_REDIRECT_URI;

  if (!twitch || !redirectUri) {
    throw new Error('PULSE_CARD_OAUTH_CONFIG_MISSING');
  }

  let parsedUri;

  try {
    parsedUri = new URL(redirectUri);
  } catch {
    throw new Error('PULSE_CARD_OAUTH_REDIRECT_URI_INVALID');
  }

  if (
    !['http:', 'https:'].includes(parsedUri.protocol) ||
    parsedUri.username ||
    parsedUri.password ||
    parsedUri.search ||
    parsedUri.hash ||
    parsedUri.pathname !== '/api/pulse-card/oauth/callback' ||
    (
      parsedUri.protocol === 'http:' &&
      !['localhost', '127.0.0.1'].includes(parsedUri.hostname)
    )
  ) {
    throw new Error('PULSE_CARD_OAUTH_REDIRECT_URI_INVALID');
  }

  return {
    ...twitch,
    redirectUri,
  };
}

export function buildPulseCardAuthorizationUrl(state) {
  if (
    typeof state !== 'string' ||
    !STATE_PATTERN.test(state)
  ) {
    throw new Error('PULSE_CARD_OAUTH_STATE_INVALID');
  }

  const config = getOAuthConfig();

  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: '',
    state,
  });

  return `${AUTHORIZE_URL}?${params.toString()}`;
}

export async function exchangePulseCardAuthorizationCode(code) {
  if (
    typeof code !== 'string' ||
    !code.trim() ||
    code.length > 2048
  ) {
    throw new Error('PULSE_CARD_OAUTH_CODE_INVALID');
  }

  const config = getOAuthConfig();

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      grant_type: 'authorization_code',
      redirect_uri: config.redirectUri,
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error('PULSE_CARD_OAUTH_EXCHANGE_FAILED');
  }

  const data = await response.json();

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('PULSE_CARD_OAUTH_RESPONSE_NOT_OBJECT');
  }

  const invalidFields = [];

  if (
    typeof data.access_token !== 'string' ||
    !data.access_token
  ) {
    invalidFields.push('access_token');
  }

  if (
    typeof data.refresh_token !== 'string' ||
    !data.refresh_token
  ) {
    invalidFields.push('refresh_token');
  }

  if (
    typeof data.token_type !== 'string' ||
    data.token_type.toLowerCase() !== 'bearer'
  ) {
    invalidFields.push('token_type');
  }

  if (
    !Number.isSafeInteger(data.expires_in) ||
    data.expires_in <= 0
  ) {
    invalidFields.push('expires_in');
  }

  if (invalidFields.length > 0) {
    throw new Error(
      `PULSE_CARD_OAUTH_RESPONSE_INVALID_FIELDS: ${invalidFields.join(',')}`
    );
  }

  const scopes =
  data.scope === undefined || data.scope === null
    ? null
    : data.scope;

if (scopes !== null && !Array.isArray(scopes)) {
  throw new Error('PULSE_CARD_OAUTH_SCOPE_INVALID');
}

if (scopes !== null && scopes.length !== 0) {
  throw new Error('PULSE_CARD_OAUTH_UNEXPECTED_SCOPES');
}

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresIn: data.expires_in,
    scopes,
  };
}

export async function validatePulseCardUserToken(accessToken) {
  if (
    typeof accessToken !== 'string' ||
    !accessToken.trim() ||
    accessToken.length > 8192
  ) {
    throw new Error('PULSE_CARD_OAUTH_TOKEN_INVALID');
  }

  const config = getOAuthConfig();

  const response = await fetch(VALIDATE_URL, {
    headers: {
      Authorization: `OAuth ${accessToken}`,
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error('PULSE_CARD_OAUTH_VALIDATION_FAILED');
  }

  const data = await response.json();

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('PULSE_CARD_OAUTH_IDENTITY_NOT_OBJECT');
  }

  const invalidFields = [];

  if (data.client_id !== config.clientId) {
    invalidFields.push('client_id');
  }

  if (
    typeof data.user_id !== 'string' ||
    !USER_ID_PATTERN.test(data.user_id)
  ) {
    invalidFields.push('user_id');
  }

  if (
    typeof data.login !== 'string' ||
    !/^[a-zA-Z0-9_]{1,25}$/.test(data.login)
  ) {
    invalidFields.push('login');
  }

  if (
    !Number.isSafeInteger(data.expires_in) ||
    data.expires_in <= 0
  ) {
    invalidFields.push('expires_in');
  }

  if (!Object.hasOwn(data, 'scopes')) {
    invalidFields.push('scopes');
  }

  if (invalidFields.length > 0) {
    throw new Error(
      `PULSE_CARD_OAUTH_IDENTITY_INVALID_FIELDS: ${invalidFields.join(',')}`
    );
  }

  if (
    data.scopes !== null &&
    (
      !Array.isArray(data.scopes) ||
      data.scopes.length !== 0
    )
  ) {
    throw new Error('PULSE_CARD_OAUTH_UNEXPECTED_SCOPES');
  }

  return {
    twitchUserId: data.user_id,
    login: data.login.toLowerCase(),
    expiresIn: data.expires_in,
  };
}
export async function getPulseCardPublicProfile(twitchUserId) {
  if (
    typeof twitchUserId !== 'string' ||
    !USER_ID_PATTERN.test(twitchUserId)
  ) {
    throw new Error('PULSE_CARD_TWITCH_USER_ID_INVALID');
  }

  const config = getOAuthConfig();
  const appToken = await getAppAccessToken(config);

  const params = new URLSearchParams({
    id: twitchUserId,
  });

  const response = await fetch(
    `${HELIX_USERS_URL}?${params.toString()}`,
    {
      headers: {
        'Client-Id': config.clientId,
        Authorization: `Bearer ${appToken}`,
      },
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) {
    throw new Error('PULSE_CARD_TWITCH_PROFILE_FAILED');
  }

  const data = await response.json();
  const user = data.data?.[0];

  if (!user || user.id !== twitchUserId) {
    throw new Error('PULSE_CARD_TWITCH_PROFILE_NOT_FOUND');
  }

  return {
    twitchUserId: user.id,
    login: user.login,
    displayName: user.display_name,
    avatar: user.profile_image_url || null,
    description: user.description || '',
    broadcasterType: user.broadcaster_type || '',
  };
}
