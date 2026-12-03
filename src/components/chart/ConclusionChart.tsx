import type { ConclusionGroup } from '../../models/conclusions';
import {
  comparisonSuffix,
  conclusionSlides,
  itemMetrics,
  conclusionBlockHeight,
  conclusionLayout,
  conclusionPageHeights,
  summaryValue,
} from '../../utils/conclusions';
import { estimatedNameWidth } from '../../utils/chartLabels';
import { chartFontFace, chartFonts } from '../../utils/typography';
import { animationProgress } from '../../utils/chart';
import type { ConclusionRenderOptions } from '../../models/conclusion-render';

interface ConclusionChartProps {
  group: ConclusionGroup;
  page: number;
  frame?: number;
  options?: ConclusionRenderOptions;
}

function fitText(text: string, size: number, width: number) {
  return estimatedNameWidth(text, size) > width
    ? { textLength: width, lengthAdjust: 'spacingAndGlyphs' as const }
    : {};
}

// Keep the same glyph size and proportions for every program name.
const titleWidth = 614; // x=60 to x=674, leaving 6px before the chart at x=680.
function titleLines(title: string) {
  const lines: string[] = [];
  let line = '';
  for (const word of title.trim().split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && estimatedNameWidth(next, 26) > titleWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  if (lines.length <= 2) return lines;
  let last = lines.slice(1).join(' ');
  while (last && estimatedNameWidth(`${last}…`, 26) > titleWidth) last = last.slice(0, -1);
  return [lines[0], `${last.trimEnd()}…`];
}

export function ConclusionChart({ group, page, frame, options }: ConclusionChartProps) {
  const { devices, pages } = conclusionSlides(group);
  const items = pages[page] ?? [];
  const settings = group.items[0]?.test.snapshot.settings;
  const fontId = settings?.fontFamily ?? 'helvetica';
  const font = chartFonts[fontId];
  const { rowStart } = conclusionLayout(devices.length);
  const heights = conclusionPageHeights(items, devices.length);
  const compact = items.some(
    (item, index) => heights[index] < conclusionBlockHeight(item, devices.length) * 0.85,
  );

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="100%"
      height="100%"
      viewBox="0 0 1920 1080"
      role="img"
      aria-label={`${group.name}, slide ${page + 1} of ${pages.length}`}
      style={{
        fontFamily: font.family,
        fontWeight: 'weight' in font ? font.weight : (settings?.fontWeight ?? 400),
        fontStyle: 'style' in font ? font.style : 'normal',
      }}
    >
      <defs>
        <style>{chartFontFace(fontId)}</style>
      </defs>
      <rect width="1920" height="1080" fill="#001317" />
      <rect x="28" y="28" width="1864" height="120" fill="#b9c089" />
      <text x="60" y="61" fontSize="22" fill="#001317">
        https://www.youtube.com/@edgy.channel
      </text>
      <text x="60" y="119" fontSize="48" fill="#001317" {...fitText(group.name, 48, 1600)}>
        {group.name}
      </text>
      <text x="1848" y="119" textAnchor="end" fontSize="25" fill="#001317">
        {page + 1} / {pages.length}
      </text>
      {devices.map((device, index) => {
        const x = 60 + (index % 3) * 610;
        const y = 184 + Math.floor(index / 3) * 34;
        return (
          <g key={device.key}>
            <rect x={x} y={y - 17} width="20" height="20" fill={device.color} />
            <text x={x + 34} y={y} fontSize="25" fill="#ffffff" {...fitText(device.name, 25, 550)}>
              {device.name}
            </text>
          </g>
        );
      })}
      {items.map((item, index) => {
        const benchmark = item.test.snapshot.benchmark;
        const metrics = itemMetrics(item);
        const multiple = metrics.length > 1;
        const rowHeight = heights[index];
        const lines = titleLines(benchmark.game);
        const textOffset = (lines.length - 1) * 24;
        const y = rowStart + heights.slice(0, index).reduce((total, height) => total + height, 0);
        const metric = multiple ? 'All metrics' : (metrics[0]?.label ?? item.metricKey);
        const unit = benchmark.testMode === 'games' ? 'FPS' : 'score';
        const detail = [benchmark.resolution, benchmark.settings].filter(Boolean).join(' / ');
        const barHeight = Math.min(24, (rowHeight - 36) / Math.max(1, devices.length) - 5);
        const progress =
          frame === undefined || !options
            ? 1
            : animationProgress(
                frame - Math.round(options.startPauseSeconds * options.fps),
                options.fps,
                options.durationSeconds,
                index,
                items.length,
                'grow',
              );
        return (
          <g key={`${item.savedTestId}:${item.metricKey}`}>
            <line x1="60" x2="1860" y1={y} y2={y} stroke="#b9c089" strokeOpacity="0.3" />
            <text
              className="conclusion-test-title"
              aria-label={benchmark.game}
              x="60"
              y={y + 26}
              fontSize="26"
              fill="#fecd8c"
            >
              {lines.map((line, lineIndex) => (
                <tspan key={lineIndex} x="60" dy={lineIndex ? 28 : 0}>
                  {line}
                </tspan>
              ))}
            </text>
            <text
              x="60"
              y={y + 53 + textOffset}
              fontSize="19"
              fill="#ffffff"
              {...fitText(metric, 19, titleWidth)}
            >
              {metric} · {unit}
            </text>
            {detail && (
              <text
                x="60"
                y={y + 75 + textOffset}
                fontSize="17"
                fill="#b9c089"
                {...fitText(detail, 17, titleWidth)}
              >
                {detail}
              </text>
            )}
            {devices.map((device, deviceIndex) => {
              const deviceHeight = (rowHeight - (compact ? 12 : 36)) / Math.max(1, devices.length);
              const deviceY = y + (compact ? 6 : 20) + deviceIndex * deviceHeight;
              const multiBarHeight = Math.min(
                24,
                (deviceHeight - (compact ? 6 : 32)) / Math.max(1, metrics.length) -
                  (compact ? 3 : 4),
              );
              return (
                <g key={device.key}>
                  {multiple && !compact && (
                    <text
                      x="680"
                      y={deviceY + 15}
                      fontSize="18"
                      fill={device.color}
                      {...fitText(device.name, 18, 870)}
                    >
                      {device.name}
                    </text>
                  )}
                  {metrics.map((metric, metricIndex) => {
                    const values = devices.map((device) =>
                      summaryValue({ ...item, metricKey: metric.key }, device),
                    );
                    const maximum = Math.max(
                      1,
                      ...values.filter((value): value is number => value !== null),
                    );
                    const value = values[deviceIndex];
                    const actualHeight = multiple ? multiBarHeight : barHeight;
                    const barY = multiple
                      ? deviceY +
                        (compact ? 0 : 25) +
                        metricIndex * (actualHeight + (compact ? 3 : 4))
                      : y + 20 + deviceIndex * (barHeight + 5);
                    const suffix =
                      value !== null && group.showComparison ? comparisonSuffix(value, values) : '';
                    const label =
                      value === null
                        ? 'N/A'
                        : `${value.toFixed(item.test.snapshot.settings.decimals)}${suffix}`;
                    return (
                      <g key={metric.key}>
                        {multiple && (
                          <text
                            x="680"
                            y={barY + actualHeight * 0.82}
                            fontSize={Math.min(18, actualHeight)}
                            fill="#ffffff"
                            {...fitText(metric.label, Math.min(18, actualHeight), 260)}
                          >
                            {metric.label}
                          </text>
                        )}
                        {value !== null && (
                          <rect
                            x={multiple ? 960 : 680}
                            y={barY}
                            width={(value / maximum) * (multiple ? 590 : 870) * progress}
                            height={actualHeight}
                            fill={device.color}
                          />
                        )}
                        <text
                          x="1590"
                          y={barY + actualHeight * 0.82}
                          fontSize={Math.min(24, actualHeight)}
                          fill="#ffffff"
                          {...fitText(label, Math.min(24, actualHeight), 260)}
                        >
                          {label}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </g>
        );
      })}
      <text x="60" y="1040" fontSize="21" fill="#b9c089">
        Bars scaled within each test · Higher is better · N/A = no valid measurement
      </text>
    </svg>
  );
}
