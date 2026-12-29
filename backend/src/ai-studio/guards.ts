import { timingSafeEqual } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AiStudioSettings } from './settings.js';

@Injectable()
export class LocalProfileGuard implements CanActivate {
  constructor(@Inject(AiStudioSettings) private readonly settings: AiStudioSettings) {}
  canActivate(): boolean {
    if (!this.settings.enabled)
      throw new ServiceUnavailableException('AI Studio runs only in the local profile.');
    return true;
  }
}

/** Worker routes: bearer token, and never callable from a web page. */
@Injectable()
export class WorkerGuard implements CanActivate {
  constructor(@Inject(AiStudioSettings) private readonly settings: AiStudioSettings) {}
  canActivate(context: ExecutionContext): boolean {
    const { headers } = context.switchToHttp().getRequest<Request>();
    if (!this.settings.enabled) throw new ForbiddenException();
    const given = Buffer.from(headers.authorization ?? '');
    const expected = Buffer.from(`Bearer ${this.settings.workerToken}`);
    if (headers.origin || given.length !== expected.length || !timingSafeEqual(given, expected))
      throw new ForbiddenException();
    return true;
  }
}
