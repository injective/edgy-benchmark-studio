import type { CSSProperties } from 'react';
import type { PcConfig } from '../../models/pc-config';
import { chartFonts } from '../../utils/typography';
import { estimatedNameWidth } from '../../utils/chartLabels';

export function textFit(text: string, size: number, width: number) {
  return estimatedNameWidth(text, size) > width
    ? { textLength: width, lengthAdjust: 'spacingAndGlyphs' as const }
    : {};
}
export function fontStyle(id: PcConfig['fonts']['title']): CSSProperties {
  const font = chartFonts[id];
  return {
    fontFamily: font.family,
    fontWeight: 'weight' in font ? font.weight : 400,
    fontStyle: 'style' in font ? font.style : 'normal',
  };
}
export function valueLines(value: string, limit = 38) {
  if (value.length <= limit) return [value];
  const words = value.split(/\s+/),
    first: string[] = [];
  while (words.length && (first.join(' ').length + words[0].length < limit || !first.length))
    first.push(words.shift()!);
  return [first.join(' '), words.join(' ')].filter(Boolean);
}
