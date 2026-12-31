import { Module } from '@nestjs/common';
import { AiStudioModule } from './ai-studio/ai-studio.module.js';
import { LibraryModule } from './library/library.module.js';

@Module({
  imports: [LibraryModule, AiStudioModule],
})
export class AppModule {}
