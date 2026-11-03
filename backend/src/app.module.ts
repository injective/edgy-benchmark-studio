import { Module } from '@nestjs/common';
import { LibraryModule } from './library/library.module.js';

@Module({
  imports: [LibraryModule],
})
export class AppModule {}
