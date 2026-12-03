import { useCurrentFrame } from 'remotion';
import { ConclusionChart } from '../src/components/chart/ConclusionChart';
import {
  conclusionFrameState,
  type ConclusionCompositionProps,
} from '../src/models/conclusion-render';

export function ConclusionComposition(props: ConclusionCompositionProps) {
  const state = conclusionFrameState(props, useCurrentFrame());
  return (
    <ConclusionChart
      group={props.group}
      page={state.page}
      frame={state.frame}
      options={props.options}
    />
  );
}
