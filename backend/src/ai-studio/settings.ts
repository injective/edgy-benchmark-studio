import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { isLocalProfile } from '../config/environment.js';

@Injectable()
export class AiStudioSettings {
  private env(name: string): string {
    const value = process.env[name];
    if (!value) throw new Error(`Missing ${name}. Run: npm run ai:setup`);
    return value;
  }
  get enabled() {
    return isLocalProfile();
  }
  get machineId() {
    return z.uuid().parse(this.env('AI_MACHINE_ID'));
  }
  get workerToken() {
    return this.env('AI_WORKER_TOKEN');
  }
  get artifactRoot() {
    return this.env('AI_ARTIFACT_ROOT');
  }
  get leaseSeconds() {
    return Number(process.env.AI_LEASE_SECONDS) || 30;
  }
}
