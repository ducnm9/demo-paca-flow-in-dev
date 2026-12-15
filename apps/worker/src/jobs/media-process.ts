import { prisma } from '@paca-flow-demo/database';
import { logger } from '../logger';

/**
 * Reference job: runs after the API confirms an upload (see
 * apps/api/src/queue/media-queue.service.ts). Replace the body with real work,
 * for example reading image dimensions, probing video duration, or generating a
 * thumbnail, then write the result back to the MediaAsset (width, height,
 * durationSeconds, metadata).
 *
 * Rules for every job (docs/playbooks/add-background-job.md):
 *  - Idempotent: BullMQ retries on failure, and the same job may run twice.
 *  - Re-read the row; never trust the payload beyond the id.
 *  - Stream large files; do not buffer them (the target host is small).
 *  - Throw to trigger a retry; return normally when there is nothing to do.
 */
export async function processMedia(mediaAssetId: string): Promise<void> {
  const media = await prisma.mediaAsset.findUnique({
    where: { id: mediaAssetId },
    select: { id: true, syncStatus: true, metadata: true },
  });
  if (!media) {
    logger.warn('media-process: media not found', { mediaAssetId });
    return;
  }
  if (media.syncStatus !== 'SYNCED') {
    logger.info('media-process: skipped, not SYNCED', { mediaAssetId, status: media.syncStatus });
    return;
  }

  const current =
    media.metadata && typeof media.metadata === 'object' && !Array.isArray(media.metadata)
      ? media.metadata
      : {};
  // Idempotency: a re-enqueued or retried job finds the work already done and stops.
  if ('processedAt' in current) {
    logger.info('media-process: skipped, already processed', { mediaAssetId });
    return;
  }
  await prisma.mediaAsset.update({
    where: { id: mediaAssetId },
    data: { metadata: { ...current, processedAt: new Date().toISOString() } },
  });
  logger.info('media-process: done', { mediaAssetId });
}
