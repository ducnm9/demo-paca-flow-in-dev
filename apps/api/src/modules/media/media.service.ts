import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { PrismaService } from '../../prisma/prisma.service';
import { ProjectsService } from '../projects/projects.service';
import { MediaQueueService } from '../../queue/media-queue.service';
import { StorageService } from './storage.service';
import { LocalStorageService } from './local-storage.service';

/** Upper bound on a direct upload (kept in step with RequestUploadDto). */
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB

/** Accepted upload types. Extend this list to allow documents, audio, etc. */
const ALLOWED_MIME_PREFIXES = ['image/', 'video/'];

/** Collapse a filename to a key-safe tail; never empty. */
function safeName(name: string): string {
  const cleaned = name
    .replace(/[^\w.-]+/g, '_')
    .replace(/^_+/, '')
    .slice(-80);
  return cleaned || 'file';
}

/** Columns safe to return (no token material lives on MediaAsset anyway). */
const SAFE_SELECT = {
  id: true,
  projectId: true,
  originalFilename: true,
  mimeType: true,
  fileSize: true,
  storageProvider: true,
  storageKey: true,
  syncStatus: true,
  syncError: true,
  createdAt: true,
  updatedAt: true,
} as const;

interface MediaRow {
  id: string;
  projectId: string;
  originalFilename: string;
  mimeType: string;
  fileSize: bigint | null;
  storageProvider: string;
  storageKey: string | null;
  syncStatus: string;
  syncError: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** DTO — BigInt fileSize → string so the response serializes to JSON. */
function toDto(m: MediaRow) {
  return {
    id: m.id,
    projectId: m.projectId,
    originalFilename: m.originalFilename,
    mimeType: m.mimeType,
    fileSize: m.fileSize != null ? m.fileSize.toString() : null,
    storageProvider: m.storageProvider,
    storageKey: m.storageKey,
    syncStatus: m.syncStatus,
    syncError: m.syncError,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly queue: MediaQueueService,
    private readonly storage: StorageService,
    private readonly local: LocalStorageService,
  ) {}

  /** Where new media is stored, per STORAGE_PROVIDER. */
  private provider(): 'LOCAL' | 'R2' {
    return this.local.isEnabled() ? 'LOCAL' : 'R2';
  }

  async list(ownerId: string, projectId: string) {
    await this.projects.assertOwned(ownerId, projectId);
    const rows = await this.prisma.mediaAsset.findMany({
      // PURGED = LOCAL file already deleted by housekeeping; nothing to serve.
      where: { projectId, project: { ownerId }, syncStatus: { not: 'PURGED' } },
      orderBy: { createdAt: 'desc' },
      select: SAFE_SELECT,
    });
    return rows.map(toDto);
  }

  /**
   * Local upload, step 1: create a PENDING MediaAsset pointing at a fresh R2 key
   * and hand back a presigned PUT URL for the browser to upload the bytes to.
   */
  async createUploadTarget(
    ownerId: string,
    projectId: string,
    input: { filename: string; mimeType: string; fileSize: number },
  ) {
    await this.projects.assertOwned(ownerId, projectId);
    if (!ALLOWED_MIME_PREFIXES.some((prefix) => input.mimeType.startsWith(prefix))) {
      throw new BadRequestException('Unsupported file type');
    }
    if (this.local.isEnabled()) return this.createLocalUploadTarget(projectId, input);
    if (input.fileSize <= 0 || input.fileSize > MAX_UPLOAD_BYTES) {
      throw new BadRequestException('File size is out of range (max 2 GB)');
    }

    const key = `projects/${projectId}/media/${randomUUID()}-${safeName(input.filename)}`;
    const uploadUrl = await this.storage.signedPutUrl(key, input.mimeType);

    const media = await this.prisma.mediaAsset.create({
      data: {
        projectId,
        originalFilename: input.filename,
        mimeType: input.mimeType,
        fileSize: BigInt(input.fileSize),
        storageProvider: 'R2',
        storageKey: key,
        syncStatus: 'PENDING',
      },
      select: SAFE_SELECT,
    });

    return { ...toDto(media), uploadUrl };
  }

  /** LOCAL variant: the browser PUTs to this API (signed link) instead of R2. */
  private async createLocalUploadTarget(
    projectId: string,
    input: { filename: string; mimeType: string; fileSize: number },
  ) {
    const max = this.local.maxUploadBytes();
    if (input.fileSize <= 0 || input.fileSize > max) {
      throw new BadRequestException(
        `File size is out of range (max ${Math.round(max / 1024 / 1024)} MB)`,
      );
    }
    await this.local.assertFreeSpace(input.fileSize);

    const id = randomUUID();
    const media = await this.prisma.mediaAsset.create({
      data: {
        id,
        projectId,
        originalFilename: input.filename,
        mimeType: input.mimeType,
        fileSize: BigInt(input.fileSize),
        storageProvider: 'LOCAL',
        storageKey: `projects/${projectId}/${id}/${safeName(input.filename)}`,
        syncStatus: 'PENDING',
      },
      select: SAFE_SELECT,
    });
    return { ...toDto(media), uploadUrl: this.local.uploadUrl(id) };
  }

  /**
   * LOCAL upload body (public route, authorized by the signed 'put' token).
   * Streams to disk; never buffers the file in memory.
   */
  async receiveLocalUpload(mediaId: string, token: string | undefined, body: Readable) {
    if (!this.local.verify(mediaId, token, 'put')) {
      throw new ForbiddenException('Invalid or expired upload link');
    }
    const media = await this.prisma.mediaAsset.findUnique({ where: { id: mediaId } });
    if (!media || media.storageProvider !== 'LOCAL' || !media.storageKey) {
      throw new NotFoundException('Media not found');
    }
    if (media.syncStatus !== 'PENDING') {
      throw new BadRequestException('This upload is already complete');
    }
    const declared = media.fileSize != null ? Number(media.fileSize) : this.local.maxUploadBytes();
    const limit = Math.min(declared, this.local.maxUploadBytes());
    try {
      const size = await this.local.writeStream(media.storageKey, body, limit);
      return { size };
    } catch (err) {
      if (err instanceof PayloadTooLargeException) throw err;
      throw new BadRequestException('Upload was interrupted');
    }
  }

  /** LOCAL download (public route, signed 'get' token) → absolute path + type. */
  async resolveLocalDownload(mediaId: string, token: string | undefined) {
    if (!this.local.verify(mediaId, token, 'get')) {
      throw new ForbiddenException('Invalid or expired media link');
    }
    const media = await this.prisma.mediaAsset.findUnique({ where: { id: mediaId } });
    if (
      !media ||
      media.storageProvider !== 'LOCAL' ||
      media.syncStatus !== 'SYNCED' ||
      !media.storageKey ||
      (await this.local.size(media.storageKey)) == null
    ) {
      throw new NotFoundException('Media not found');
    }
    return { path: this.local.pathFor(media.storageKey), mimeType: media.mimeType };
  }

  /**
   * Local upload, step 2: the browser finished the PUT — confirm the object is in
   * R2 and flip the asset to SYNCED (or FAILED if it never landed).
   */
  async confirmUpload(ownerId: string, mediaId: string) {
    const existing = await this.prisma.mediaAsset.findFirst({
      where: { id: mediaId, project: { ownerId } },
      select: SAFE_SELECT,
    });
    if (!existing) throw new NotFoundException('Media not found');
    if (existing.syncStatus === 'SYNCED') {
      // A retried confirm (e.g. the first enqueue failed) must still hand off the job.
      // BullMQ dedupes by jobId only while the job is queued; once it completed it can run
      // again, which is fine because media-process is idempotent.
      await this.queue.enqueueProcess(existing.id);
      return toDto(existing);
    }
    if (!existing.storageKey) throw new BadRequestException('Media has no storage key');

    const head =
      existing.storageProvider === 'LOCAL'
        ? await this.local
            .size(existing.storageKey)
            .then((size) => (size == null ? null : { size }))
        : await this.storage.headObject(existing.storageKey);
    if (!head) {
      const failed = await this.prisma.mediaAsset.update({
        where: { id: mediaId },
        data: { syncStatus: 'FAILED', syncError: 'Upload not found in storage' },
        select: SAFE_SELECT,
      });
      return toDto(failed);
    }

    const media = await this.prisma.mediaAsset.update({
      where: { id: mediaId },
      data: {
        syncStatus: 'SYNCED',
        syncError: null,
        fileSize: head.size != null ? BigInt(head.size) : existing.fileSize,
      },
      select: SAFE_SELECT,
    });
    // Hand off post-upload work (metadata, thumbnails, ...) to the worker.
    await this.queue.enqueueProcess(media.id);
    return toDto(media);
  }
}
