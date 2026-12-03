import type { ConclusionGroup } from '../models/conclusions';
import { sampleProject } from './sample';

const videoProjectId = '00000000-0000-4000-8000-000000000001';
const testId = '00000000-0000-4000-8000-000000000002';
export const sampleConclusionGroup: ConclusionGroup = {
  id: '00000000-0000-4000-8000-000000000003',
  videoProjectId,
  name: 'Performance summary',
  rowsPerSlide: 6,
  showComparison: true,
  revision: 1,
  createdAt: '',
  updatedAt: '',
  items: [
    {
      savedTestId: testId,
      metricKey: 'avgFps',
      test: {
        id: testId,
        videoProjectId,
        name: 'Illustrative sample',
        testMode: 'games',
        benchmarkName: sampleProject.benchmark.game,
        resolution: sampleProject.benchmark.resolution,
        graphicsSettings: sampleProject.benchmark.settings,
        createdAt: '',
        appVersion: '0.1.0',
        snapshot: sampleProject,
      },
    },
  ],
};
