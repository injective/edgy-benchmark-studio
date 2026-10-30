import {useCurrentFrame} from 'remotion';
import type {Project} from '../src/models/project';
import {BenchmarkChart} from '../src/components/chart/BenchmarkChart';

export function BenchmarkComposition({project}: {project: Project}) {
  const frame = useCurrentFrame();
  return <BenchmarkChart project={project} frame={frame}/>;
}
