import { Worker } from 'bullmq';
import { prisma } from '@paca-flow-demo/database';
import { config } from './config';
import { connection } from './redis';
import { logger } from './logger';
import { QUEUE, type MediaProcessJobData } from './queues';
import { processMedia } from './jobs/media-process';
import { startPurgeSweep } from './jobs/purge';
import { activeProvider } from './storage';

// One Worker per queue. Keep concurrency low: the target host is small
// (docs/adr/0006-single-vps-deployment.md).
const mediaWorker = new Worker<MediaProcessJobData>(
  QUEUE.MEDIA_PROCESS,
  (job) => processMedia(job.data.mediaAssetId),
  { connection, concurrency: config.WORKER_CONCURRENCY },
);

mediaWorker.on('failed', (job, err) =>
  logger.warn('media-process job failed (will retry if attempts remain)', {
    id: job?.id,
    attemptsMade: job?.attemptsMade,
    error: err.message,
  }),
);

const purgeTimer = startPurgeSweep();

logger.info('worker started', {
  concurrency: config.WORKER_CONCURRENCY,
  storage: activeProvider(),
});

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info('shutting down', { signal });
  if (purgeTimer) clearInterval(purgeTimer);
  await Promise.allSettled([mediaWorker.close()]);
  await connection.quit();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
