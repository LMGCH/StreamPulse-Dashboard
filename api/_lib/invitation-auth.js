
import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

const PASSWORD_LENGTH = 12;
const PASSWORD_CHARACTERS =
  'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

const SALT_BYTES = 16;
const HASH_LENGTH = 64;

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

export function generateInvitationPassword() {
  const bytes = randomBytes(PASSWORD_LENGTH);
  const characters = [];

  for (const byte of bytes) {
    characters.push(
      PASSWORD_CHARACTERS[byte % PASSWORD_CHARACTERS.length]
    );
  }

  return characters.join('');
}

export async function hashInvitationPassword(password) {
  if (typeof password !== 'string' || password.length !== PASSWORD_LENGTH) {
    throw new Error('La contraseña de invitación no es válida.');
  }

  const salt = randomBytes(SALT_BYTES).toString('hex');
  const hash = await scrypt(password, salt, HASH_LENGTH);

  return `scrypt:${salt}:${hash.toString('hex')}`;
}

export async function verifyInvitationPassword(password, storedHash) {
  const stored = parsePasswordHash(storedHash);

  if (
    !stored ||
    typeof password !== 'string' ||
    password.length !== PASSWORD_LENGTH
  ) {
    return false;
  }

  const candidate = await scrypt(password, stored.salt, HASH_LENGTH);

  return timingSafeEqual(candidate, stored.hash);
}
