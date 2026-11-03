import type { ConclusionGroup } from '../../models/conclusions';
import {
  comparisonSuffix,
  conclusionSlides,
  metricOptions,
  summaryValue,
} from '../../utils/conclusions';
import { estimatedNameWidth } from '../../utils/chartLabels';
import { chartFontFace, chartFonts } from '../../utils/typography';

interface ConclusionChartProps {
  group: ConclusionGroup;
  page: number;
}

function fitText(text: string, size: number, width: number) {
  return estimatedNameWidth(text, size) > width
    ? { textLength: width, lengthAdjust: 'spacingAndGlyphs' as const }
    : {};
}

export function ConclusionChart({ group, page }: ConclusionChartProps) {
  const { devices, pages } = conclusionSlides(group);
  const items = pages[page] ?? [];
  const settings = group.items[0]?.test.snapshot.settings;
  const fontId = settings?.fontFamily ?? 'helvetica';
  const font = chartFonts[fontId];
  const legendRows = Math.ceil(devices.length / 3);
  const rowStart = 210 + legendRows * 38;
  const rowHeight = (990 - rowStart) / Math.max(1, items.length);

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
      <rect x="28" y="28" width="1864" height="150" fill="#b9c089" />
      <text x="60" y="67" fontSize="24" fill="#001317">
        https://www.youtube.com/@edgy.channel
      </text>
      <text x="60" y="139" fontSize="56" fill="#001317" {...fitText(group.name, 56, 1600)}>
        {group.name}
      </text>
      <text x="1848" y="139" textAnchor="end" fontSize="25" fill="#001317">
        {page + 1} / {pages.length}
      </text>
      {devices.map((device, index) => {
        const x = 60 + (index % 3) * 610;
        const y = 216 + Math.floor(index / 3) * 38;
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
        const values = devices.map((device) => summaryValue(item, device));
        const maximum = Math.max(1, ...values.filter((value): value is number => value !== null));
        const y = rowStart + index * rowHeight;
        const metric =
          metricOptions(benchmark).find((metric) => metric.key === item.metricKey)?.label ??
          item.metricKey;
        const unit = benchmark.testMode === 'games' ? 'FPS' : 'score';
        const detail = [benchmark.resolution, benchmark.settings].filter(Boolean).join(' / ');
        const barHeight = Math.min(24, (rowHeight - 36) / Math.max(1, devices.length) - 5);
        return (
          <g key={item.savedTestId}>
            <line x1="60" x2="1860" y1={y} y2={y} stroke="#b9c089" strokeOpacity="0.3" />
            <text
              x="60"
              y={y + 40}
              fontSize="30"
              fill="#fecd8c"
              {...fitText(benchmark.game, 30, 570)}
            >
              {benchmark.game}
            </text>
            <text x="60" y={y + 73} fontSize="21" fill="#ffffff" {...fitText(metric, 21, 570)}>
              {metric} · {unit}
            </text>
            {detail && (
              <text x="60" y={y + 103} fontSize="18" fill="#b9c089" {...fitText(detail, 18, 570)}>
                {detail}
              </text>
            )}
            {devices.map((device, deviceIndex) => {
              const value = values[deviceIndex];
              const barY = y + 20 + deviceIndex * (barHeight + 5);
              const suffix =
                value !== null && group.showComparison ? comparisonSuffix(value, values) : '';
              const label =
                value === null
                  ? 'N/A'
                  : `${value.toFixed(item.test.snapshot.settings.decimals)}${suffix}`;
              return (
                <g key={device.key}>
                  {value !== null && (
                    <rect
                      x="680"
                      y={barY}
                      width={(value / maximum) * 870}
                      height={barHeight}
                      fill={device.color}
                    />
                  )}
                  <text
                    x="1590"
                    y={barY + barHeight * 0.82}
                    fontSize={Math.min(24, barHeight)}
                    fill="#ffffff"
                    {...fitText(label, Math.min(24, barHeight), 260)}
                  >
                    {label}
                  </text>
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
