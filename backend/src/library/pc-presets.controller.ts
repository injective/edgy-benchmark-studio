import { Body, Controller, Get, Inject, Param, Post, Put } from '@nestjs/common';
import { PcPresetsService } from './pc-presets.service.js';

@Controller('library/pc-presets')
export class PcPresetsController {
  constructor(@Inject(PcPresetsService) private readonly presets: PcPresetsService) {}
  @Get() list() {
    return this.presets.list();
  }
  @Get(':id') get(@Param('id') id: string) {
    return this.presets.get(id);
  }
  @Post() create(@Body() body: unknown) {
    return this.presets.save(body);
  }
  @Put(':id') update(@Param('id') id: string, @Body() body: unknown) {
    return this.presets.save(body, id);
  }
}
