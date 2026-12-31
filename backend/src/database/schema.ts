import {
  doublePrecision,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { Project } from '../../../src/models/project.js';
import type { PcConfig } from '../../../src/models/pc-config.js';
import type {
  PcHardware,
  PcVisual,
  PcLibraryKind,
} from '../../../src/models/pc-preset-libraries.js';
import type { JobKind, JobState, ReferenceView, Role } from '../../../src/models/ai-studio.js';
import type { GpuSpec } from '../../../src/models/scene-spec.js';
import type {
  Segment,
  TranscriptRequest,
  TranscriptResult,
} from '../../../src/models/transcript.js';
import type { FpsJobPayload } from '../../../src/models/fps.js';

export const pcPresetLibraries = pgTable('pc_preset_libraries', {
  id: uuid('id').defaultRandom().primaryKey(),
  kind: text('kind').$type<PcLibraryKind>().notNull(),
  name: text('name').notNull(),
  document: jsonb('document').$type<PcHardware | PcVisual>().notNull(),
  revision: integer('revision').default(1).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const pcPresets = pgTable('pc_presets', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  document: jsonb('document').$type<PcConfig>().notNull(),
  revision: integer('revision').default(1).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const videoProjects = pgTable('video_projects', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// A saved test is an immutable version. The snapshot restores the complete editor.
export const savedTests = pgTable(
  'saved_tests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    videoProjectId: uuid('video_project_id')
      .notNull()
      .references(() => videoProjects.id),
    name: text('name').notNull(),
    testMode: text('test_mode').notNull(),
    benchmarkName: text('benchmark_name').notNull(),
    resolution: text('resolution').notNull(),
    graphicsSettings: text('graphics_settings').notNull(),
    snapshot: jsonb('snapshot').$type<Project>().notNull(),
    appVersion: text('app_version').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('saved_tests_video_index').on(table.videoProjectId, table.createdAt)],
);

export const devices = pgTable(
  'devices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    normalizedName: text('normalized_name').notNull(),
  },
  (table) => [uniqueIndex('devices_name_unique').on(table.normalizedName)],
);

// One row per card, even when the chart contains several cards.
export const testResults = pgTable(
  'test_results',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    savedTestId: uuid('saved_test_id')
      .notNull()
      .references(() => savedTests.id),
    deviceId: uuid('device_id')
      .notNull()
      .references(() => devices.id),
    deviceName: text('device_name').notNull(),
    vendor: text('vendor'),
    status: text('status').notNull(),
    position: integer('position').notNull(),
    notes: text('notes'),
  },
  (table) => [
    index('test_results_device_index').on(table.deviceId),
    index('test_results_test_index').on(table.savedTestId),
  ],
);

export const resultMetrics = pgTable(
  'result_metrics',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    resultId: uuid('result_id')
      .notNull()
      .references(() => testResults.id),
    key: text('key').notNull(),
    label: text('label').notNull(),
    unit: text('unit').notNull(),
    value: doublePrecision('value'),
  },
  (table) => [index('result_metrics_result_index').on(table.resultId)],
);

export const conclusionGroups = pgTable(
  'conclusion_groups',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    videoProjectId: uuid('video_project_id')
      .notNull()
      .references(() => videoProjects.id),
    name: text('name').notNull(),
    rowsPerSlide: integer('rows_per_slide').notNull(),
    showComparison: boolean('show_comparison').default(false).notNull(),
    revision: integer('revision').default(1).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('conclusion_groups_video_index').on(table.videoProjectId)],
);

export const conclusionGroupItems = pgTable(
  'conclusion_group_items',
  {
    groupId: uuid('group_id')
      .notNull()
      .references(() => conclusionGroups.id),
    savedTestId: uuid('saved_test_id')
      .notNull()
      .references(() => savedTests.id),
    metricKey: text('metric_key').notNull(),
    position: integer('position').notNull(),
  },
  (table) => [primaryKey({ columns: [table.groupId, table.savedTestId] })],
);

// AI 3D Studio. UUID keys and relative storage keys keep these rows movable to Neon later.

const createdAt = () => timestamp('created_at', { withTimezone: true }).defaultNow().notNull();

export const users = pgTable('users', {
  id: uuid('id').primaryKey(),
  displayName: text('display_name').notNull(),
  createdAt: createdAt(),
});

export const workspaces = pgTable('workspaces', {
  id: uuid('id').primaryKey(),
  name: text('name').notNull(),
  createdAt: createdAt(),
});

export const workspaceMemberships = pgTable(
  'workspace_memberships',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    role: text('role').$type<Role>().notNull(),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.userId] })],
);

