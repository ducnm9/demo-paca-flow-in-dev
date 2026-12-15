import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import type { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { signMediaToken } from '@paca-flow-demo/crypto';
import { config } from '../config';
import { logger } from '../logger';
import { putObjectStream, signedGetUrl } from './r2';

/**
 * Storage facade over R2 and LOCAL (server volume). New media goes wherever
 * STORAGE_PROVIDER points; existing media is read via its own storageProvider,
 * so switching the setting never strands files that are already stored.
 */

export type StorageKind = 'R2' | 'LOCAL';

/** Signed download links stay valid this long. */
const GET_TTL_SECONDS = 6 * 60 * 60;

export function activeProvider(): StorageKind {
  return config.STORAGE_PROVIDER.toLowerCase() === 'local' ? 'LOCAL' : 'R2';
}

function localRoot(): string {
  return resolve(config.UPLOAD_DIR || join(tmpdir(), 'paca-flow-demo-uploads'));
}

function localPath(key: string): string {
  const root = localRoot();
  const p = resolve(root, key);
  if (!p.startsWith(root + sep)) throw new Error(`Invalid storage key: ${key}`);
  return p;
}

/** Stream bytes into the active provider. Returns where they landed. */
export async function storeStream(
  key: string,
  body: Readable,
  contentType: string,
  contentLength?: number,
): Promise<StorageKind> {
  const kind = activeProvider();
  if (kind === 'R2') {
    await putObjectStream(key, body, contentType, contentLength);
    return kind;
  }
  const finalPath = localPath(key);
  const partPath = `${finalPath}.part`;
  await mkdir(dirname(finalPath), { recursive: true });
  try {
    await pipeline(body, createWriteStream(partPath));
    await rename(partPath, finalPath);
  } catch (err) {
    await rm(partPath, { force: true });
    throw err;
  }
  return kind;
}

/** A time-limited URL an external service can GET the file from. */
export async function mediaUrl(media: {
  id: string;
  storageProvider: string;
  storageKey: string;
}): Promise<string> {
  if (media.storageProvider !== 'LOCAL') return signedGetUrl(media.storageKey);
  if (!config.AUTH_SECRET) throw new Error('AUTH_SECRET is required to sign LOCAL media links');
  const base = (
    config.PUBLIC_API_URL ||
    config.NEXT_PUBLIC_API_URL ||
    'http://localhost:4000/api/v1'
  ).replace(/\/+$/, '');
  const token = signMediaToken(config.AUTH_SECRET, media.id, 'get', GET_TTL_SECONDS);
  return `${base}/media/${media.id}/file?token=${encodeURIComponent(token)}`;
}

/** Delete a LOCAL file (and any half-written leftover). R2 objects are kept. */
export async function deleteLocal(key: string): Promise<void> {
  try {
    const p = localPath(key);
    await rm(p, { force: true });
    await rm(`${p}.part`, { force: true });
  } catch (err) {
    logger.warn('storage: could not delete local file', { key, error: String(err) });
  }
}
