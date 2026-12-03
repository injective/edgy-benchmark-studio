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
