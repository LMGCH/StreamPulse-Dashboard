
import {
  createHmac,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

const SESSION_COOKIE = 'streampulse_admin_session';
const SESSION_DURATION_SECONDS = 60 * 60 * 8;
const SCRYPT_KEY_LENGTH = 64;

function getSessionSecret() {
  const secret = process.env.STREAMPULSE_ADMIN_SESSION_SECRET;

  if (!secret || secret.length < 64) {
    throw new Error('Falta configurar la clave privada de sesión.');
  }

  return secret;
}

function parsePasswordHash(value) {
  const parts = value?.split(':');

  if (
    parts?.length !== 3 ||
    parts[0] !== 'scrypt' ||
    !/^[0-9a-f]{32}$/i.test(parts[1]) ||
    !/^[0-9a-f]{128}$/i.test(parts[2])
  ) {
    return null;
  }

  return {
    salt: parts[1],
    hash: Buffer.from(parts[2], 'hex'),
  };
}

export async function verifyAdminPassword(password) {
  const stored = parsePasswordHash(
    process.env.STREAMPULSE_ADMIN_PASSWORD_HASH
  );

  if (!stored || typeof password !== 'string' || password.length > 1024) {
    return false;
  }

  const candidate = await scrypt(
    password,
    stored.salt,
    SCRYPT_KEY_LENGTH
  );

  return timingSafeEqual(candidate, stored.hash);
}

function sign(payload) {
  return createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
}

export function createAdminSession() {
  const now = Math.floor(Date.now() / 1000);

  const payload = Buffer.from(
    JSON.stringify({
      iat: now,
      exp: now + SESSION_DURATION_SECONDS,
      nonce: randomBytes(16).toString('hex'),
    })
  ).toString('base64url');

  return {
    token: `${payload}.${sign(payload)}`,
    maxAge: SESSION_DURATION_SECONDS,
  };
}

export function isValidAdminSession(token) {
  if (typeof token !== 'string' || token.length > 2048) {
    return false;
  }

  try {
    const parts = token.split('.');
    if (parts.length !== 2) return false;

    const [payload, signature] = parts;
    const expected = Buffer.from(sign(payload));
    const received = Buffer.from(signature);

    if (
      expected.length !== received.length ||
      !timingSafeEqual(expected, received)
    ) {
      return false;
    }

    const session = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    );

    const now = Math.floor(Date.now() / 1000);

    return (
      Number.isInteger(session.iat) &&
      Number.isInteger(session.exp) &&
      session.iat <= now + 60 &&
      session.exp > now &&
      session.exp - session.iat === SESSION_DURATION_SECONDS &&
      typeof session.nonce === 'string'
    );
  } catch {
    return false;
  }
}

export function getAdminSessionToken(req) {
  const cookieHeader = req.headers?.cookie ?? '';
  const cookies = cookieHeader.split(';');

  for (const cookie of cookies) {
    const separator = cookie.indexOf('=');
    if (separator < 0) continue;

    const name = cookie.slice(0, separator).trim();
    if (name !== SESSION_COOKIE) continue;

    return cookie.slice(separator + 1).trim();
  }

  return null;
}

export function setAdminSessionCookie(res, token, maxAge) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';

  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`
  );
}

export function clearAdminSessionCookie(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';

  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`
  );
}

export function isAllowedAdminOrigin(req) {
    const allowedOrigins = (
      process.env.STREAMPULSE_ADMIN_ALLOWED_ORIGINS ?? ''
    )
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);
  
    const requestOrigin = req.headers?.origin;
  
    if (!requestOrigin || allowedOrigins.length === 0) {
      return false;
    }

    return allowedOrigins.includes(requestOrigin);
  }
