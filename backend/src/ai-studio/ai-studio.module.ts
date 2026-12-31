import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import {
  AiStudioController,
  AiStudioStatusController,
  FpsController,
  WorkerController,
} from './ai-studio.controller.js';
import { AiStudioService } from './ai-studio.service.js';
import { FpsService } from './fps.service.js';
import { LocalProfileGuard, WorkerGuard } from './guards.js';
import { QueueService } from './queue.service.js';
import { AiStudioSettings } from './settings.js';

@Module({
  imports: [DatabaseModule],
  controllers: [AiStudioStatusController, AiStudioController, FpsController, WorkerController],
  providers: [
    AiStudioService,
    FpsService,
    QueueService,
    AiStudioSettings,
    LocalProfileGuard,
    WorkerGuard,
  ],
})
export class AiStudioModule {}
