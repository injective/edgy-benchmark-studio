// @vitest-environment jsdom
import { beforeAll, afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { App } from './App';

vi.mock('../state/library-api', () => ({
  libraryApi: { status: async () => ({ configured: false, ready: false }) },
}));
vi.mock('../state/pc-libraries-api', () => ({ pcLibrariesApi: { list: async () => [] } }));

// JSDOM has no native modal dialog behavior; browsers provide focus trapping and Escape.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});

function openAppearance() {
  fireEvent.click(screen.getByRole('button', { name: '⚙ Chart settings' }));
  fireEvent.click(screen.getByRole('button', { name: /Appearance Fonts, colors/ }));
}

vi.mock('@remotion/player', async () => {
  const { forwardRef, useImperativeHandle } = await import('react');
  return {
    Player: forwardRef(function MockPlayer(_, ref) {
      useImperativeHandle(ref, () => ({
        pause() {},
        seekTo() {},
        play() {},
        addEventListener() {},
        removeEventListener() {},
      }));
      return <div data-testid="animation-player" />;
    }),
  };
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState({}, '', '/');
});

it('opens the PC configuration route directly and preserves its draft when navigating', async () => {
  window.history.replaceState({}, '', '/pc-config');
  render(<App />);
  expect(screen.getByRole('heading', { name: /PC configuration/, level: 1 })).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Component 1 model'), {
    target: { value: 'Route test processor' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Benchmark editor' }));
  expect(window.location.pathname).toBe('/');
  fireEvent.click(screen.getByRole('button', { name: 'PC configuration' }));
  expect(window.location.pathname).toBe('/pc-config');
  expect((screen.getByLabelText('Component 1 model') as HTMLInputElement).value).toBe(
    'Route test processor',
  );
  window.history.replaceState({}, '', '/');
  fireEvent.popState(window);
  expect(
    screen.getByRole('button', { name: 'Benchmark editor' }).getAttribute('aria-pressed'),
  ).toBe('true');
});

describe('live chart preview', () => {
  it('switches between games and synthetic tests while preserving data and editable metrics', () => {
    render(<App />);
    const original = (screen.getAllByLabelText('Average FPS')[0] as HTMLInputElement).value;
    fireEvent.change(screen.getByLabelText('Benchmark mode'), { target: { value: 'synthetic' } });
    expect(screen.queryByLabelText('Average FPS')).toBeNull();
    expect(screen.getAllByLabelText('Test 1')).toHaveLength(4);
    fireEvent.change(screen.getByLabelText('Legend 1'), { target: { value: 'Graphics score' } });
    fireEvent.change(screen.getAllByLabelText('Graphics score')[0], { target: { value: '1234' } });
    expect(screen.getByRole('img').textContent).toContain('1234.0');
    fireEvent.click(screen.getByText('+ Add metric'));
    expect(screen.getByLabelText('Legend 4')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Remove metric 4'));
    expect(screen.queryByLabelText('Legend 4')).toBeNull();
    fireEvent.change(screen.getByLabelText('Benchmark mode'), { target: { value: 'games' } });
    expect((screen.getAllByLabelText('Average FPS')[0] as HTMLInputElement).value).toBe(original);
    fireEvent.change(screen.getByLabelText('Benchmark mode'), { target: { value: 'synthetic' } });
    expect((screen.getAllByLabelText('Graphics score')[0] as HTMLInputElement).value).toBe('1234');
  });
  it('allows selecting GPU encoding and prevents transparent MP4 exports', () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('Transparent background'));
    fireEvent.change(screen.getByLabelText('Video format'), { target: { value: 'mp4' } });
    const transparency = screen.getByLabelText('Transparent background') as HTMLInputElement;
    expect(transparency.checked).toBe(false);
    expect(transparency.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Render device'), { target: { value: 'gpu' } });
    expect((screen.getByLabelText('Render device') as HTMLSelectElement).value).toBe('gpu');
    expect(screen.getByText('H.264')).toBeTruthy();
  });
  it('applies live custom and preset colors, including rows without measurements', () => {
    render(<App />);
    fireEvent.input(screen.getByLabelText('Color for GPU 2'), { target: { value: '#e60f77' } });
    const chart = () => screen.getByRole('img');
    expect(chart().querySelector('rect.metric-bar[fill="#e60f77"]')).toBeTruthy();
    fireEvent.change(screen.getAllByLabelText('Result status')[1], {
      target: { value: 'notTested' },
    });
    const status = [...chart().querySelectorAll('text')].find(
      (text) => text.textContent === 'Not tested',
    )!;
    expect(status.getAttribute('fill')).toBe('#e60f77');
    fireEvent.click(screen.getByLabelText('Use #89aef6 for GPU 2'));
    expect(status.getAttribute('fill')).toBe('#89aef6');
    fireEvent.change(screen.getAllByLabelText('Result status')[1], { target: { value: 'ok' } });
    expect(chart().querySelector('rect.metric-bar[fill="#89aef6"]')).toBeTruthy();
  });
  it('updates fonts, text size, weight and benchmark data immediately without playback', () => {
    render(<App />);
    openAppearance();
    const chart = () => screen.getByRole('img') as unknown as SVGSVGElement;
    fireEvent.change(screen.getByLabelText('Chart font'), { target: { value: 'georgia' } });
    expect(chart().style.fontFamily).toContain('Georgia');
    fireEvent.change(screen.getByLabelText('Text weight'), { target: { value: '700' } });
    expect(chart().style.fontWeight).toBe('700');
    fireEvent.change(screen.getByLabelText('Text size · 100%'), { target: { value: '1.2' } });
    fireEvent.change(screen.getByLabelText('Game / benchmark'), {
      target: { value: 'Updated game' },
    });
    const title = [...chart().querySelectorAll('text')].find(
      (text) => text.textContent === 'Updated game',
    )!;
    expect(Number(title.getAttribute('font-size'))).toBeCloseTo(76 * 1.2);
    fireEvent.change(screen.getAllByLabelText('Average FPS')[0], { target: { value: '155.5' } });
    expect(chart().textContent).toContain('155.5');
    fireEvent.change(screen.getByLabelText('Background color'), { target: { value: '#123456' } });
    expect(chart().querySelector('rect[width="1920"]')?.getAttribute('fill')).toBe('#123456');
  });

  it('returns from animation to the updated chart on an edit', () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('Restart animation preview'));
    expect(screen.queryByRole('img')).toBeNull();
    openAppearance();
    fireEvent.change(screen.getByLabelText('Chart font'), { target: { value: 'courier' } });
    expect((screen.getByRole('img') as unknown as SVGSVGElement).style.fontFamily).toContain(
      'Courier New',
    );
    expect(screen.getByLabelText('Restart animation preview')).toBeTruthy();
  });
});

