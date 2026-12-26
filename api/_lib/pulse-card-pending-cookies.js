
const PENDING_COOKIE = 'streampulse_pulse_card_pending';
const CLAIM_COOKIE = 'streampulse_pulse_card_claim';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const MAX_AGE_SECONDS = 10 * 60;

function isSecureEnvironment() {
  return (
    process.env.VERCEL === '1' ||
    process.env.NODE_ENV === 'production'
  );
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

function readCookie(req, cookieName) {
  const header = req.headers?.cookie;

  if (typeof header !== 'string') {
    return null;
  }

  let value = null;
  let occurrences = 0;

  for (const part of header.split(';')) {
    const separator = part.indexOf('=');

    if (separator < 0) continue;

    const name = part.slice(0, separator).trim();

    if (name !== cookieName) continue;

    occurrences += 1;

    if (occurrences > 1) {
      return null;
    }

    value = part.slice(separator + 1).trim();
  }

  if (
    typeof value !== 'string' ||
    !TOKEN_PATTERN.test(value)
  ) {
    return null;
  }

  return value;
}

export function getPendingPulseCardCookie(req) {
  return readCookie(req, PENDING_COOKIE);
}

export function getClaimPulseCardCookie(req) {
  return readCookie(req, CLAIM_COOKIE);
}

export function buildPendingPulseCardCookie(token) {
  if (
    typeof token !== 'string' ||
    !TOKEN_PATTERN.test(token)
  ) {
    throw new Error('PULSE_CARD_PENDING_COOKIE_INVALID');
  }

  return `${PENDING_COOKIE}=${token}; ${getCookieAttributes(
    MAX_AGE_SECONDS
  )}`;
}

export function buildClaimPulseCardCookie(token) {
  if (
    typeof token !== 'string' ||
    !TOKEN_PATTERN.test(token)
  ) {
    throw new Error('PULSE_CARD_CLAIM_COOKIE_INVALID');
  }

  return `${CLAIM_COOKIE}=${token}; ${getCookieAttributes(
    MAX_AGE_SECONDS
  )}`;
}

export function clearPendingPulseCardCookie() {
  return `${PENDING_COOKIE}=; ${getCookieAttributes(0)}`;
}

export function clearClaimPulseCardCookie() {
  return `${CLAIM_COOKIE}=; ${getCookieAttributes(0)}`;
}
