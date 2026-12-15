import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  decryptSecret,
  encryptSecret,
  isEncryptionConfigured,
  signMediaToken,
  verifyMediaToken,
} from './index';

describe('envelope encryption (ADR-0005)', () => {
  beforeEach(() => {
    vi.stubEnv('TOKEN_ENCRYPTION_KEY', randomBytes(32).toString('base64'));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('round-trips a secret', () => {
    const encoded = encryptSecret('ya29.access-token');
    expect(decryptSecret(encoded)).toBe('ya29.access-token');
  });

  it('never contains the plaintext and is non-deterministic', () => {
    const a = encryptSecret('super-secret');
    const b = encryptSecret('super-secret');
    expect(a).not.toContain('super-secret');
    expect(Buffer.from(a, 'base64').toString('utf8')).not.toContain('super-secret');
    expect(a).not.toBe(b);
  });

  it('fails to decrypt with a different master key', () => {
    const encoded = encryptSecret('super-secret');
    vi.stubEnv('TOKEN_ENCRYPTION_KEY', randomBytes(32).toString('base64'));
    expect(() => decryptSecret(encoded)).toThrow();
  });

  it('rejects a master key that is not 32 bytes', () => {
    vi.stubEnv('TOKEN_ENCRYPTION_KEY', randomBytes(16).toString('base64'));
    expect(isEncryptionConfigured()).toBe(false);
    expect(() => encryptSecret('x')).toThrow(/32 bytes/);
  });

  it('reports not configured when the key is missing', () => {
    vi.stubEnv('TOKEN_ENCRYPTION_KEY', '');
    expect(isEncryptionConfigured()).toBe(false);
  });
});

describe('signed media tokens', () => {
  const secret = 'test-secret-with-enough-length';

  it('verifies a token for the same media id and purpose', () => {
    const token = signMediaToken(secret, 'media-1', 'get', 60);
    expect(verifyMediaToken(secret, token, 'media-1', 'get')).toBe(true);
  });

  it('rejects a different media id, purpose, or secret', () => {
    const token = signMediaToken(secret, 'media-1', 'get', 60);
    expect(verifyMediaToken(secret, token, 'media-2', 'get')).toBe(false);
    expect(verifyMediaToken(secret, token, 'media-1', 'put')).toBe(false);
    expect(verifyMediaToken('another-secret-value', token, 'media-1', 'get')).toBe(false);
  });

  it('rejects missing, malformed and expired tokens', () => {
    expect(verifyMediaToken(secret, undefined, 'media-1', 'get')).toBe(false);
    expect(verifyMediaToken(secret, 'garbage', 'media-1', 'get')).toBe(false);
    const expired = signMediaToken(secret, 'media-1', 'get', -10);
    expect(verifyMediaToken(secret, expired, 'media-1', 'get')).toBe(false);
  });
});
