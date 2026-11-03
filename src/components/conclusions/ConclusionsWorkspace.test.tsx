// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { freshSample } from '../../data/sample';
import type { ConclusionGroup } from '../../models/conclusions';
import { libraryApi } from '../../state/library-api';
import { ConclusionsWorkspace } from './ConclusionsWorkspace';

vi.mock('../../state/library-api', () => ({
  libraryApi: {
    videoProjects: vi.fn(),
    tests: vi.fn(),
    groups: vi.fn(),
    group: vi.fn(),
    saveGroup: vi.fn(),
  },
}));
vi.mock('../../utils/export-conclusions', () => ({ exportConclusionPNG: vi.fn() }));

const video = { id: 'video', name: 'Video one', createdAt: '' };
const test = {
  id: 'test',
  videoProjectId: 'video',
  name: 'Dead Space High',
  testMode: 'games',
  benchmarkName: 'Dead Space',
  resolution: '1080p',
  graphicsSettings: 'High',
  createdAt: '2026-11-03T12:00:00Z',
  metricOptions: [
    { key: 'avgFps', label: 'Average FPS' },
    { key: 'low1Fps', label: '1% Low FPS' },
  ],
};
const group: ConclusionGroup = {
  id: 'group',
  videoProjectId: 'video',
  name: 'All games',
  rowsPerSlide: 1,
  showComparison: false,
  revision: 2,
  createdAt: '',
  updatedAt: '',
  items: [
    {
      savedTestId: test.id,
      metricKey: 'low1Fps',
      test: { ...test, appVersion: '0.1.0', snapshot: freshSample() },
    },
  ],
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(libraryApi.videoProjects).mockResolvedValue([video]);
  vi.mocked(libraryApi.tests).mockResolvedValue([test]);
  vi.mocked(libraryApi.groups).mockResolvedValue([group]);
  vi.mocked(libraryApi.group).mockResolvedValue(group);
  vi.mocked(libraryApi.saveGroup).mockResolvedValue({ id: group.id });
});
afterEach(cleanup);

it('lets users select an exact version and metric, save it and preview slides', async () => {
  render(<ConclusionsWorkspace />);
  await screen.findByText('Video one');
  fireEvent.change(screen.getByLabelText('Summary video project'), { target: { value: video.id } });
  await screen.findByText('Dead Space High');
  fireEvent.click(screen.getByRole('checkbox', { name: /Dead Space High/ }));
  fireEvent.change(screen.getByLabelText('Metric for selected test 1'), {
    target: { value: 'low1Fps' },
  });
  fireEvent.change(screen.getByLabelText('Conclusion group name'), {
    target: { value: 'All games' },
  });
  fireEvent.click(screen.getByText('Save conclusion group'));
  await waitFor(() =>
    expect(libraryApi.saveGroup).toHaveBeenCalledWith(
      expect.objectContaining({
        videoProjectId: video.id,
        name: 'All games',
        items: [{ savedTestId: test.id, metricKey: 'low1Fps' }],
      }),
      undefined,
    ),
  );
  await screen.findByRole('img', { name: /All games, slide 1/ });
  fireEvent.change(screen.getByLabelText('Tests per slide'), { target: { value: '2' } });
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.queryByText('Export slide PNG')).toBeNull();
  fireEvent.click(screen.getByText('Save group changes'));
  await waitFor(() =>
    expect(libraryApi.saveGroup).toHaveBeenLastCalledWith(
      expect.objectContaining({ rowsPerSlide: 2 }),
      group,
    ),
  );
});

it('opens saved groups without writing and reports backend failures', async () => {
  render(<ConclusionsWorkspace />);
  await screen.findByText('Video one');
  fireEvent.change(screen.getByLabelText('Summary video project'), { target: { value: video.id } });
  await screen.findByText('All games');
  fireEvent.change(screen.getByLabelText('Saved conclusion group'), {
    target: { value: group.id },
  });
  await screen.findByRole('img');
  expect(libraryApi.saveGroup).not.toHaveBeenCalled();
  vi.mocked(libraryApi.saveGroup).mockRejectedValue(new Error('This group was changed elsewhere.'));
  fireEvent.click(screen.getByText('Save group changes'));
  await screen.findByText('This group was changed elsewhere.');
});
