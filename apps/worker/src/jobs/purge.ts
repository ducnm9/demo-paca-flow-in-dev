import { prisma } from '@paca-flow-demo/database';
import { config } from '../config';
import { logger } from '../logger';
import { deleteLocal } from '../storage';

/**
 * LOCAL storage housekeeping. Uploads that never completed (the browser died, the
 * user closed the tab) leave a PENDING or FAILED row and maybe a partial file on
 * the server volume. Delete them LOCAL_ORPHAN_HOURS after creation so the disk
 * does not fill up. The MediaAsset row is kept as PURGED for history.
 *
 * Extend `sweep` with your own retention rules (for example, delete files once
 * the record that uses them is finished).
 */

const SWEEP_INTERVAL_MS = 60 * 60 * 1000; // hourly

async function purge(mediaId: string, storageKey: string, reason: string): Promise<void> {
  // Flip the row first: a concurrent reader then sees "not SYNCED" and stops,
  // instead of reading a file that is about to disappear.
  const { count } = await prisma.mediaAsset.updateMany({
    where: { id: mediaId, storageProvider: 'LOCAL', syncStatus: { not: 'PURGED' } },
    data: { syncStatus: 'PURGED', syncError: null },
  });
  if (count === 0) return;
  await deleteLocal(storageKey);
  logger.info('purge: deleted local media', { mediaId, reason });
}

async function sweep(): Promise<void> {
  const orphanBefore = new Date(Date.now() - config.LOCAL_ORPHAN_HOURS * 3600_000);

  const abandoned = await prisma.mediaAsset.findMany({
    where: {
      storageProvider: 'LOCAL',
      syncStatus: { in: ['PENDING', 'FAILED'] },
      storageKey: { not: null },
      createdAt: { lt: orphanBefore },
    },
    select: { id: true, storageKey: true },
    take: 200,
  });
  for (const m of abandoned) {
    if (m.storageKey) await purge(m.id, m.storageKey, 'abandoned-upload');
  }
}

export function startPurgeSweep(): NodeJS.Timeout | null {
  if (config.STORAGE_PROVIDER.toLowerCase() !== 'local') return null;
  const tick = () => {
    sweep().catch((e) => logger.error('purge sweep failed', { error: String(e) }));
  };
  tick();
  return setInterval(tick, SWEEP_INTERVAL_MS);
}
