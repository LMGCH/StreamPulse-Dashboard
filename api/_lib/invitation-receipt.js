
import {
  createHmac,
  timingSafeEqual,
} from 'node:crypto';

const RECEIPT_DURATION_MS = 60 * 60 * 1000;
const MAX_RECEIPT_LENGTH = 8192;

export function createPreparationReceipt(payload, secret) {
  if (!secret || secret.length < 64) {
    throw new Error('La clave de invitaciones no es válida.');
  }

  const encodedPayload = Buffer
    .from(JSON.stringify(payload))
    .toString('base64url');

  const signature = createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  return `${encodedPayload}.${signature}`;
}

export function verifyPreparationReceipt(receipt, secret) {
  if (
    typeof receipt !== 'string' ||
    receipt.length > MAX_RECEIPT_LENGTH ||
    !secret ||
    secret.length < 64
  ) {
    return null;
  }

  const parts = receipt.split('.');

  if (
    parts.length !== 2 ||
    !/^[A-Za-z0-9_-]+$/.test(parts[0]) ||
    !/^[A-Za-z0-9_-]{43}$/.test(parts[1])
  ) {
    return null;
  }

  const [encodedPayload, receivedSignature] = parts;

  const expectedSignature = createHmac('sha256', secret)
    .update(encodedPayload)
    .digest();

  const receivedBuffer = Buffer.from(
    receivedSignature,
    'base64url'
  );

  if (
    receivedBuffer.length !== expectedSignature.length ||
    !timingSafeEqual(expectedSignature, receivedBuffer)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    );

    const now = Date.now();

    if (
      typeof payload.request_id !== 'string' ||
      typeof payload.twitch_login !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.contact_email !== 'string' ||
      !Number.isFinite(payload.email_updated_at) ||
      payload.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email) ||
      payload.contact_email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.contact_email) ||
      typeof payload.password_hash !== 'string' ||
      !Number.isFinite(payload.prepared_at) ||
      payload.email_updated_at !== payload.prepared_at ||
      !Number.isFinite(payload.expires_at) ||
      payload.expires_at <= now ||
      payload.expires_at <= payload.prepared_at ||
      payload.expires_at - payload.prepared_at !== RECEIPT_DURATION_MS
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}
