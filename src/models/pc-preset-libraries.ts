import { z } from 'zod';
import { pcConfigSchema, type PcConfig, type PcPresetSummary } from './pc-config.js';

// Rendering still uses one complete document. Cloud libraries store only their own fields.
export const pcHardwareSchema = pcConfigSchema.pick({ version: true, name: true }).extend({
  components: z
    .array(pcConfigSchema.shape.components.element.omit({ color: true }))
    .min(1)
    .max(12)
    .refine(
      (items) => new Set(items.map((item) => item.id)).size === items.length,
      'Component IDs must be unique.',
    ),
});
export const pcVisualSchema = pcConfigSchema.omit({ components: true }).extend({
  componentColors: z
    .array(z.string().regex(/^#[0-9a-f]{6}$/i))
    .min(1)
    .max(12),
});
export type PcHardware = z.infer<typeof pcHardwareSchema>;
export type PcVisual = z.infer<typeof pcVisualSchema>;
export type PcLibraryKind = 'hardware' | 'visual';
export interface PcLibraryPreset extends PcPresetSummary {
  kind: PcLibraryKind;
  document: PcHardware | PcVisual;
}

export function hardwarePreset(document: PcConfig): PcHardware {
  return {
    version: 1,
    name: document.name,
    components: document.components.map(({ color: _color, ...component }) => component),
  };
}
export function visualPreset(document: PcConfig, name: string): PcVisual {
  const { components, ...appearance } = document;
  return { ...appearance, name, componentColors: components.map((item) => item.color) };
}
export function applyHardware(document: PcConfig, hardware: PcHardware): PcConfig {
  return {
    ...document,
    name: hardware.name,
    components: hardware.components.map((item, index) => ({
      ...item,
      color:
        document.components[index % document.components.length]?.color ?? document.colors.accent,
    })),
  };
}
export function applyVisual(document: PcConfig, visual: PcVisual): PcConfig {
  const { componentColors, name: _name, ...appearance } = visual;
  return {
    ...document,
    ...appearance,
    components: document.components.map((item, index) => ({
      ...item,
      color: componentColors[index % componentColors.length],
    })),
  };
}
