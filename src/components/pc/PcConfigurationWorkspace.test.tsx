// @vitest-environment jsdom
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { PcConfigurationWorkspace } from './PcConfigurationWorkspace';
import { pcLibrariesApi } from '../../state/pc-libraries-api';
import { freshPcConfig, hardwareManifestConfig } from '../../models/pc-config';
import { hardwarePreset, visualPreset } from '../../models/pc-preset-libraries';

vi.mock('../../state/pc-libraries-api', () => ({
  pcLibrariesApi: { list: vi.fn(), get: vi.fn(), save: vi.fn() },
}));
vi.mock('@remotion/player', () => ({ Player: () => null }));
const hardware = {
  id: 'hardware-id',
  name: 'Studio PC',
  kind: 'hardware' as const,
  revision: 2,
  createdAt: '',
  updatedAt: '',
  document: hardwarePreset({ ...freshPcConfig(), name: 'Studio PC' }),
};
hardware.document.components[0].value = 'Saved processor';
const visual = {
  ...hardware,
  id: 'visual-id',
  kind: 'visual' as const,
  name: 'Hardware Manifest',
  document: visualPreset(hardwareManifestConfig(freshPcConfig()), 'Hardware Manifest'),
};
beforeEach(() => {
  localStorage.clear();
  vi.resetAllMocks();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  vi.mocked(pcLibrariesApi.list).mockImplementation(async (kind) => [
    kind === 'hardware' ? hardware : visual,
  ]);
  vi.mocked(pcLibrariesApi.get).mockImplementation(async (kind) =>
    kind === 'hardware' ? hardware : visual,
  );
  vi.mocked(pcLibrariesApi.save).mockImplementation(async (kind, document) => ({
    ...(kind === 'hardware' ? hardware : visual),
    document,
  }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('opens a design without losing hardware and a configuration without losing the design', async () => {
  render(<PcConfigurationWorkspace />);
  fireEvent.change(screen.getByLabelText('Component 1 model'), {
    target: { value: 'My processor' },
  });
  await screen.findByRole('option', { name: 'Hardware Manifest' });
  fireEvent.change(screen.getByLabelText('Saved visual preset'), { target: { value: visual.id } });
  await screen.findByText('Visual opened. Current hardware kept.');
  expect((screen.getByLabelText('Component 1 model') as HTMLInputElement).value).toBe(
    'My processor',
  );
  expect((screen.getByLabelText('PC slide layout') as HTMLSelectElement).value).toBe('editorial');
  fireEvent.change(screen.getByLabelText('Saved pc configuration preset'), {
    target: { value: hardware.id },
  });
  await screen.findByText('PC configuration opened. Current design kept.');
  expect((screen.getByLabelText('Component 1 model') as HTMLInputElement).value).toBe(
    'Saved processor',
  );
  expect((screen.getByLabelText('PC slide layout') as HTMLSelectElement).value).toBe('editorial');
  expect((screen.getByLabelText('PC background color') as HTMLInputElement).value).toBe('#001317');
});

it('sends independent payloads and allows empty visual templates', async () => {
  render(<PcConfigurationWorkspace />);
  fireEvent.change(screen.getByLabelText('PC slide layout'), { target: { value: 'editorial' } });
  fireEvent.click(screen.getByRole('button', { name: /^Save visual preset$/ }));
  await screen.findByText('Visual preset saved in the cloud.');
  const designPayload = vi.mocked(pcLibrariesApi.save).mock.calls[0][1];
  expect(designPayload).not.toHaveProperty('components');
  expect(designPayload).toHaveProperty('layout', 'editorial');
  fireEvent.change(screen.getByLabelText('Component 1 model'), {
    target: { value: 'My processor' },
  });
  fireEvent.click(screen.getByRole('button', { name: /^Save pc configuration preset$/ }));
  await screen.findByText('PC configuration preset saved in the cloud.');
  const configPayload = vi.mocked(pcLibrariesApi.save).mock.calls[1][1];
  expect(configPayload).not.toHaveProperty('fonts');
  expect(configPayload).not.toHaveProperty('colors');
  expect(configPayload).toHaveProperty('components.0.value', 'My processor');
  expect(configPayload).not.toHaveProperty('components.0.color');
});

it('preserves edits on revision conflicts and supports saving a copy', async () => {
  render(<PcConfigurationWorkspace />);
  await screen.findByRole('option', { name: 'Studio PC' });
  fireEvent.change(screen.getByLabelText('Saved pc configuration preset'), {
    target: { value: hardware.id },
  });
  await screen.findByText('PC configuration opened. Current design kept.');
  fireEvent.change(screen.getByLabelText('Component 1 model'), {
    target: { value: 'Updated processor' },
  });
  vi.mocked(pcLibrariesApi.save).mockRejectedValueOnce(new Error('Changed elsewhere'));
  fireEvent.click(screen.getByRole('button', { name: 'Save pc configuration changes' }));
  await screen.findByText('Changed elsewhere');
  expect((screen.getByLabelText('Component 1 model') as HTMLInputElement).value).toBe(
    'Updated processor',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save as new pc configuration preset' }));
  await waitFor(() =>
    expect(pcLibrariesApi.save).toHaveBeenLastCalledWith(
      'hardware',
      expect.objectContaining({
        components: expect.arrayContaining([
          expect.objectContaining({ value: 'Updated processor' }),
        ]),
      }),
      undefined,
    ),
  );
});

it('adds, reorders and hides components, and restores the local draft', async () => {
  const view = render(<PcConfigurationWorkspace />);
  fireEvent.change(screen.getByLabelText('Component 1 model'), {
    target: { value: 'Remember this processor' },
  });
  fireEvent.click(screen.getByRole('button', { name: '+ Add PC component' }));
  expect(screen.getByLabelText('Component 9 model')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Move PC component 1 down' }));
  expect((screen.getByLabelText('Component 2 model') as HTMLInputElement).value).toBe(
    'Remember this processor',
  );
  await waitFor(() =>
    expect(localStorage.getItem('benchmark-pc-configuration')).toContain('Remember this processor'),
  );
  view.unmount();
  render(<PcConfigurationWorkspace />);
  expect(screen.getByRole('img').textContent).toContain('Remember this processor');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Show component 2' }));
  expect(screen.getByRole('img').textContent).not.toContain('Remember this processor');
});
