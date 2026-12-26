
import {
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

const COOKIE_NAME = 'streampulse_pulse_card_oauth_state';
const STATE_PATTERN = /^[a-f0-9]{64}$/;
const SIGNATURE_PATTERN = /^[a-f0-9]{64}$/;
const MAX_AGE_SECONDS = 10 * 60;

function getStateSecret() {
  const secret = process.env.PULSE_CARD_OAUTH_STATE_SECRET;

  if (
    typeof secret !== 'string' ||
    !/^[a-f0-9]{64}$/i.test(secret)
  ) {
    throw new Error('PULSE_CARD_OAUTH_STATE_SECRET_INVALID');
  }

  return Buffer.from(secret, 'hex');
}

function isSecureEnvironment() {
  return (
    process.env.VERCEL === '1' ||
    process.env.NODE_ENV === 'production'
  );
}

function signState(state) {
  return createHmac('sha256', getStateSecret())
    .update(state, 'utf8')
    .digest('hex');
}

function getCookieAttributes(maxAge) {
  const attributes = [
    'Path=/api/pulse-card/oauth',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];

  if (isSecureEnvironment()) {
    attributes.push('Secure');
  }

  return attributes.join('; ');
}

export function buildPulseCardOAuthStateCookie(state) {
  if (
    typeof state !== 'string' ||
    !STATE_PATTERN.test(state)
  ) {
    throw new Error('PULSE_CARD_OAUTH_STATE_INVALID');
  }

  const signature = signState(state);

  return `${COOKIE_NAME}=${state}.${signature}; ${getCookieAttributes(
    MAX_AGE_SECONDS
  )}`;
}

export function buildClearPulseCardOAuthStateCookie() {
  return `${COOKIE_NAME}=; ${getCookieAttributes(0)}`;
}

export function createPulseCardOAuthState(res) {
  const state = randomBytes(32).toString('hex');

  res.setHeader(
    'Set-Cookie',
    buildPulseCardOAuthStateCookie(state)
  );

  return state;
}

export function validatePulseCardOAuthState(req, receivedState) {
  if (
    typeof receivedState !== 'string' ||
    !STATE_PATTERN.test(receivedState)
  ) {
    return false;
  }

  const cookieHeader = req.headers?.cookie;

  if (typeof cookieHeader !== 'string') {
    return false;
  }

  let cookieValue = null;
  let occurrences = 0;

  for (const cookie of cookieHeader.split(';')) {
    const separator = cookie.indexOf('=');

    if (separator < 0) continue;

    const name = cookie.slice(0, separator).trim();

    if (name !== COOKIE_NAME) continue;

    occurrences += 1;

    if (occurrences > 1) return false;

    cookieValue = cookie.slice(separator + 1).trim();
  }

  if (typeof cookieValue !== 'string') {
    return false;
  }

  const parts = cookieValue.split('.');

  if (
    parts.length !== 2 ||
    !STATE_PATTERN.test(parts[0]) ||
    !SIGNATURE_PATTERN.test(parts[1])
  ) {
    return false;
  }

  const [cookieState, receivedSignature] = parts;

  if (cookieState !== receivedState) {
    return false;
  }

  const expectedSignature = signState(cookieState);
  const expected = Buffer.from(expectedSignature, 'hex');
  const received = Buffer.from(receivedSignature, 'hex');

  return (
    expected.length === received.length &&
    timingSafeEqual(expected, received)
  );
}

export function clearPulseCardOAuthStateCookie(res) {
  res.setHeader(
    'Set-Cookie',
    buildClearPulseCardOAuthStateCookie()
  );
}

export function getPulseCardOAuthState(req) {
  const cookieHeader = req.headers?.cookie;

  if (typeof cookieHeader !== 'string') {
    return null;
  }

  let cookieValue = null;
  let occurrences = 0;

  for (const cookie of cookieHeader.split(';')) {
    const separator = cookie.indexOf('=');

    if (separator < 0) continue;

    const name = cookie.slice(0, separator).trim();

    if (name !== COOKIE_NAME) continue;

    occurrences += 1;

    if (occurrences > 1) return null;

    cookieValue = cookie.slice(separator + 1).trim();
  }

  if (typeof cookieValue !== 'string') {
    return null;
  }

  const parts = cookieValue.split('.');

  if (
    parts.length !== 2 ||
    !STATE_PATTERN.test(parts[0]) ||
    !SIGNATURE_PATTERN.test(parts[1])
  ) {
    return null;
  }

  const [state, receivedSignature] = parts;

  const expectedSignature = signState(state);
  const expected = Buffer.from(expectedSignature, 'hex');
  const received = Buffer.from(receivedSignature, 'hex');

  if (
    expected.length !== received.length ||
    !timingSafeEqual(expected, received)
  ) {
    return null;
  }

  return state;
}
