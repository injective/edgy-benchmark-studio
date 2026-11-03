import { z } from 'zod';
import { projectSchema, type Project } from './project.js';

export const videoProjectInputSchema = z.object({
  name: z.string().trim().min(1).max(160),
});

export const saveTestInputSchema = z.object({
  videoProjectId: z.uuid(),
  name: z.string().trim().min(1).max(160),
  project: projectSchema,
});

export interface VideoProjectSummary {
  id: string;
  name: string;
  createdAt: string;
}

export interface SavedTestSummary {
  id: string;
  videoProjectId: string;
  name: string;
  testMode: string;
  benchmarkName: string;
  resolution: string;
  graphicsSettings: string;
  metricOptions?: Array<{ key: string; label: string }>;
  createdAt: string;
}

export interface SavedTest extends SavedTestSummary {
  snapshot: Project;
  appVersion: string;
}
