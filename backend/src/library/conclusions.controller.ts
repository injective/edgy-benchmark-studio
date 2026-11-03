import { Body, Controller, Get, Inject, Param, Post, Put, Query } from '@nestjs/common';
import { ConclusionsService } from './conclusions.service.js';

@Controller('library/conclusion-groups')
export class ConclusionsController {
  constructor(@Inject(ConclusionsService) private readonly conclusions: ConclusionsService) {}

  @Get()
  list(@Query('videoProjectId') videoProjectId: string) {
    return this.conclusions.list(videoProjectId);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.conclusions.get(id);
  }

  @Post()
  create(@Body() body: unknown) {
    return this.conclusions.save(body);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: { revision?: number }) {
    return this.conclusions.save(body, id, body?.revision);
  }
}
