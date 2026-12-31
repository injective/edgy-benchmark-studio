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
      /** Fan centres as fractions of the length from the bracket end; evenly spaced if absent. */
      positions: z.array(z.number().min(0).max(1)).max(3).optional(),
    }),
    /** Name embossed on the shroud. Only drawn as text geometry. */
    brand: z
      .strictObject({
        text: z.string().regex(/^[A-Za-z0-9 -]{1,12}$/, 'Use up to 12 letters or digits.'),
        position: z.number().min(0.05).max(0.95),
      })
      .optional(),
    accentStrips: z.boolean().optional(),
    cornerRadiusMm: z.number().min(0).max(30).optional(),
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
  })
  .refine(
    ({ fans, lengthMm }) => {
      if (!fans.positions) return true;
      const centers = fans.positions.map((position) => position * lengthMm);
      const radius = fans.diameterMm / 2 + 3;
      return (
        centers.length === fans.count &&
        centers.every((x) => x >= radius && x <= lengthMm - radius) &&
        centers.every((x, index) => !index || x - centers[index - 1] >= fans.diameterMm + 6)
      );
    },
    { message: 'Fan positions must match the count, ascend and not overlap.' },
  );
export type GpuSpec = z.infer<typeof gpuSpecSchema>;

/** Dual-fan XFX proportions estimated by eye from one front photo. Millimetres are not measured. */
export const xfxDualFanGpu: GpuSpec = {
  lengthMm: 315,
  heightMm: 125,
  thicknessMm: 55,
  fans: { count: 2, diameterMm: 108, blades: 11, positions: [0.26, 0.68] },
  brand: { text: 'XFX', position: 0.905 },
  accentStrips: false,
  cornerRadiusMm: 9,
  colors: {
    shroud: '#2a2b2e',
    accent: '#c8c8c8',
    pcb: '#0f4a2c',
    backplate: '#26272b',
    metal: '#b8bcc2',
  },
  backplate: true,
  animation: { type: 'turntable', seconds: 10 },
};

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

/** What a vision model may report. It never measures millimetres from a photo. */
export const observationSchema = z.object({
  fanCount: z.number().int().min(1).max(3).nullable(),
  fanBlades: z.number().int().min(5).max(15).nullable(),
  shroudColor: color.nullable(),
  accentColor: color.nullable(),
  pcbColor: color.nullable(),
  backplateColor: color.nullable(),
  hasBackplate: z.boolean().nullable(),
  notes: z.string().max(600),
});
export type Observation = z.infer<typeof observationSchema>;
export type Proposal = { spec: GpuSpec; fromPhotos: string[]; assumed: string[]; notes: string };

/** Applies what was seen on top of the current spec and lists what is still assumed. */
export function propose(base: GpuSpec, seen: Observation): Proposal {
  const spec = structuredClone(base);
  const fromPhotos: string[] = [];
  const assumed = ['lengthMm', 'heightMm', 'thicknessMm', 'fans.diameterMm'];
  function take<T>(label: string, value: T | null, apply: (value: T) => void) {
    if (value === null) assumed.push(label);
    else {
      apply(value);
      fromPhotos.push(label);
    }
  }
  take('fans.count', seen.fanCount, (v) => {
    if (v !== spec.fans.count) delete spec.fans.positions;
    spec.fans.count = v;
  });
  take('fans.blades', seen.fanBlades, (v) => (spec.fans.blades = v));
  take('colors.shroud', seen.shroudColor, (v) => (spec.colors.shroud = v));
  take('colors.accent', seen.accentColor, (v) => (spec.colors.accent = v));
  take('colors.pcb', seen.pcbColor, (v) => (spec.colors.pcb = v));
  take('colors.backplate', seen.backplateColor, (v) => (spec.colors.backplate = v));
  take('backplate', seen.hasBackplate, (v) => (spec.backplate = v));
  // A different fan count can need a smaller assumed diameter to fit.
  const largest = Math.min(
    (spec.lengthMm - 16) / spec.fans.count - 6,
    spec.heightMm - 8,
    spec.fans.diameterMm,
  );
  spec.fans.diameterMm = Math.floor(largest);
  return { spec: gpuSpecSchema.parse(spec), fromPhotos, assumed, notes: seen.notes };
}
