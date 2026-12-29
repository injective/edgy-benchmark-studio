// Declarative description of a graphics card. Only this data reaches the trusted Blender script.
import { z } from 'zod';

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a six-digit hex color.');

export const gpuSpecSchema = z
  .strictObject({
    lengthMm: z.number().min(150).max(400),
    heightMm: z.number().min(90).max(180),
    thicknessMm: z.number().min(30).max(80),
    fans: z.strictObject({
      count: z.number().int().min(1).max(3),
      diameterMm: z.number().min(60).max(120),
      blades: z.number().int().min(5).max(15),
    }),
    colors: z.strictObject({
      shroud: color,
      accent: color,
      pcb: color,
      backplate: color,
      metal: color,
    }),
    backplate: z.boolean(),
    animation: z.strictObject({
      type: z.enum(['turntable', 'exploded']),
      seconds: z.number().int().min(5).max(10),
    }),
  })
  .refine((spec) => spec.fans.count * (spec.fans.diameterMm + 6) <= spec.lengthMm - 16, {
    message: 'The fans do not fit the card length.',
  })
  .refine((spec) => spec.fans.diameterMm <= spec.heightMm - 8, {
    message: 'The fans do not fit the card height.',
  });
export type GpuSpec = z.infer<typeof gpuSpecSchema>;

/** A generic triple-fan card. Illustrative, not the dimensions of any real product. */
export const illustrativeGpu: GpuSpec = {
  lengthMm: 320,
  heightMm: 130,
  thicknessMm: 55,
  fans: { count: 3, diameterMm: 90, blades: 9 },
  colors: {
    shroud: '#1b1d22',
    accent: '#d9481c',
    pcb: '#0f4a2c',
    backplate: '#2a2d33',
    metal: '#b8bcc2',
  },
  backplate: true,
  animation: { type: 'turntable', seconds: 10 },
};
