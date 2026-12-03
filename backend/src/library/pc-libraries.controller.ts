import { Body, Controller, Get, Inject, Param, Post, Put } from '@nestjs/common';
import { PcLibrariesService } from './pc-libraries.service.js';

@Controller('library/pc-preset-libraries')
export class PcLibrariesController {
  constructor(@Inject(PcLibrariesService) private readonly presets: PcLibrariesService) {}
  @Get(':kind') list(@Param('kind') kind: string) {
    return this.presets.list(kind);
  }
  @Get(':kind/:id') get(@Param('kind') kind: string, @Param('id') id: string) {
    return this.presets.get(kind, id);
  }
  @Post(':kind') create(@Param('kind') kind: string, @Body() body: unknown) {
    return this.presets.save(kind, body);
  }
  @Put(':kind/:id') update(
    @Param('kind') kind: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.presets.save(kind, body, id);
  }
}
