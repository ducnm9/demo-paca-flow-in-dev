import {
  BadRequestException,
  HttpException,
  Injectable,
  Logger,
  PayloadTooLargeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat, statfs } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { Readable } from 'node:stream';
import { signMediaToken, verifyMediaToken, type MediaTokenPurpose } from '@paca-flow-demo/crypto';

/** Free space kept back on the volume so uploads never fill the disk. */
const DISK_RESERVE_BYTES = 1024 * 1024 * 1024; // 1 GB
/** Browser has this long to start + finish the PUT. */
const PUT_TTL_SECONDS = 60 * 60;
/** Download links stay valid this long (external services may fetch asynchronously). */
const GET_TTL_SECONDS = 6 * 60 * 60;

/**
 * STORAGE_PROVIDER=local: media lives on a volume shared by api (writes the
 * browser upload) and worker (housekeeping deletes abandoned uploads).
 * Files are exposed only through signed, expiring links on this API's domain.
 */
@Injectable()
export class LocalStorageService {
  private readonly log = new Logger(LocalStorageService.name);

  constructor(private readonly config: ConfigService) {}

  isEnabled(): boolean {
    return (this.config.get<string>('STORAGE_PROVIDER') ?? 'r2').toLowerCase() === 'local';
  }

  maxUploadBytes(): number {
    return (this.config.get<number>('LOCAL_MAX_UPLOAD_MB') ?? 500) * 1024 * 1024;
  }

  root(): string {
    return resolve(this.config.get<string>('UPLOAD_DIR') || join(tmpdir(), 'paca-flow-demo-uploads'));
  }

  /** Absolute path for a storage key, refusing anything that escapes root. */
  pathFor(key: string): string {
    const root = this.root();
    const p = resolve(root, key);
    if (!p.startsWith(root + sep)) throw new BadRequestException('Invalid storage key');
    return p;
  }

  private publicApiBase(): string {
    const base =
      this.config.get<string>('PUBLIC_API_URL') ||
      this.config.get<string>('NEXT_PUBLIC_API_URL') ||
      'http://localhost:4000/api/v1';
    return base.replace(/\/+$/, '');
  }

  private secret(): string {
    return this.config.getOrThrow<string>('AUTH_SECRET');
  }

  /** Reject the upload up front if it would eat into the disk reserve. */
  async assertFreeSpace(bytes: number): Promise<void> {
    await mkdir(this.root(), { recursive: true });
    const fs = await statfs(this.root());
    const free = Number(fs.bavail) * Number(fs.bsize);
    if (free - bytes < DISK_RESERVE_BYTES) {
      const freeMb = Math.max(0, Math.floor((free - DISK_RESERVE_BYTES) / 1024 / 1024));
      throw new HttpException(
        `Not enough free disk space on the server (about ${freeMb} MB available for uploads)`,
        507, // Insufficient Storage
      );
    }
  }

  uploadUrl(mediaId: string): string {
    return this.signedUrl(mediaId, 'put', 'content', PUT_TTL_SECONDS);
  }

  downloadUrl(mediaId: string): string {
    return this.signedUrl(mediaId, 'get', 'file', GET_TTL_SECONDS);
  }

  private signedUrl(
    mediaId: string,
    purpose: MediaTokenPurpose,
    path: string,
    ttl: number,
  ): string {
    const token = signMediaToken(this.secret(), mediaId, purpose, ttl);
    return `${this.publicApiBase()}/media/${mediaId}/${path}?token=${encodeURIComponent(token)}`;
  }

  verify(mediaId: string, token: string | undefined, purpose: MediaTokenPurpose): boolean {
    return verifyMediaToken(this.secret(), token, mediaId, purpose);
  }

  /**
   * Stream a request body to disk. Writes to `<file>.part` and renames on
   * success, so a half-finished upload is never mistaken for a complete file.
   * Aborts once more than `maxBytes` arrive.
   */
  async writeStream(key: string, body: Readable, maxBytes: number): Promise<number> {
    const finalPath = this.pathFor(key);
    const partPath = `${finalPath}.part`;
    await mkdir(dirname(finalPath), { recursive: true });

    let received = 0;
    const limiter = new Transform({
      transform(chunk: Buffer, _enc, cb) {
        received += chunk.length;
        if (received > maxBytes) cb(new PayloadTooLargeException('Upload is larger than declared'));
        else cb(null, chunk);
      },
    });

    try {
      await pipeline(body, limiter, createWriteStream(partPath, { flags: 'w' }));
      await rename(partPath, finalPath);
      return received;
    } catch (err) {
      await rm(partPath, { force: true });
      throw err;
    }
  }

  /** Size of a stored file, or null if it is not there. */
  async size(key: string): Promise<number | null> {
    try {
      const s = await stat(this.pathFor(key));
      return s.isFile() ? s.size : null;
    } catch {
      return null;
    }
  }

  async remove(key: string): Promise<void> {
    try {
      const p = this.pathFor(key);
      await rm(p, { force: true });
      await rm(`${p}.part`, { force: true });
    } catch (err) {
      this.log.warn(`could not delete ${key}: ${(err as Error).message}`);
    }
  }
}
