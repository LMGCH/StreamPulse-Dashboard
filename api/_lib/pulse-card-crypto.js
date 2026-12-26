
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const KEY_VERSION = 1;
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function getEncryptionKey() {
  const encodedKey = process.env.PULSE_CARD_ENCRYPTION_KEY;

  if (
    typeof encodedKey !== 'string' ||
    !/^[0-9a-f]{64}$/i.test(encodedKey)
  ) {
    throw new Error('PULSE_CARD_ENCRYPTION_KEY_INVALID');
  }

  return Buffer.from(encodedKey, 'hex');
}

export function encryptPulseCardToken(plaintext) {
  if (typeof plaintext !== 'string' || !plaintext) {
    throw new Error('PULSE_CARD_TOKEN_INVALID');
  }

  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(
    ALGORITHM,
    getEncryptionKey(),
    iv
  );

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return {
    ciphertext: Buffer.concat([
      iv,
      authTag,
      encrypted,
    ]).toString('base64'),
    keyVersion: KEY_VERSION,
  };
}

export function decryptPulseCardToken(ciphertext, keyVersion) {
  if (
    typeof ciphertext !== 'string' ||
    !ciphertext ||
    keyVersion !== KEY_VERSION
  ) {
    throw new Error('PULSE_CARD_CIPHERTEXT_INVALID');
  }

  const payload = Buffer.from(ciphertext, 'base64');

  if (
    payload.length <= IV_LENGTH + AUTH_TAG_LENGTH ||
    payload.toString('base64') !== ciphertext
  ) {
    throw new Error('PULSE_CARD_CIPHERTEXT_INVALID');
  }

  const iv = payload.subarray(0, IV_LENGTH);
  const authTag = payload.subarray(
    IV_LENGTH,
    IV_LENGTH + AUTH_TAG_LENGTH
  );
  const encrypted = payload.subarray(
    IV_LENGTH + AUTH_TAG_LENGTH
  );

  const decipher = createDecipheriv(
    ALGORITHM,
    getEncryptionKey(),
    iv
  );

  decipher.setAuthTag(authTag);

  return Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]).toString('utf8');
}
