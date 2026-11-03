import { Body, Controller, Get, Inject, Param, Post, Query } from '@nestjs/common';
import { LibraryService } from './library.service.js';

@Controller('library')
export class LibraryController {
  constructor(@Inject(LibraryService) private readonly library: LibraryService) {}

  @Get('status')
  status() {
    return this.library.status();
  }

  @Get('video-projects')
  listVideoProjects() {
    return this.library.listVideoProjects();
  }

  @Post('video-projects')
  createVideoProject(@Body() body: unknown) {
    return this.library.createVideoProject(body);
  }

  @Get('video-projects/:id/backup')
  exportVideoProject(@Param('id') id: string) {
    return this.library.exportVideoProject(id);
  }

  @Get('tests')
  listTests(@Query('videoProjectId') videoProjectId: string) {
    return this.library.listTests(videoProjectId);
  }

  @Post('tests')
  saveTest(@Body() body: unknown) {
    return this.library.saveTest(body);
  }

  @Get('tests/:id')
  getTest(@Param('id') id: string) {
    return this.library.getTest(id);
  }

  @Get('results')
  listResults(
    @Query('videoProjectId') videoProjectId?: string,
    @Query('device') device?: string,
    @Query('benchmark') benchmark?: string,
  ) {
    return this.library.listResults({ videoProjectId, device, benchmark });
  }
}
