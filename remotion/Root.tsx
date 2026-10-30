import {Composition} from 'remotion';
import {BenchmarkComposition} from './BenchmarkComposition';
import {sampleProject} from '../src/data/sample';
import {parseProject} from '../src/models/project';
import {outputDimensions} from '../src/utils/chart';

export function RemotionRoot() {
  return <Composition id="Benchmark" component={BenchmarkComposition} width={1920} height={1080} fps={30} durationInFrames={210} defaultProps={{project: sampleProject}} calculateMetadata={({props}) => {
    const project = parseProject(props.project);
    return {...outputDimensions(project.settings), fps: project.settings.fps, durationInFrames: Math.round(project.settings.durationSeconds * project.settings.fps), props: {project}};
  }}/>;
}
