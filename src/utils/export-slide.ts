import { createElement, type ComponentType } from 'react';
import { downloadBlob } from './export';

export async function exportSlidePNG<Props extends object>(
  component: ComponentType<Props>,
  props: Props,
  width: number,
  height: number,
  name: string,
) {
  const { renderToStaticMarkup } = await import('react-dom/server');
  const svg = renderToStaticMarkup(createElement(component, props)).replace(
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
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (value) => (value ? resolve(value) : reject(new Error('PNG encoding failed.'))),
        'image/png',
      ),
    );
    downloadBlob(
      blob,
      `${name.replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 100) || 'pc-configuration'}.png`,
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
