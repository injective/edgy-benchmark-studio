import type { PcConfig } from '../../models/pc-config';
import type { ConclusionRenderOptions } from '../../models/conclusion-render';
import { animationProgress } from '../../utils/chart';
import { fontStyle, textFit, valueLines } from './pc-slide-utils';

export function PcEditorialContent({
  document,
  frame,
  options,
}: {
  document: PcConfig;
  frame?: number;
  options?: ConclusionRenderOptions;
}) {
  const { colors, fonts, fontScale: scale } = document;
  const items = document.components.filter((item) => item.visible);
  const title = valueLines(document.title, 9);
  const subtitle = valueLines(document.subtitle, 28);
  const rowHeight = 870 / Math.max(1, items.length);
  return (
    <>
      <rect width="510" height="1080" fill={colors.header} />
      <g fill={colors.headerText}>
        <text
          x="48"
          y="65"
          fontSize={18 * scale}
          style={fontStyle(fonts.labels)}
          {...textFit(document.channel, 18 * scale, 412)}
        >
          {document.channel}
        </text>
        <text x="48" y="130" fontSize="16" letterSpacing="4" style={fontStyle(fonts.labels)}>
          THE HARDWARE /
        </text>
        {title.map((line, index) => (
          <text
            key={index}
            x="42"
            y={250 + index * 105}
            fontSize={96 * scale}
            style={fontStyle(fonts.title)}
            {...textFit(line, 96 * scale, 422)}
          >
            {line}
          </text>
        ))}
        {subtitle.map((line, index) => (
          <text
            key={index}
            x="48"
            y={450 + index * 30}
            fontSize={24 * scale}
            style={fontStyle(fonts.labels)}
            {...textFit(line, 24 * scale, 410)}
          >
            {line}
          </text>
        ))}
        <line x1="48" x2="462" y1="550" y2="550" stroke={colors.headerText} strokeOpacity=".35" />
        <text
          x="34"
          y="870"
          fontSize="300"
          fill="none"
          stroke={colors.headerText}
          strokeWidth="1.5"
          opacity=".2"
          style={fontStyle(fonts.title)}
        >
          PC
        </text>
        <text x="48" y="975" fontSize="54" style={fontStyle(fonts.title)}>
          {String(items.length).padStart(2, '0')}
        </text>
        <text x="48" y="1012" fontSize="18" letterSpacing="3" style={fontStyle(fonts.labels)}>
          COMPONENTS / ONE SYSTEM
        </text>
      </g>
      <text
        x="580"
        y="66"
        fontSize="18"
        letterSpacing="4"
        fill={colors.accent}
        style={fontStyle(fonts.labels)}
      >
        SYSTEM MANIFEST
      </text>
      <text
        x="1860"
        y="66"
        textAnchor="end"
        fontSize="18"
        fill={colors.muted}
        style={fontStyle(fonts.labels)}
      >
        01 / CONFIGURATION
      </text>
      {items.map((item, index) => {
        const y = 110 + index * rowHeight;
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
        const lines = valueLines(item.value.trim() || 'Not specified', 43);
        const size = Math.min(
          34 * scale,
          (rowHeight - 28 - (item.details ? 24 : 8)) / lines.length,
        );
        return (
          <g
            key={item.id}
            opacity={progress}
            transform={`translate(${document.animation === 'slide' ? (1 - progress) * 28 : 0} 0)`}
          >
            <line x1="580" x2="1860" y1={y} y2={y} stroke={colors.muted} strokeOpacity=".25" />
            <rect
              x="580"
              y={y + 22}
              width="4"
              height={Math.max(20, rowHeight - 40)}
              fill={item.color}
            />
            <text
              x="602"
              y={y + 38}
              fontSize="15"
              fill={colors.muted}
              style={fontStyle(fonts.labels)}
            >
              {String(index + 1).padStart(2, '0')}
            </text>
            <text
              x="650"
              y={y + 38}
              fontSize={17 * scale}
              fill={item.color}
              style={fontStyle(fonts.labels)}
              {...textFit(item.label.toUpperCase(), 17 * scale, 235)}
            >
              {item.label.toUpperCase()}
            </text>
            {lines.map((line, lineIndex) => (
              <text
                key={lineIndex}
                x="925"
                y={y + 12 + size * (lineIndex + 1)}
                fontSize={size}
                fill={item.value.trim() ? colors.text : colors.muted}
                style={fontStyle(fonts.values)}
                {...textFit(line, size, 925)}
              >
                {line}
              </text>
            ))}
            {item.details && (
              <text
                x="925"
                y={y + rowHeight - 14}
                fontSize={Math.min(19 * scale, rowHeight * 0.2)}
                fill={colors.muted}
                style={fontStyle(fonts.labels)}
                {...textFit(item.details, Math.min(19 * scale, rowHeight * 0.2), 925)}
              >
                {item.details}
              </text>
            )}
          </g>
        );
      })}
      <line x1="580" x2="1860" y1="1005" y2="1005" stroke={colors.accent} strokeOpacity=".5" />
      <text
        x="580"
        y="1044"
        fontSize={18 * scale}
        fill={colors.muted}
        style={fontStyle(fonts.labels)}
        {...textFit(document.footer, 18 * scale, 1280)}
      >
        {document.footer}
      </text>
    </>
  );
}
