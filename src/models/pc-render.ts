import { z } from 'zod';
import { pcConfigSchema } from './pc-config';
import { conclusionRenderOptionsSchema } from './conclusion-render';

// Use the same encoding, resolution and timing controls as summary slides.
export const pcRenderRequestSchema = z.object({
  document: pcConfigSchema,
  options: conclusionRenderOptionsSchema,
});
export type PcCompositionProps = z.infer<typeof pcRenderRequestSchema> & Record<string, unknown>;
export function pcDurationFrames(props: PcCompositionProps) {
  return Math.round(
    (props.options.durationSeconds + props.options.startPauseSeconds) * props.options.fps,
  );
}
