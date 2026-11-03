import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { LibraryController } from './library.controller.js';
import { LibraryService } from './library.service.js';

@Module({
  imports: [DatabaseModule],
  controllers: [LibraryController],
  providers: [LibraryService],
})
export class LibraryModule {}
