import type { PcConfig } from '../../models/pc-config';
import type { ConclusionRenderOptions } from '../../models/conclusion-render';
import { chartFontFace } from '../../utils/typography';
import { fontStyle, textFit, valueLines } from './pc-slide-utils';
import { PcEditorialContent } from './PcEditorialContent';
import { animationProgress } from '../../utils/chart';

export function PcConfigSlide({
  document,
  frame,
  options,
}: {
  document: PcConfig;
  frame?: number;
  options?: ConclusionRenderOptions;
}) {
  const items = document.components.filter((item) => item.visible);
  const rows = Math.max(1, Math.ceil(items.length / 2));
  const rowHeight = 650 / rows;
  const colors = document.colors;
  const scale = document.fontScale;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="100%"
      height="100%"
      viewBox="0 0 1920 1080"
      role="img"
      aria-label={`${document.title} PC configuration`}
    >
      <defs>
        <style>{[...new Set(Object.values(document.fonts))].map(chartFontFace).join('\n')}</style>
      </defs>
      <rect width="1920" height="1080" fill={colors.background} />
      {document.layout === 'editorial' ? (
        <PcEditorialContent document={document} frame={frame} options={options} />
      ) : (
        <>
          <rect x="28" y="28" width="1864" height="225" fill={colors.header} />
          <g fill={colors.headerText}>
            <text
              x="62"
              y="75"
              fontSize={23 * scale}
              style={fontStyle(document.fonts.labels)}
              {...textFit(document.channel, 23 * scale, 1650)}
            >
              {document.channel}
            </text>
            <text
              x="60"
              y="166"
              fontSize={76 * scale}
              style={fontStyle(document.fonts.title)}
              {...textFit(document.title, 76 * scale, 1760)}
            >
              {document.title}
            </text>
            <text
              x="64"
              y="218"
              fontSize={27 * scale}
              style={fontStyle(document.fonts.labels)}
              {...textFit(document.subtitle, 27 * scale, 1730)}
            >
              {document.subtitle}
            </text>
          </g>
          <text
            x="60"
            y="298"
            fontSize="17"
            letterSpacing="3"
            fill={colors.muted}
            style={fontStyle(document.fonts.labels)}
          >
            HARDWARE / CONFIGURATION
          </text>
          <text
            x="1860"
            y="298"
            textAnchor="end"
            fontSize="17"
            fill={colors.muted}
            style={fontStyle(document.fonts.labels)}
          >
            {String(items.length).padStart(2, '0')} COMPONENTS
          </text>
          {items.map((item, index) => {
            const x = 60 + (index % 2) * 930;
            const y = 328 + Math.floor(index / 2) * rowHeight;
            const progress =
              frame === undefined || !options || document.animation === 'none'
                ? 1
                : animationProgress(
                    frame - Math.round(options.startPauseSeconds * options.fps),
                    options.fps,
                    options.durationSeconds,
                    index,
                    items.length,
                    document.animation === 'fade' ? 'fade' : 'slide',
                  );
            const value = item.value.trim() || 'Not specified';
            const lines = valueLines(value);
            const valueSize = Math.min(
              38 * scale,
              (rowHeight - 48 - (item.details ? 26 : 8)) / lines.length,
            );
            return (
              <g
                key={item.id}
                opacity={progress}
                transform={`translate(0 ${document.animation === 'slide' ? (1 - progress) * 18 : 0})`}
              >
                <line x1={x} x2={x + 870} y1={y} y2={y} stroke={colors.muted} strokeOpacity=".35" />
                <rect
                  x={x}
                  y={y + 18}
                  width="5"
                  height={Math.max(26, rowHeight - 42)}
                  fill={item.color}
                />
                <text
                  x={x + 22}
                  y={y + 35}
                  fontSize={18 * scale}
                  fill={item.color}
                  style={fontStyle(document.fonts.labels)}
                  {...textFit(item.label.toUpperCase(), 18 * scale, 740)}
                >
                  {item.label.toUpperCase()}
                </text>
                <text
                  x={x + 860}
                  y={y + 35}
                  textAnchor="end"
                  fontSize="16"
                  fill={colors.muted}
                  style={fontStyle(document.fonts.labels)}
                >
                  {String(index + 1).padStart(2, '0')}
                </text>
                {lines.map((line, lineIndex) => (
                  <text
                    key={lineIndex}
                    x={x + 22}
                    y={y + 43 + valueSize * (lineIndex + 1)}
                    fontSize={valueSize}
                    fill={item.value.trim() ? colors.text : colors.muted}
                    style={fontStyle(document.fonts.values)}
                    {...textFit(line, valueSize, 825)}
                  >
                    {line}
                  </text>
                ))}
                {item.details && (
                  <text
                    x={x + 22}
                    y={y + rowHeight - 17}
                    fontSize={Math.min(21, rowHeight * 0.15) * scale}
                    fill={colors.muted}
                    style={fontStyle(document.fonts.labels)}
                    {...textFit(item.details, Math.min(21, rowHeight * 0.15) * scale, 825)}
                  >
                    {item.details}
                  </text>
                )}
              </g>
            );
          })}
          <line x1="60" x2="1860" y1="1005" y2="1005" stroke={colors.accent} strokeOpacity=".5" />
          <text
            x="60"
            y="1044"
            fontSize={21 * scale}
            fill={colors.muted}
            style={fontStyle(document.fonts.labels)}
            {...textFit(document.footer, 21 * scale, 1800)}
          >
            {document.footer}
          </text>
        </>
      )}
    </svg>
  );
}