export const aiProjects = pgTable(
  'ai_projects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id),
    title: text('title').notNull(),
    vendor: text('vendor').notNull(),
    model: text('model').notNull(),
    brief: text('brief').notNull(),
    createdAt: createdAt(),
  },
  (table) => [index('ai_projects_workspace_index').on(table.workspaceId, table.createdAt)],
);

export const aiJobs = pgTable(
  'ai_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id),
    projectId: uuid('project_id').references(() => aiProjects.id),
    requestedBy: uuid('requested_by')
      .notNull()
      .references(() => users.id),
    machineId: uuid('machine_id').notNull(),
    kind: text('kind').$type<JobKind>().notNull(),
    payload: jsonb('payload').$type<GpuSpec | TranscriptRequest | FpsJobPayload>(),
    state: text('state').$type<JobState>().notNull(),
    progress: integer('progress'),
    attempts: integer('attempts').default(0).notNull(),
    idempotencyKey: uuid('idempotency_key').notNull(),
    retryOfJobId: uuid('retry_of_job_id'),
    error: text('error'),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex('ai_jobs_idempotency_unique').on(table.workspaceId, table.idempotencyKey),
    index('ai_jobs_queue_index').on(table.machineId, table.state, table.createdAt),
  ],
);

export const aiJobAttempts = pgTable(
  'ai_job_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    jobId: uuid('job_id')
      .notNull()
      .references(() => aiJobs.id),
    attempt: integer('attempt').notNull(),
    leaseTokenHash: text('lease_token_hash').notNull(),
    leaseUntil: timestamp('lease_until', { withTimezone: true }).notNull(),
    startedAt: createdAt(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
  },
  (table) => [uniqueIndex('ai_job_attempts_unique').on(table.jobId, table.attempt)],
);

export const aiJobEvents = pgTable(
  'ai_job_events',
  {
    jobId: uuid('job_id')
      .notNull()
      .references(() => aiJobs.id),
    sequence: integer('sequence').notNull(),
    message: text('message').notNull(),
    createdAt: createdAt(),
  },
  (table) => [primaryKey({ columns: [table.jobId, table.sequence] })],
);

export const aiArtifacts = pgTable(
  'ai_artifacts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id),
    jobId: uuid('job_id')
      .notNull()
      .references(() => aiJobs.id),
    attemptId: uuid('attempt_id')
      .notNull()
      .references(() => aiJobAttempts.id),
    machineId: uuid('machine_id').notNull(),
    name: text('name').notNull(),
    storageKey: text('storage_key').notNull(),
    bytes: integer('bytes').notNull(),
    sha256: text('sha256').notNull(),
    createdAt: createdAt(),
  },
  (table) => [uniqueIndex('ai_artifacts_attempt_name').on(table.attemptId, table.name)],
);

export const aiReferences = pgTable(
  'ai_references',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id),
    projectId: uuid('project_id')
      .notNull()
      .references(() => aiProjects.id),
    machineId: uuid('machine_id').notNull(),
    view: text('view').$type<ReferenceView>().notNull(),
    mime: text('mime').notNull(),
    storageKey: text('storage_key').notNull(),
    bytes: integer('bytes').notNull(),
    sha256: text('sha256').notNull(),
    createdAt: createdAt(),
  },
  (table) => [index('ai_references_project_index').on(table.projectId, table.createdAt)],
);

/** One per transcription job. Text is kept here only when the user chose the database. */
export const aiTranscripts = pgTable(
  'ai_transcripts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id),
    jobId: uuid('job_id')
      .notNull()
      .references(() => aiJobs.id),
    url: text('url').notNull(),
    title: text('title').notNull(),
    language: text('language').notNull(),
    source: text('source').$type<TranscriptResult['source']>().notNull(),
    text: text('text'),
    segments: jsonb('segments').$type<Segment[]>(),
    createdAt: createdAt(),
  },
  (table) => [uniqueIndex('ai_transcripts_job_unique').on(table.jobId)],
);

/** A recording uploaded for FPS analysis. The file lives under the artifact root. */
export const aiVideos = pgTable(
  'ai_videos',
  {
    id: uuid('id').primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id),
    machineId: uuid('machine_id').notNull(),
    name: text('name').notNull(),
    storageKey: text('storage_key').notNull(),
    bytes: doublePrecision('bytes').notNull(),
    duration: doublePrecision('duration').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    createdAt: createdAt(),
  },
  (table) => [index('ai_videos_workspace_index').on(table.workspaceId, table.createdAt)],
);

export const aiWorkers = pgTable('ai_workers', {
  machineId: uuid('machine_id').primaryKey(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull(),
});