it('keeps export visible and edits chart settings in a categorized live modal', () => {
  render(<App />);
  const exports = screen.getByRole('complementary', { name: 'Graphics export' });
  expect(within(exports).getByRole('heading', { name: 'Export graphics' })).toBeTruthy();
  expect(screen.queryByLabelText('Chart font')).toBeNull();
  const opener = within(exports).getByRole('button', { name: '⚙ Chart settings' });
  opener.focus();
  fireEvent.click(opener);
  const dialog = screen.getByRole('dialog', { name: 'Chart settings' });
  expect(within(dialog).getByLabelText('Layout')).toBeTruthy();
  fireEvent.click(within(dialog).getByRole('button', { name: /Appearance Fonts, colors/ }));
  expect(within(dialog).queryByLabelText('Layout')).toBeNull();
  fireEvent.change(within(dialog).getByLabelText('Chart font'), { target: { value: 'georgia' } });
  expect((screen.getByRole('img') as unknown as SVGSVGElement).style.fontFamily).toContain(
    'Georgia',
  );
  fireEvent.click(within(dialog).getByRole('button', { name: /Motion Animation/ }));
  fireEvent.change(within(dialog).getByLabelText('Start pause (seconds)'), {
    target: { value: '2' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(opener);
  fireEvent.click(opener);
  fireEvent.click(screen.getByRole('button', { name: /Motion Animation/ }));
  expect((screen.getByLabelText('Start pause (seconds)') as HTMLInputElement).value).toBe('2');
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { bubbles: false, cancelable: true }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.body.style.overflow).toBe('');
  fireEvent.click(opener);
  fireEvent.click(screen.getByRole('dialog'));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('opens AI Studio by URL, explains how to start it and returns with Back', async () => {
  vi.stubGlobal('fetch', async () => new Response('', { status: 502 }));
  window.history.replaceState({}, '', '/ai-studio');
  render(<App />);
  expect(screen.getByRole('heading', { name: /AI 3D Studio/, level: 1 })).toBeTruthy();
  expect(await screen.findByText('The AI Studio API is unavailable.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Benchmark editor' }));
  expect(window.location.pathname).toBe('/');
  window.history.replaceState({}, '', '/ai-studio');
  fireEvent.popState(window);
  expect(screen.getByRole('heading', { name: /AI 3D Studio/, level: 1 })).toBeTruthy();
  vi.unstubAllGlobals();
});
