import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { LibraryController } from './library.controller.js';
import { LibraryService } from './library.service.js';
import { ConclusionsController } from './conclusions.controller.js';
import { ConclusionsService } from './conclusions.service.js';
import { PcPresetsController } from './pc-presets.controller.js';
import { PcPresetsService } from './pc-presets.service.js';
import { PcLibrariesController } from './pc-libraries.controller.js';
import { PcLibrariesService } from './pc-libraries.service.js';

@Module({
  imports: [DatabaseModule],
  controllers: [
    LibraryController,
    ConclusionsController,
    PcPresetsController,
    PcLibrariesController,
  ],
  providers: [LibraryService, ConclusionsService, PcPresetsService, PcLibrariesService],
})
export class LibraryModule {}
