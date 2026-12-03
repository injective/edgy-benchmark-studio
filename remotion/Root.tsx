import { Composition } from 'remotion';
import { BenchmarkComposition } from './BenchmarkComposition';
import { sampleProject } from '../src/data/sample';
import { parseProject } from '../src/models/project';
import { compositionFrames, outputDimensions } from '../src/utils/chart';
import { ConclusionComposition } from './ConclusionComposition';
import { sampleConclusionGroup } from '../src/data/conclusion-sample';
import { PcConfigComposition } from './PcConfigComposition';
import { freshPcConfig } from '../src/models/pc-config';
import { pcDurationFrames, pcRenderRequestSchema } from '../src/models/pc-render';
import {
  conclusionDimensions,
  conclusionDurationFrames,
  conclusionRenderRequestSchema,
  defaultConclusionRenderOptions,
} from '../src/models/conclusion-render';

export function RemotionRoot() {
  return (
    <>
      <Composition
        id="PcConfiguration"
        component={PcConfigComposition}
        width={1920}
        height={1080}
        fps={30}
        durationInFrames={240}
        defaultProps={{ document: freshPcConfig(), options: defaultConclusionRenderOptions }}
        calculateMetadata={({ props }) => {
          const input = pcRenderRequestSchema.parse(props);
          return {
            ...conclusionDimensions(input.options),
            fps: input.options.fps,
            durationInFrames: pcDurationFrames(input),
            props: input,
          };
        }}
      />
      <Composition
        id="Benchmark"
        component={BenchmarkComposition}
        width={1920}
        height={1080}
        fps={30}
        durationInFrames={compositionFrames(sampleProject.settings)}
        defaultProps={{ project: sampleProject }}
        calculateMetadata={({ props }) => {
          const project = parseProject(props.project);
          return {
            ...outputDimensions(project.settings),
            fps: project.settings.fps,
            durationInFrames: compositionFrames(project.settings),
            props: { project },
          };
        }}
      />
      <Composition
        id="Conclusions"
        component={ConclusionComposition}
        width={1920}
        height={1080}
        fps={30}
        durationInFrames={240}
        defaultProps={{
          group: sampleConclusionGroup,
          options: defaultConclusionRenderOptions,
          page: null,
        }}
        calculateMetadata={({ props }) => {
          const input = conclusionRenderRequestSchema.parse(props);
          return {
            ...conclusionDimensions(input.options),
            fps: input.options.fps,
            durationInFrames: conclusionDurationFrames(input),
            props: input,
          };
        }}
      />
    </>
  );
}
