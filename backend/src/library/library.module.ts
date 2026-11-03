import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { LibraryController } from './library.controller.js';
import { LibraryService } from './library.service.js';
import { ConclusionsController } from './conclusions.controller.js';
import { ConclusionsService } from './conclusions.service.js';

@Module({
  imports: [DatabaseModule],
  controllers: [LibraryController, ConclusionsController],
  providers: [LibraryService, ConclusionsService],
})
export class LibraryModule {}
