import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { QUEUE, type MediaProcessJobData } from '@paca-flow-demo/contracts';

/**
 * Producer for the worker's media-process queue. The worker owns the consumer
 * (apps/worker/src/jobs/media-process.ts); the API only pushes `{ mediaAssetId }`.
 * Queue name and payload type come from @paca-flow-demo/contracts so both sides agree.
 *
 * This is the reference producer: copy it to add another queue
 * (docs/playbooks/add-background-job.md).
 */
@Injectable()
export class MediaQueueService implements OnModuleDestroy {
  private readonly logger = new Logger(MediaQueueService.name);
  private readonly connection: IORedis;
  private readonly queue: Queue<MediaProcessJobData>;

  constructor(config: ConfigService) {
    const url = config.get<string>('REDIS_URL') ?? 'redis://localhost:6379';
    // BullMQ requires maxRetriesPerRequest: null on its connections.
    this.connection = new IORedis(url, { maxRetriesPerRequest: null });
    this.queue = new Queue<MediaProcessJobData>(QUEUE.MEDIA_PROCESS, {
      connection: this.connection,
    });
  }

  async enqueueProcess(mediaAssetId: string): Promise<void> {
    await this.queue.add(
      'process',
      { mediaAssetId },
      {
        // Same id while queued → BullMQ ignores the duplicate. Completed jobs are removed
        // (removeOnComplete), so a later enqueue runs again: the consumer must be idempotent.
        // BullMQ rejects custom ids containing ':' (unless exactly 3 parts), so use '-'.
        jobId: `media-process-${mediaAssetId}`,
        attempts: 3,
        backoff: { type: 'exponential', delay: 5_000 },
        removeOnComplete: true,
        removeOnFail: 100,
      },
    );
    this.logger.log(`enqueued media-process for ${mediaAssetId}`);
  }

  async onModuleDestroy(): Promise<void> {
    await this.queue.close();
    await this.connection.quit();
  }
}
