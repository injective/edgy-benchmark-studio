import { useCurrentFrame } from 'remotion';
import { PcConfigSlide } from '../src/components/pc/PcConfigSlide';
import type { PcCompositionProps } from '../src/models/pc-render';
export function PcConfigComposition(props: PcCompositionProps) {
  return (
    <PcConfigSlide document={props.document} options={props.options} frame={useCurrentFrame()} />
  );
}
