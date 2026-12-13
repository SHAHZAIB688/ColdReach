import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
export const CURRENT_KEY_VERSION = 'v1';

export interface EncryptedCredentialPayload {
  ciphertext: Buffer;
  nonce: Buffer;
  keyVersion: string;
}

export function resolveEncryptionKey(
  rawKey: string | undefined,
  nodeEnv: string,
): Buffer {
  if (!rawKey || rawKey.trim().length === 0) {
    if (nodeEnv === 'production') {
      throw new Error(
        'CREDENTIALS_ENCRYPTION_KEY must be configured in production.',
      );
    }
    // Deterministic local-dev/test-only fallback key; never used in production.
    return createHash('sha256')
      .update('coldreach-local-dev-only-credential-key')
      .digest();
  }

  const trimmed = rawKey.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }

  const base64Buf = Buffer.from(trimmed, 'base64');
  if (base64Buf.length === 32) {
    return base64Buf;
  }

  throw new Error(
    'CREDENTIALS_ENCRYPTION_KEY must be a 32-byte hex (64 chars) or base64 string.',
  );
}

export function encryptJsonCredential(
  payload: unknown,
  key: Buffer,
  keyVersion = CURRENT_KEY_VERSION,
): EncryptedCredentialPayload {
  const nonce = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, nonce);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: Buffer.concat([encrypted, authTag]),
    nonce,
    keyVersion,
  };
}

export function decryptJsonCredential<T>(
  ciphertext: Uint8Array | Buffer,
  nonce: Uint8Array | Buffer,
  key: Buffer,
): T {
  const buf = Buffer.from(ciphertext);
  if (buf.length <= AUTH_TAG_LENGTH) {
    throw new Error('Encrypted credential payload is corrupted.');
  }

  const encrypted = buf.subarray(0, buf.length - AUTH_TAG_LENGTH);
  const authTag = buf.subarray(buf.length - AUTH_TAG_LENGTH);
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(nonce));
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return JSON.parse(decrypted.toString('utf8')) as T;
}
