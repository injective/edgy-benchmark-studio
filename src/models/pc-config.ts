import { z } from 'zod';
import { chartFontIds } from '../utils/fontIds.js';

const color = z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a six-digit hex color.');
export const pcConfigSchema = z.object({
  version: z.literal(1),
  layout: z.enum(['museum', 'editorial']).default('museum'),
  name: z.string().trim().min(1).max(160),
  title: z.string().trim().min(1).max(100),
  subtitle: z.string().max(180),
  channel: z.string().max(180),
  footer: z.string().max(240),
  animation: z.enum(['slide', 'fade', 'none']),
  fontScale: z.number().min(0.75).max(1.2),
  fonts: z.object({
    title: z.enum(chartFontIds),
    labels: z.enum(chartFontIds),
    values: z.enum(chartFontIds),
  }),
  colors: z.object({
    background: color,
    header: color,
    headerText: color,
    accent: color,
    text: color,
    muted: color,
  }),
  components: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        label: z.string().trim().min(1).max(50),
        value: z.string().max(160),
        details: z.string().max(180),
        visible: z.boolean(),
        color: color,
      }),
    )
    .min(1)
    .max(12)
    .refine(
      (items) => new Set(items.map((item) => item.id)).size === items.length,
      'Component IDs must be unique.',
    ),
});
export type PcConfig = z.infer<typeof pcConfigSchema>;
export const pcPresetInputSchema = z.object({ document: pcConfigSchema });
export const pcPresetUpdateSchema = pcPresetInputSchema.extend({
  revision: z.number().int().min(1),
});
export interface PcPresetSummary {
  id: string;
  name: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
}
export interface PcPreset extends PcPresetSummary {
  document: PcConfig;
}

export function freshPcConfig(): PcConfig {
  return {
    version: 1,
    layout: 'museum',
    name: 'My test PC',
    title: 'TEST SYSTEM',
    subtitle: 'Hardware configuration',
    channel: 'https://www.youtube.com/@edgy.channel',
    footer: '',
    animation: 'slide',
    fontScale: 1,
    fonts: { title: 'neue-light', labels: 'helvetica-light-oblique', values: 'helvetica-light' },
    colors: {
      background: '#2d3937',
      header: '#b9c089',
      headerText: '#001317',
      accent: '#fecd8c',
      text: '#ffffff',
      muted: '#b9c089',
    },
    components: [
      'Processor',
      'Graphics card',
      'Memory',
      'Motherboard',
      'Power supply',
      'Storage',
      'Cooling',
      'Operating system',
    ].map((label, index) => ({
      id: `component-${index + 1}`,
      label,
      value: '',
      details: '',
      visible: true,
      color: '#fecd8c',
    })),
  };
}

export function hardwareManifestConfig(source: PcConfig): PcConfig {
  const document = structuredClone(source);
  document.name = 'Hardware Manifest';
  document.layout = 'editorial';
  document.fonts = { title: 'neue-black', labels: 'helvetica-light-oblique', values: 'neue-light' };
  document.colors = {
    background: '#001317',
    header: '#fecd8c',
    headerText: '#001317',
    accent: '#b9c089',
    text: '#ffffff',
    muted: '#b9c089',
  };
  document.components = document.components.map((item, index) => ({
    ...item,
    color: index % 2 ? '#fecd8c' : '#b9c089',
  }));
  return document;
}
