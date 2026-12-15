import { Module } from '@nestjs/common';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { StorageService } from './storage.service';
import { LocalStorageService } from './local-storage.service';
import { ProjectsModule } from '../projects/projects.module';
import { QueueModule } from '../../queue/queue.module';

@Module({
  imports: [ProjectsModule, QueueModule],
  controllers: [MediaController],
  providers: [MediaService, StorageService, LocalStorageService],
})
export class MediaModule {}
