import { expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { sampleConclusionGroup } from '../data/conclusion-sample';
import { ConclusionChart } from '../components/chart/ConclusionChart';
import {
  conclusionDurationFrames,
  conclusionFrameState,
  conclusionRenderRequestSchema,
  defaultConclusionRenderOptions,
} from './conclusion-render';

function twoSlides() {
  const group = structuredClone(sampleConclusionGroup);
  group.rowsPerSlide = 1;
  const second = structuredClone(group.items[0]);
  second.savedTestId = second.test.id = '00000000-0000-4000-8000-000000000004';
  group.items.push(second);
  return { group, options: { ...defaultConclusionRenderOptions, durationSeconds: 3 }, page: null };
}

it('gives each slide its own animation and initial hold at both frame rates', () => {
  for (const fps of [30, 60] as const) {
    const props = twoSlides();
    props.options.fps = fps;
    expect(conclusionDurationFrames(props)).toBe(8 * fps);
    expect(conclusionFrameState(props, 4 * fps - 1)).toEqual({ page: 0, frame: 4 * fps - 1 });
    expect(conclusionFrameState(props, 4 * fps)).toEqual({ page: 1, frame: 0 });
    expect(conclusionFrameState({ ...props, page: 1 }, 99999)).toEqual({
      page: 1,
      frame: 4 * fps - 1,
    });
    expect(conclusionDurationFrames({ ...props, page: 1 })).toBe(4 * fps);
  }
});

it('rejects nonexistent slides, mismatched versions and duplicate or unknown metrics', () => {
  const props = twoSlides();
  expect(conclusionRenderRequestSchema.safeParse(props).success).toBe(true);
  expect(conclusionRenderRequestSchema.safeParse({ ...props, page: 2 }).success).toBe(false);
  props.group.items[0].metricKey = 'missing';
  expect(conclusionRenderRequestSchema.safeParse(props).success).toBe(false);
  const duplicate = twoSlides();
  duplicate.group.items[1] = structuredClone(duplicate.group.items[0]);
  expect(conclusionRenderRequestSchema.safeParse(duplicate).success).toBe(false);
  const mismatch = twoSlides();
  mismatch.group.items[0].test.videoProjectId = '00000000-0000-4000-8000-000000000099';
  expect(conclusionRenderRequestSchema.safeParse(mismatch).success).toBe(false);
});

it('accepts all-metric selections and keeps the grouped program on one video slide', () => {
  const props = twoSlides();
  props.group.items = props.group.items.slice(0, 1);
  props.group.items[0].metricKey = '__all__';
  expect(conclusionRenderRequestSchema.safeParse(props).success).toBe(true);
  // Both game metrics remain in the same program block and slide.
  expect(conclusionDurationFrames(props)).toBe(4 * props.options.fps);
});

it('keeps bars still during the pause and matches the final PNG after animation', () => {
  const props = twoSlides();
  const markup = (frame?: number) =>
    renderToStaticMarkup(
      <ConclusionChart group={props.group} page={0} options={props.options} frame={frame} />,
    );
  expect(markup(0)).toBe(markup(29));
  expect(markup(60)).not.toBe(markup(0));
  expect(markup(119)).toBe(markup());
  expect(markup(0)).toContain('width="0"');
});
