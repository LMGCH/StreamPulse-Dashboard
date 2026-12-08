
import {
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

const SESSION_COOKIE = 'streampulse_streamer_session';
const SESSION_DURATION_SECONDS = 60 * 60;
const MAX_TOKEN_LENGTH = 2048;

const REQUEST_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const TWITCH_LOGIN_PATTERN = /^[a-z0-9_]{1,25}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/;

function getSessionSecret() {
  const secret = process.env.STREAMPULSE_STREAMER_SESSION_SECRET;

  if (!secret || !/^[0-9a-f]{128}$/.test(secret)) {
    throw new Error(
      'STREAMPULSE_STREAMER_SESSION_SECRET no está configurado correctamente.'
    );
  }

  return secret;
}

function sign(payload) {
  return createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
}

export function createStreamerSession(requestId, twitchLogin) {
  if (
    typeof requestId !== 'string' ||
    !REQUEST_ID_PATTERN.test(requestId.toLowerCase()) ||
    typeof twitchLogin !== 'string' ||
    !TWITCH_LOGIN_PATTERN.test(twitchLogin.toLowerCase())
  ) {
    throw new Error('Datos de sesión del streamer no válidos.');
  }

  const now = Math.floor(Date.now() / 1000);

  const payload = Buffer.from(
    JSON.stringify({
      requestId: requestId.toLowerCase(),
      twitchLogin: twitchLogin.toLowerCase(),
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

export function readStreamerSession(token) {
  if (
    typeof token !== 'string' ||
    token.length === 0 ||
    token.length > MAX_TOKEN_LENGTH ||
    !TOKEN_PATTERN.test(token)
  ) {
    return null;
  }

  try {
    const [payload, signature] = token.split('.');

    const expected = Buffer.from(sign(payload));
    const received = Buffer.from(signature);

    if (
      expected.length !== received.length ||
      !timingSafeEqual(expected, received)
    ) {
      return null;
    }

    const decoded = Buffer.from(payload, 'base64url');

    if (decoded.toString('base64url') !== payload) {
      return null;
    }

    const session = JSON.parse(decoded.toString('utf8'));
    const now = Math.floor(Date.now() / 1000);

    if (
      !session ||
      typeof session !== 'object' ||
      Array.isArray(session) ||
      typeof session.requestId !== 'string' ||
      !REQUEST_ID_PATTERN.test(session.requestId) ||
      typeof session.twitchLogin !== 'string' ||
      !TWITCH_LOGIN_PATTERN.test(session.twitchLogin) ||
      !Number.isInteger(session.iat) ||
      !Number.isInteger(session.exp) ||
      session.iat <= 0 ||
      session.iat > now + 60 ||
      session.exp <= now ||
      session.exp - session.iat !== SESSION_DURATION_SECONDS ||
      typeof session.nonce !== 'string' ||
      !/^[0-9a-f]{32}$/.test(session.nonce)
    ) {
      return null;
    }

    return {
      requestId: session.requestId,
      twitchLogin: session.twitchLogin,
      iat: session.iat,
      exp: session.exp,
    };
  } catch {
    return null;
  }
}

export function getStreamerSessionToken(req) {
  const cookies = (req.headers?.cookie ?? '').split(';');

  for (const cookie of cookies) {
    const separator = cookie.indexOf('=');

    if (separator < 0) continue;

    const name = cookie.slice(0, separator).trim();

    if (name !== SESSION_COOKIE) continue;

    const token = cookie.slice(separator + 1).trim();

    return token.length <= MAX_TOKEN_LENGTH ? token : null;
  }

  return null;
}

export function setStreamerSessionCookie(res, token, maxAge) {
  if (
    typeof token !== 'string' ||
    token.length === 0 ||
    token.length > MAX_TOKEN_LENGTH ||
    !TOKEN_PATTERN.test(token) ||
    !Number.isInteger(maxAge) ||
    maxAge <= 0 ||
    maxAge > SESSION_DURATION_SECONDS
  ) {
    throw new Error('No se puede establecer una cookie de sesión no válida.');
  }

  const secure =
    process.env.NODE_ENV === 'production' ? '; Secure' : '';

  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`
  );
}

export function clearStreamerSessionCookie(res) {
  const secure =
    process.env.NODE_ENV === 'production' ? '; Secure' : '';

  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`
  );
}
