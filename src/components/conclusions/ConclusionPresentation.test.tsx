// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { sampleConclusionGroup } from '../../data/conclusion-sample';
import { exportConclusionPNG } from '../../utils/export-conclusions';
import { ConclusionPresentation } from './ConclusionPresentation';

vi.mock('../../utils/export-conclusions', () => ({ exportConclusionPNG: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('exports the current PNG at the chosen resolution and renders the selected video scope', async () => {
  const fetchMock = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'render-job' }), { status: 202 }))
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({ id: 'render-job', state: 'done', progress: 1, filename: 'summary.mov' }),
      ),
    );
  render(<ConclusionPresentation group={sampleConclusionGroup} page={0} />);
  fireEvent.change(screen.getByLabelText('Resolution'), { target: { value: '2160' } });
  fireEvent.click(screen.getByRole('button', { name: 'Export slide PNG' }));
  await waitFor(() =>
    expect(exportConclusionPNG).toHaveBeenCalledWith(
      sampleConclusionGroup,
      0,
      expect.objectContaining({ outputSize: '2160' }),
    ),
  );
  fireEvent.change(screen.getByLabelText('Video slides'), { target: { value: 'current' } });
  fireEvent.change(screen.getByLabelText('Video format'), { target: { value: 'mov' } });
  fireEvent.click(screen.getByRole('button', { name: 'Render video' }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  const request = JSON.parse(fetchMock.mock.calls[0][1]!.body as string);
  expect(request.page).toBe(0);
  expect(request.options).toMatchObject({ videoFormat: 'mov', outputSize: '2160' });
  expect(
    await screen.findByRole('link', { name: 'Download video' }, { timeout: 3000 }),
  ).toHaveProperty('href', 'http://localhost:3000/api/renders/render-job/file');
});

it('reports renderer conflicts and permits retrying', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ error: 'A render is already running.' }), { status: 409 }),
  );
  render(<ConclusionPresentation group={sampleConclusionGroup} page={0} />);
  fireEvent.click(screen.getByRole('button', { name: 'Render video' }));
  expect(await screen.findByRole('status')).toHaveProperty(
    'textContent',
    expect.stringContaining('A render is already running.'),
  );
  expect(screen.getByRole('button', { name: 'Render video' }).hasAttribute('disabled')).toBe(false);
});
