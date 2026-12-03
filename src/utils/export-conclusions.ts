import { createElement } from 'react';
import type { ConclusionGroup } from '../models/conclusions';
import { ConclusionChart } from '../components/chart/ConclusionChart';
import { downloadBlob } from './export';
import {
  conclusionDimensions,
  defaultConclusionRenderOptions,
  type ConclusionRenderOptions,
} from '../models/conclusion-render';

export async function exportConclusionPNG(
  group: ConclusionGroup,
  page: number,
  options: ConclusionRenderOptions = defaultConclusionRenderOptions,
): Promise<void> {
  const { width, height } = conclusionDimensions(options);
  const { renderToStaticMarkup } = await import('react-dom/server');
  const svg = renderToStaticMarkup(createElement(ConclusionChart, { group, page })).replace(
    'width="100%" height="100%"',
    `width="${width}" height="${height}"`,
  );
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable.');
    context.drawImage(image, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (value) => (value ? resolve(value) : reject(new Error('PNG encoding failed.'))),
        'image/png',
      );
    });
    const filename = group.name.replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 100) || 'conclusions';
    downloadBlob(blob, `${filename}-slide-${page + 1}.png`);
  } finally {
    URL.revokeObjectURL(url);
  }
}
