import { Queue } from 'bullmq';
import { QUEUE, type MediaProcessJobData } from '@paca-flow-demo/contracts';
import { connection } from './redis';

// Queue names and payload types are shared with the API through
// @paca-flow-demo/contracts (src/queues.ts). Add new queues there first.
export { QUEUE };
export type { MediaProcessJobData };

/**
 * Producer handle, for jobs that enqueue follow-up work. The API has its own
 * producer (apps/api/src/queue); consumers are wired in src/index.ts.
 */
export const mediaProcessQueue = new Queue<MediaProcessJobData>(QUEUE.MEDIA_PROCESS, {
  connection,
});
