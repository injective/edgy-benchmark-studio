import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  Req,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { localOwner } from '../identity/identity.js';
import { AiStudioService } from './ai-studio.service.js';
import { LocalProfileGuard, WorkerGuard } from './guards.js';
import { FpsService } from './fps.service.js';
import { QueueService } from './queue.service.js';

@Controller('ai-studio')
export class AiStudioStatusController {
  constructor(@Inject(AiStudioService) private readonly studio: AiStudioService) {}
  @Get('status')
  status() {
    return this.studio.status();
  }
}

// The principal comes from the server, never from the request.
@Controller('ai-studio')
@UseGuards(LocalProfileGuard)
export class AiStudioController {
  constructor(@Inject(AiStudioService) private readonly studio: AiStudioService) {}

  @Get('projects')
  projects() {
    return this.studio.listProjects(localOwner);
  }
  @Post('projects')
  createProject(@Body() body: unknown) {
    return this.studio.createProject(localOwner, body);
  }
  @Get('transcripts')
  transcripts() {
    return this.studio.listTranscripts(localOwner);
  }
  @Post('transcripts')
  @HttpCode(202)
  transcribe(@Body() body: unknown) {
    return this.studio.enqueueTranscript(localOwner, body);
  }
  @Get('transcripts/:id')
  transcript(@Param('id') id: string) {
    return this.studio.transcript(localOwner, id);
  }
  @Get('projects/:id/references')
  references(@Param('id') id: string) {
    return this.studio.listReferences(localOwner, id);
  }
  @Post('projects/:id/references')
  addReference(@Param('id') id: string, @Headers('x-view') view: string, @Body() content: unknown) {
    return this.studio.addReference(localOwner, id, view, content);
  }
  @Get('references/:id')
  async reference(@Param('id') id: string) {
    const { mime, content } = await this.studio.reference(localOwner, id);
    return new StreamableFile(content, { type: mime });
  }
  @Delete('references/:id')
  removeReference(@Param('id') id: string) {
    return this.studio.removeReference(localOwner, id);
  }
  @Get('projects/:id/jobs')
  jobs(@Param('id') id: string) {
    return this.studio.listJobs(localOwner, id);
  }
  @Post('projects/:id/jobs')
  @HttpCode(202)
  enqueue(@Param('id') id: string, @Body() body: unknown) {
    return this.studio.enqueue(localOwner, id, body);
  }
  @Get('jobs/:id')
  job(@Param('id') id: string) {
    return this.studio.getJob(localOwner, id);
  }
  @Post('jobs/:id/cancel')
  cancel(@Param('id') id: string) {
    return this.studio.cancel(localOwner, id);
  }
  @Post('jobs/:id/retry')
  @HttpCode(202)
  retry(@Param('id') id: string, @Body() body: unknown) {
    return this.studio.retry(localOwner, id, body);
  }
  @Get('artifacts/:id')
  async artifact(@Param('id') id: string) {
    const { name, content } = await this.studio.artifact(localOwner, id);
    const type = name.endsWith('.png')
      ? 'image/png'
      : name.endsWith('.mp4')
        ? 'video/mp4'
        : /\.(txt|srt)$/.test(name)
          ? 'text/plain; charset=utf-8'
          : 'application/octet-stream';
    return new StreamableFile(content, { type, disposition: `attachment; filename="${name}"` });
  }
}

@Controller('ai-studio')
@UseGuards(LocalProfileGuard)
export class FpsController {
  constructor(@Inject(FpsService) private readonly fps: FpsService) {}

  @Get('videos')
  videos() {
    return this.fps.listVideos(localOwner);
  }
  // The body is the file itself; no body parser accepts its type, so it arrives as a stream.
  @Post('videos')
  addVideo(@Headers('x-file-name') name: string, @Req() request: Request) {
    if (request.headers['content-type'] !== 'application/x-video')
      throw new BadRequestException('Send the video as application/x-video.');
    return this.fps.addVideo(localOwner, name, request);
  }
  @Get('videos/:id/frame')
  async frame(@Param('id') id: string, @Query('time') time: string) {
    return new StreamableFile(await this.fps.frame(localOwner, id, time), { type: 'image/jpeg' });
  }
  @Delete('videos/:id')
  removeVideo(@Param('id') id: string) {
    return this.fps.removeVideo(localOwner, id);
  }
  @Get('fps')
  results() {
    return this.fps.listResults(localOwner);
  }
  @Post('fps')
  @HttpCode(202)
  analyse(@Body() body: unknown) {
    return this.fps.enqueue(localOwner, body);
  }
}

@Controller('internal/worker')
@UseGuards(WorkerGuard)
export class WorkerController {
  constructor(@Inject(QueueService) private readonly queue: QueueService) {}

  @Post('claim')
  @HttpCode(200)
  async claim(@Body() body: unknown) {
    return { job: await this.queue.claim(body) };
  }
  @Post('jobs/:id/heartbeat')
  @HttpCode(200)
  heartbeat(@Param('id') id: string, @Body() body: unknown) {
    return this.queue.heartbeat(id, body);
  }
  @Post('jobs/:id/progress')
  @HttpCode(200)
  progress(@Param('id') id: string, @Body() body: unknown) {
    return this.queue.progress(id, body);
  }
  @Post('jobs/:id/files/:name')
  @HttpCode(200)
  artifact(
    @Param('id') id: string,
    @Param('name') name: string,
    @Headers('x-lease-token') token: string,
    @Body() content: unknown,
  ) {
    return this.queue.artifact(id, name, token, content);
  }
  @Post('jobs/:id/transcript')
  @HttpCode(200)
  transcript(
    @Param('id') id: string,
    @Headers('x-lease-token') token: string,
    @Body() content: unknown,
  ) {
    return this.queue.transcript(id, token, content);
  }
  @Post('jobs/:id/references')
  @HttpCode(200)
  references(@Param('id') id: string, @Body() body: unknown) {
    return this.queue.references(id, body);
  }
  @Post('jobs/:id/complete')
  @HttpCode(200)
  complete(@Param('id') id: string, @Body() body: unknown) {
    return this.queue.complete(id, body);
  }
  @Post('jobs/:id/fail')
  @HttpCode(200)
  fail(@Param('id') id: string, @Body() body: unknown) {
    return this.queue.fail(id, body);
  }
}
