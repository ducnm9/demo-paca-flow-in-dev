import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

/**
 * Envelope encryption for stored secrets such as third-party OAuth tokens (ADR-0005),
 * shared by api (encrypt on store) and worker (decrypt just before use).
 *
 * Per-secret data key (DEK) encrypts the plaintext with AES-256-GCM; the DEK is
 * wrapped by the master key (TOKEN_ENCRYPTION_KEY, base64 32 bytes — a Docker
 * secret on the VPS). Swap AES-GCM for libsodium secretbox without changing the
 * boundary.
 */
function masterKey(): Buffer {
  const b64 = process.env.TOKEN_ENCRYPTION_KEY;
  if (!b64) throw new Error('TOKEN_ENCRYPTION_KEY is not set');
  const key = Buffer.from(b64, 'base64');
  if (key.length !== 32) throw new Error('TOKEN_ENCRYPTION_KEY must be 32 bytes (base64)');
  return key;
}

interface Bundle {
  v: 1;
  iv: string;
  tag: string;
  ct: string;
  wrapIv: string;
  wrapTag: string;
  wrappedDek: string;
}

function gcmEncrypt(key: Buffer, plaintext: Buffer): { iv: Buffer; tag: Buffer; ct: Buffer } {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return { iv, tag: cipher.getAuthTag(), ct };
}

function gcmDecrypt(key: Buffer, iv: Buffer, tag: Buffer, ct: Buffer): Buffer {
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]);
}

/** Returns true if a token master key is configured (for feature gating). */
export function isEncryptionConfigured(): boolean {
  try {
    masterKey();
    return true;
  } catch {
    return false;
  }
}

export function encryptSecret(plaintext: string): string {
  const master = masterKey();
  const dek = randomBytes(32);
  const data = gcmEncrypt(dek, Buffer.from(plaintext, 'utf8'));
  const wrap = gcmEncrypt(master, dek);
  const bundle: Bundle = {
    v: 1,
    iv: data.iv.toString('base64'),
    tag: data.tag.toString('base64'),
    ct: data.ct.toString('base64'),
    wrapIv: wrap.iv.toString('base64'),
    wrapTag: wrap.tag.toString('base64'),
    wrappedDek: wrap.ct.toString('base64'),
  };
  return Buffer.from(JSON.stringify(bundle), 'utf8').toString('base64');
}

export function decryptSecret(encoded: string): string {
  const master = masterKey();
  const bundle = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8')) as Bundle;
  const dek = gcmDecrypt(
    master,
    Buffer.from(bundle.wrapIv, 'base64'),
    Buffer.from(bundle.wrapTag, 'base64'),
    Buffer.from(bundle.wrappedDek, 'base64'),
  );
  const plaintext = gcmDecrypt(
    dek,
    Buffer.from(bundle.iv, 'base64'),
    Buffer.from(bundle.tag, 'base64'),
    Buffer.from(bundle.ct, 'base64'),
  );
  return plaintext.toString('utf8');
}

// ─── Signed media links (LOCAL storage) ─────────────────────────────────────
//
// Capability tokens for the public media endpoints: the browser PUTs the upload
// with a 'put' token, and external services (or the browser) GET the
// file with a 'get' token. Both api and worker sign with the same secret
// (AUTH_SECRET). Format: <expUnixSeconds>.<base64url HMAC-SHA256>.

export type MediaTokenPurpose = 'put' | 'get';

function mediaMac(
  secret: string,
  mediaId: string,
  purpose: MediaTokenPurpose,
  exp: number,
): string {
  return createHmac('sha256', secret)
    .update(`media:v1|${purpose}|${mediaId}|${exp}`)
    .digest('base64url');
}

export function signMediaToken(
  secret: string,
  mediaId: string,
  purpose: MediaTokenPurpose,
  ttlSeconds: number,
): string {
  if (!secret) throw new Error('Media signing secret is not set');
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `${exp}.${mediaMac(secret, mediaId, purpose, exp)}`;
}

/** True only for an unexpired token minted for this media id + purpose. */
export function verifyMediaToken(
  secret: string,
  token: string | undefined,
  mediaId: string,
  purpose: MediaTokenPurpose,
): boolean {
  if (!secret || !token) return false;
  const [expStr, mac] = token.split('.');
  const exp = Number(expStr);
  if (!Number.isInteger(exp) || !mac || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = Buffer.from(mediaMac(secret, mediaId, purpose, exp));
  const given = Buffer.from(mac);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
