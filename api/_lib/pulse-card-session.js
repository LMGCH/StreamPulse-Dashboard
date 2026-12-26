
import {
  createHash,
  randomBytes,
  randomUUID,
} from 'node:crypto';

import {
  createPulseCardSession,
  validatePulseCardSession as validateSession,
  touchPulseCardSession as touchSession,
  getPulseCardCredentials as getCredentials,
  revokePulseCardSession as revokeSession,
} from './pulse-card-session-service.js';

const SESSION_COOKIE = 'streampulse_pulse_card_session';
const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const MAX_COOKIE_AGE_SECONDS = 8 * 60 * 60;

function hashSessionToken(token) {
  return createHash('sha256')
    .update(token, 'utf8')
    .digest('hex');
}

function getSessionHash(token) {
  if (
    typeof token !== 'string' ||
    !SESSION_TOKEN_PATTERN.test(token)
  ) {
    return null;
  }

  return hashSessionToken(token);
}

function isSecureEnvironment() {
  return (
    process.env.VERCEL === '1' ||
    process.env.NODE_ENV === 'production'
  );
}

function getCookieAttributes(maxAge) {
  const attributes = [
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAge}`,
  ];

  if (isSecureEnvironment()) {
    attributes.push('Secure');
  }

  return attributes.join('; ');
}

export function createPulseCardSessionMaterial() {
  const sessionId = randomUUID();
  const sessionToken = randomBytes(32).toString('base64url');
  const sessionHash = hashSessionToken(sessionToken);

  return {
    sessionId,
    sessionToken,
    sessionHash,
  };
}

export { createPulseCardSession };

export async function validatePulseCardSession(sessionToken) {
  const sessionHash = getSessionHash(sessionToken);

  if (!sessionHash) {
    return null;
  }

  return validateSession(sessionHash);
}

export async function touchPulseCardSession(sessionToken) {
  const sessionHash = getSessionHash(sessionToken);

  if (!sessionHash) {
    return null;
  }

  return touchSession(sessionHash);
}

export async function getPulseCardCredentials(sessionToken) {
  const sessionHash = getSessionHash(sessionToken);

  if (!sessionHash) {
    return null;
  }

  return getCredentials(sessionHash);
}

export async function revokePulseCardSession(sessionToken) {
  const sessionHash = getSessionHash(sessionToken);

  if (!sessionHash) {
    return false;
  }

  return revokeSession(sessionHash);
}

export function getPulseCardSessionToken(req) {
  const cookieHeader = req.headers?.cookie;

  if (typeof cookieHeader !== 'string') {
    return null;
  }

  let foundToken = null;
  let occurrences = 0;

  for (const cookie of cookieHeader.split(';')) {
    const separator = cookie.indexOf('=');

    if (separator < 0) continue;

    const name = cookie.slice(0, separator).trim();

    if (name !== SESSION_COOKIE) continue;

    occurrences += 1;

    if (occurrences > 1) {
      return null;
    }

    const token = cookie.slice(separator + 1).trim();

    if (!SESSION_TOKEN_PATTERN.test(token)) {
      return null;
    }

    foundToken = token;
  }

  return foundToken;
}

export function buildPulseCardSessionCookie(token, expiresAt) {
  if (
    typeof token !== 'string' ||
    !SESSION_TOKEN_PATTERN.test(token)
  ) {
    throw new Error('PULSE_CARD_SESSION_COOKIE_INVALID');
  }

  if (
    typeof expiresAt !== 'string' ||
    !Number.isFinite(Date.parse(expiresAt))
  ) {
    throw new Error('PULSE_CARD_SESSION_EXPIRY_INVALID');
  }

  const remainingSeconds = Math.floor(
    (Date.parse(expiresAt) - Date.now()) / 1000
  );

  if (remainingSeconds <= 0) {
    throw new Error('PULSE_CARD_SESSION_ALREADY_EXPIRED');
  }

  const maxAge = Math.min(
    remainingSeconds,
    MAX_COOKIE_AGE_SECONDS
  );

  return `${SESSION_COOKIE}=${token}; ${getCookieAttributes(
    maxAge
  )}`;
}

export function buildClearPulseCardSessionCookie() {
  return `${SESSION_COOKIE}=; ${getCookieAttributes(0)}`;
}

export function setPulseCardSessionCookie(res, token, expiresAt) {
  res.setHeader(
    'Set-Cookie',
    buildPulseCardSessionCookie(token, expiresAt)
  );
}

export function clearPulseCardSessionCookie(res) {
  res.setHeader(
    'Set-Cookie',
    buildClearPulseCardSessionCookie()
  );
}
