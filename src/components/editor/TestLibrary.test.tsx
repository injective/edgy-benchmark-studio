// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { freshSample } from '../../data/sample';
import { libraryApi } from '../../state/library-api';
import { TestLibrary } from './TestLibrary';

vi.mock('../../state/library-api', () => ({
  libraryApi: {
    status: vi.fn(),
    videoProjects: vi.fn(),
    createVideoProject: vi.fn(),
    tests: vi.fn(),
    test: vi.fn(),
    save: vi.fn(),
    backup: vi.fn(),
  },
}));

const video = { id: 'video-1', name: 'My video', createdAt: '2026-11-03T12:00:00Z' };
const test = {
  id: 'test-1',
  videoProjectId: video.id,
  name: 'Dead Space / High',
  testMode: 'games',
  benchmarkName: 'Dead Space',
  resolution: '1920 × 1080',
  graphicsSettings: 'High',
  createdAt: video.createdAt,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(libraryApi.status).mockResolvedValue({ configured: true, ready: true });
  vi.mocked(libraryApi.videoProjects).mockResolvedValue([video]);
  vi.mocked(libraryApi.tests).mockResolvedValue([test]);
});

afterEach(cleanup);

it('saves a complete editor snapshot and opens a stored version with its fonts and colors', async () => {
  const project = freshSample();
  const restored = freshSample();
  restored.settings.fontFamily = 'georgia';
  restored.benchmark.results[0].color = '#123456';
  vi.mocked(libraryApi.test).mockResolvedValue({
    ...test,
    snapshot: restored,
    appVersion: '0.1.0',
  });
  vi.mocked(libraryApi.save).mockResolvedValue({ id: 'new-test' });
  const onOpen = vi.fn();
  render(<TestLibrary project={project} invalid={false} onOpen={onOpen} />);
  fireEvent.click(screen.getByText('Cloud test library'));
  await screen.findByText('Dead Space / High');
  fireEvent.change(screen.getByLabelText('Saved version name'), {
    target: { value: 'New version' },
  });
  fireEvent.click(screen.getByText('Save new test version'));
  await waitFor(() =>
    expect(libraryApi.save).toHaveBeenCalledWith(video.id, 'New version', project),
  );
  await screen.findByText(
    'New version saved in Neon, including every card and all chart settings.',
  );
  fireEvent.click(screen.getByText('Open version'));
  await waitFor(() => expect(onOpen).toHaveBeenCalledWith(restored));
});

it('keeps the editor available when Neon is not configured and supports reconnecting', async () => {
  vi.mocked(libraryApi.status).mockResolvedValueOnce({ configured: false, ready: false });
  render(<TestLibrary project={freshSample()} invalid={false} onOpen={vi.fn()} />);
  fireEvent.click(screen.getByText('Cloud test library'));
  await screen.findByText(/Add the Neon connection/);
  expect(screen.queryByText('Save new test version')).toBeNull();
  fireEvent.click(screen.getByText('Reconnect to library'));
  await screen.findByText('Dead Space / High');
});

it('shows save errors and prevents saving invalid editor data', async () => {
  const props = { project: freshSample(), onOpen: vi.fn() };
  const view = render(<TestLibrary {...props} invalid={true} />);
  fireEvent.click(screen.getByText('Cloud test library'));
  await screen.findByText('Dead Space / High');
  expect((screen.getByText('Save new test version') as HTMLButtonElement).disabled).toBe(true);
  view.rerender(<TestLibrary {...props} invalid={false} />);
  vi.mocked(libraryApi.save).mockRejectedValue(new Error('Database unavailable'));
  fireEvent.click(screen.getByText('Save new test version'));
  await screen.findByText('Database unavailable');
  expect((screen.getByText('Save new test version') as HTMLButtonElement).disabled).toBe(false);
});
