import { Module } from '@nestjs/common';
import { MediaQueueService } from './media-queue.service';

@Module({
  providers: [MediaQueueService],
  exports: [MediaQueueService],
})
export class QueueModule {}
