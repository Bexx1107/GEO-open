import crypto from 'crypto';

/**
 * AES-256-GCM encryption for secrets stored in the database (third-party API keys).
 * ENCRYPTION_KEY must be 32 random bytes, base64 encoded:
 *   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
 * Format: enc:v1:<iv>:<tag>:<ciphertext> (all base64url).
 */
const PREFIX = 'enc:v1:';
const DEV_KEY = crypto.createHash('sha256').update('dev-only-encryption-key').digest();

function getKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY;
  if (raw) {
    const key = Buffer.from(raw, 'base64');
    if (key.length === 32) return key;
    throw new Error('ENCRYPTION_KEY must be 32 bytes, base64 encoded.');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('ENCRYPTION_KEY must be set in production.');
  }
  return DEV_KEY;
}

export function isEncrypted(value: unknown): boolean {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

export function encryptSecret(plain: string): string {
  if (!plain) return plain;
  if (isEncrypted(plain)) return plain;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString('base64url')}:${tag.toString('base64url')}:${enc.toString('base64url')}`;
}

export function decryptSecret(value: string): string {
  if (!value || !isEncrypted(value)) return value; // plaintext legacy values pass through
  const parts = value.slice(PREFIX.length).split(':');
  if (parts.length < 3) return value;
  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');
  const data = Buffer.from(dataB64, 'base64url');

  // Try primary key first
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch (primaryErr) {
    // Fallback: try DEV_KEY in case secrets were seeded/saved with DEV_KEY
    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', DEV_KEY, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    } catch {
      throw primaryErr;
    }
  }
}
