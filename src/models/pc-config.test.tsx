import { expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { freshPcConfig, pcConfigSchema, hardwareManifestConfig } from './pc-config';
import { pcDurationFrames, pcRenderRequestSchema } from './pc-render';
import { defaultConclusionRenderOptions } from './conclusion-render';
import { PcConfigSlide } from '../components/pc/PcConfigSlide';

it('uses the same colors, fonts and finished layout for static and animated PC slides', () => {
  const document = freshPcConfig();
  document.components[0].value = 'Processor <&> model';
  document.components[1].visible = false;
  document.components[1].value = 'Hidden graphics card';
  document.colors.background = '#123456';
  document.fonts.values = 'courier';
  const options = { ...defaultConclusionRenderOptions, durationSeconds: 3 };
  const markup = (frame?: number) =>
    renderToStaticMarkup(<PcConfigSlide document={document} options={options} frame={frame} />);
  expect(markup()).toContain('#123456');
  expect(markup()).toContain('Courier New');
  expect(markup()).toContain('Processor &lt;&amp;&gt; model');
  expect(markup()).not.toContain('Hidden graphics card');
  expect(markup(0)).toBe(markup(29));
  expect(markup(119)).toBe(markup());
});

it('validates component limits, uniqueness, colors and render timing', () => {
  const document = freshPcConfig();
  const props = {
    document,
    options: {
      ...defaultConclusionRenderOptions,
      fps: 60 as const,
      durationSeconds: 3,
      startPauseSeconds: 2,
    },
  };
  expect(pcDurationFrames(props)).toBe(300);
  expect(pcRenderRequestSchema.safeParse(props).success).toBe(true);
  expect(
    pcRenderRequestSchema.safeParse({ ...props, options: { ...props.options, fps: 24 } }).success,
  ).toBe(false);
  document.components[1].id = document.components[0].id;
  expect(pcConfigSchema.safeParse(document).success).toBe(false);
  expect(pcConfigSchema.safeParse({ ...freshPcConfig(), components: [] }).success).toBe(false);
});

it('keeps old presets compatible and creates an independent editorial design with the same hardware', () => {
  const source = freshPcConfig();
  source.components[0].value = 'User processor';
  const old = { ...source } as Partial<typeof source>;
  delete old.layout;
  expect(pcConfigSchema.parse(old).layout).toBe('museum');
  const next = hardwareManifestConfig(source);
  expect(next.layout).toBe('editorial');
  expect(source.layout).toBe('museum');
  expect(next.components[0].value).toBe('User processor');
  next.components[0].value = 'Changed copy';
  expect(source.components[0].value).toBe('User processor');
  const options = { ...defaultConclusionRenderOptions, durationSeconds: 3 };
  const markup = (frame?: number) =>
    renderToStaticMarkup(<PcConfigSlide document={next} frame={frame} options={options} />);
  expect(markup()).toContain('SYSTEM MANIFEST');
  expect(markup()).not.toContain('x="28" y="28"');
  expect(markup(0)).toBe(markup(29));
  expect(markup(119)).toBe(markup());
});
