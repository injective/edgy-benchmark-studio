import type {CSSProperties} from 'react';
import type {Project, GPUResult} from '../../models/project';
import {chartBarStart, estimatedNameWidth} from '../../utils/chartLabels';
import {syntheticDifference, syntheticRows, syntheticScale, syntheticValue} from '../../utils/synthetic';
import {animationProgress, fpsComparisonSuffix, isMeasured, resolvedLayout, scaleMaximum, sortedResults, statusLabels} from '../../utils/chart';

import type {FontGroup} from '../../utils/fontGroups';
import {chartFonts, chartFontFace} from '../../utils/typography';
function elementFont(project: Project, group: FontGroup): CSSProperties {
  const id = project.settings.elementFonts?.[group];
  if (!id) return {};
  const font = chartFonts[id];
  return {fontFamily: font.family, fontWeight: 'weight' in font ? font.weight : 400, fontStyle: 'style' in font ? font.style : 'normal'};
}
const fit = (text: string, max: number) => text.length > max ? `${text.slice(0, max - 1)}…` : text;
export function MetricBar({x, y, width, height, color, low = false}: {x: number; y: number; width: number; height: number; color: string; low?: boolean}) {
  return <rect x={x} y={y} width={Math.max(0, width)} height={height} rx={3} fill={color} fillOpacity={low ? 0.32 : 1} stroke={low ? color : 'none'} strokeWidth={low ? 1.5 : 0}/>;
}
export function ValueLabel({x, y, text, color = '#f0f4ef', size = 28, scale = 1, maxWidth = 126}: {x: number; y: number; text: string; color?: string; size?: number; scale?: number; maxWidth?: number}) {
  return <text x={x} y={y} fill={color} fontSize={Math.min(size, maxWidth / (scale * Math.max(1, text.length * 0.62))) * scale} fontWeight="inherit" fontVariant="tabular-nums">{text}</text>;
}
export function ChartHeader({project, width, portrait}: {project: Project; width: number; portrait: boolean}) {
  const {benchmark, settings} = project;
  const title = benchmark.game || 'Untitled benchmark';
  const subtitle = [benchmark.resolution.trim(), benchmark.settings.trim()].filter(Boolean).join(' / ');
  if (settings.chartStyle === 'museum') return <g>
    <rect x={48} y={48} width={width - 96} height={230} fill={settings.accent}/>
    <text style={elementFont(project, 'channel')} x={80} y={96} fontSize={22 * settings.fontScale} letterSpacing={1} fill="#001317">https://www.youtube.com/@edgy.channel</text>
    <text style={elementFont(project, 'title')} x={80} y={portrait ? 184 : 190} fontSize={(portrait ? 57 : 76) * settings.fontScale} fontWeight="inherit" fill="#001317">{title}</text>
    <text style={elementFont(project, 'subtitle')} x={80} y={245} fontSize={25 * settings.fontScale} fill="#001317">{subtitle}</text>
    <text style={elementFont(project, 'headings')} x={72} y={334} fontSize={19 * settings.fontScale} letterSpacing={2} fill="#b9c089">GRAPHICS CARD</text>
    <text style={elementFont(project, 'headings')} x={width - 72} y={334} textAnchor="end" fontSize={19 * settings.fontScale} fill="#b9c089">{benchmark.metricHeading}</text>
  </g>;
  return <g>
    <rect x={72} y={72} width={7} height={26} rx={2} fill={settings.accent}/>
    <text style={elementFont(project, 'channel')} x={96} y={93} fontSize={(22) * project.settings.fontScale} letterSpacing={2} fill={settings.accent}>https://www.youtube.com/@edgy.channel</text>
    <text style={elementFont(project, 'title')} x={72} y={portrait ? 184 : 190} fontSize={(portrait ? 57 : 76) * project.settings.fontScale} fontWeight="inherit" fill={project.settings.chartStyle === 'museum' ? '#fecd8c' : '#f0f4ef'}>{title}</text>
    <text style={elementFont(project, 'subtitle')} x={72} y={245} fontSize={(25) * project.settings.fontScale} fill={project.settings.chartStyle === 'museum' ? '#b9c089' : '#b5c1bd'}>{subtitle}</text>
    <line x1={72} y1={290} x2={width - 72} y2={290} stroke="#ffffff" strokeOpacity={0.13}/>
    <text style={elementFont(project, 'headings')} x={72} y={334} fontSize={(19) * project.settings.fontScale} letterSpacing={3} fill={project.settings.chartStyle === 'museum' ? '#b9c089' : '#b5c1bd'}>GRAPHICS CARD</text>
    <text style={elementFont(project, 'headings')} x={width - 72} y={334} textAnchor="end" fontSize={(19) * project.settings.fontScale} letterSpacing={2} fill={project.settings.chartStyle === 'museum' ? '#b9c089' : '#b5c1bd'}>{benchmark.metricHeading}</text>
  </g>;
}
export function GPUBar({row, index, project, x, y, barWidth, rowHeight, scale, progress, portrait, count}: {
  row: GPUResult; index: number; project: Project; x: number; y: number; barWidth: number; rowHeight: number; scale: number; progress: number; portrait: boolean; count: number;
}) {
  const {settings} = project;
  const both = settings.metrics === 'both';
  const color = row.color ?? settings.accent;
  const compact = count > 7;
  const nameSize = (compact ? 23 : 29) * settings.fontScale;
  const nameWidth = portrait ? 936 : x - 72 - 40;
  const name = `${resolvedLayout(project) === 'ranking' ? `${String(index + 1).padStart(2, '0')}  ` : ''}${row.name || 'Unnamed GPU'}`;
  const barHeight = Math.min(both ? 27 : 46, both ? (rowHeight - (portrait ? 55 : 10) - 9) / 2 : rowHeight - (portrait ? 65 : 24));
  const top = portrait ? y + 42 : y + (rowHeight - (both ? barHeight * 2 + 9 : barHeight)) / 2;
  const measured = isMeasured(row);
  const offset = settings.animation === 'slide' ? (1 - progress) * -35 : 0;
  const opacity = settings.animation === 'fade' || settings.animation === 'slide' ? progress : 1;
  const growth = settings.animation === 'grow' ? progress : 1;
  const suffix = (value: number, metric: 'avgFps' | 'low1Fps') => settings.showFpsComparison ? fpsComparisonSuffix(project.benchmark.results, value, metric) : '';
  const fmt = (value: number) => value > 1_000_000 ? value.toExponential(settings.decimals) : value.toFixed(settings.decimals);
  return <g opacity={opacity} transform={`translate(${offset} 0)`}>
    <title>{`${row.name}: ${measured ? `${row.avgFps} Average FPS; ${row.low1Fps ?? 'N/A'} 1% Low FPS` : statusLabels[row.status]}`}</title>
    <text style={elementFont(project, 'gpuNames')} x={72} y={portrait ? y + 24 : y + rowHeight / 2 + 8} fill={color} fontWeight={settings.fontWeight} fontSize={nameSize} textLength={estimatedNameWidth(name, nameSize) > nameWidth ? nameWidth : undefined} lengthAdjust="spacingAndGlyphs">{name}</text>
    {!measured ? <text x={x} y={top + barHeight} fill={color} fontSize={(24) * project.settings.fontScale}>{row.status === 'ok' ? 'Average FPS required' : statusLabels[row.status]}</text> : <>
      <MetricBar x={x} y={top} width={(row.avgFps! / scale) * barWidth * growth} height={barHeight} color={color}/>
      <ValueLabel maxWidth={settings.showFpsComparison ? 244 : 106} color={settings.chartStyle === 'museum' ? '#fecd8c' : '#f0f4ef'} scale={project.settings.fontScale} x={x + barWidth + 22} y={top + barHeight * 0.8} text={fmt(row.avgFps!) + suffix(row.avgFps!, 'avgFps')} size={compact && !portrait ? 16 : 28}/>
      {both && <>
        {row.low1Fps != null && Number.isFinite(row.low1Fps) && row.low1Fps >= 0 && <MetricBar x={x} y={top + barHeight + 9} width={row.low1Fps / scale * barWidth * growth} height={barHeight} color={color} low/>}
        <ValueLabel maxWidth={settings.showFpsComparison ? 244 : 106} scale={project.settings.fontScale} x={x + barWidth + 22} y={top + barHeight * 1.8 + 9} text={row.low1Fps != null && Number.isFinite(row.low1Fps) ? fmt(row.low1Fps) + suffix(row.low1Fps, 'low1Fps') : 'N/A'} color={settings.chartStyle === 'museum' ? '#b9c089' : '#b5c1bd'} size={compact && !portrait ? 16 : 25}/>
      </>}
    </>}
    <line x1={72} y1={y + rowHeight} x2={x + barWidth + 130} y2={y + rowHeight} stroke="#ffffff" strokeOpacity={0.06}/>
  </g>;
}
function SyntheticBars({row, index, project, x, y, barWidth, rowHeight, scale, progress, portrait}: Parameters<typeof GPUBar>[0]) {
  const {settings, benchmark} = project;
  const metrics = benchmark.syntheticMetrics;
  const bodyHeight = Math.max(1, rowHeight - (portrait ? 52 : 18));
  const gap = Math.min(7, bodyHeight / (metrics.length * 5));
  const barHeight = Math.max(1, Math.min(28, (bodyHeight - gap * (metrics.length - 1)) / metrics.length));
  const groupHeight = metrics.length * barHeight + (metrics.length - 1) * gap;
  const top = portrait ? y + 42 : y + (rowHeight - groupHeight) / 2;
  const color = row.color ?? settings.accent;
  const name = `${resolvedLayout(project) === 'ranking' ? `${index + 1}. ` : ''}${row.name || 'Unnamed GPU'}`;
  const nameSize = (benchmark.results.length > 7 ? 23 : 29) * settings.fontScale;
  const nameWidth = portrait ? 936 : x - 112;
  const fmt = (value: number) => value > 1_000_000 ? value.toExponential(settings.decimals) : value.toFixed(settings.decimals);
  return <g opacity={settings.animation === 'fade' || settings.animation === 'slide' ? progress : 1} transform={`translate(${settings.animation === 'slide' ? (1 - progress) * -35 : 0} 0)`}>
    <title>{row.name}: {row.status === 'ok' ? metrics.map(metric => `${metric.label}: ${syntheticValue(row, metric.id) ?? 'N/A'}`).join('; ') : statusLabels[row.status]}</title>
    <text x={72} y={portrait ? y + 24 : y + rowHeight / 2 + 8} fontSize={nameSize} style={elementFont(project, 'gpuNames')} fill={color} textLength={estimatedNameWidth(name, nameSize) > nameWidth ? nameWidth : undefined} lengthAdjust="spacingAndGlyphs">{name}</text>
    {row.status !== 'ok' ? <text x={x} y={top + barHeight} fontSize={24 * settings.fontScale} fill={color}>{statusLabels[row.status]}</text> : metrics.map((metric, metricIndex) => {
      const value = syntheticValue(row, metric.id);
      const barY = top + metricIndex * (barHeight + gap);
      return <g key={metric.id} data-metric={metric.id}>
        {value != null && <MetricBar x={x} y={barY} width={value / scale * barWidth * (settings.animation === 'grow' ? progress : 1)} height={barHeight} color={metric.color}/>}
        <ValueLabel x={x + barWidth + 22} y={barY + barHeight * 0.85} text={value == null ? 'N/A' : fmt(value) + syntheticDifference(project, value, metric.id)} color="#ffffff" scale={settings.fontScale} maxWidth={settings.showFpsComparison ? 244 : 106} size={Math.min(27, barHeight / settings.fontScale)}/>
      </g>;
    })}
    <line x1={72} x2={x + barWidth + 110} y1={y + rowHeight} y2={y + rowHeight} stroke="#ffffff" strokeOpacity={0.06}/>
  </g>;
}
export function ChartFooter({project, width, height}: {project: Project; width: number; height: number}) {
  if (project.benchmark.testMode === 'synthetic') {
    const columns = width > 1200 ? 3 : 2;
    const metrics = project.benchmark.syntheticMetrics;
    const legendRows = Math.ceil(metrics.length / columns);
    return <g>
      {project.settings.showLegend && metrics.map((metric, index) => {
        const x = 72 + (index % columns) * ((width - 144) / columns);
        const y = height - 112 - (legendRows - 1 - Math.floor(index / columns)) * 32;
        const available = (width - 144) / columns - 50;
        return <g key={metric.id}><rect x={x} y={y - 16} width={24} height={12} fill={metric.color}/><text style={elementFont(project, 'legend')} x={x + 37} y={y} fontSize={21 * project.settings.fontScale} fill="#ffffff" textLength={estimatedNameWidth(metric.label, 21 * project.settings.fontScale) > available ? available : undefined} lengthAdjust="spacingAndGlyphs">{metric.label}</text></g>;
      })}
      {project.benchmark.notes?.trim() && <text x={72} y={height - 66} fontSize={19 * project.settings.fontScale} fill="#b9c089">{fit(project.benchmark.notes.trim(), width > 1200 ? 130 : 75)}</text>}
    </g>;
  }
  return <g>
    {project.settings.showLegend && <g>
    <rect x={72} y={height - 143} width={24} height={12} rx={2} fill="#ffffff"/>
    <text style={elementFont(project, 'legend')} x={109} y={height - 127} fontSize={(21) * project.settings.fontScale} fill="#ffffff">Average FPS</text>
    {project.settings.metrics === 'both' && <><rect x={300} y={height - 143} width={24} height={12} rx={2} fill="#ffffff" fillOpacity={0.32} stroke="#ffffff"/><text style={elementFont(project, 'legend')} x={337} y={height - 127} fontSize={(21) * project.settings.fontScale} fill="#ffffff">1% Low FPS</text></>}

    </g>}
    {project.benchmark.notes?.trim() && <text x={72} y={height - 66} fontSize={(19) * project.settings.fontScale} fill={project.settings.chartStyle === 'museum' ? '#b9c089' : '#b5c1bd'}>{fit(project.benchmark.notes.trim(), width > 1200 ? 130 : 75)}</text>}
  </g>;
}
export function BenchmarkChart({project, frame = Number.MAX_SAFE_INTEGER, style}: {project: Project; frame?: number; style?: CSSProperties}) {
  const portrait = project.settings.aspectRatio === '9:16';
  const width = portrait ? 1080 : 1920;
  const height = portrait ? 1920 : 1080;
  const synthetic = project.benchmark.testMode === 'synthetic';
  const rows = synthetic ? syntheticRows(project) : sortedResults(project.benchmark.results, project.settings.sort);
  const count = Math.max(1, rows.length);
  const x = chartBarStart(project);
  const barWidth = width - x - (project.settings.showFpsComparison ? 278 : 138);
  const scale = synthetic ? syntheticScale(project) : scaleMaximum(rows, project.settings.metrics === 'both');
  const legendSpace = synthetic && project.settings.showLegend ? (Math.ceil(project.benchmark.syntheticMetrics.length / (portrait ? 2 : 3)) - 1) * 32 : 0;
  const available = height - 570 - legendSpace;
  const rowHeight = Math.min(available / count, resolvedLayout(project) === 'simple' ? 240 : resolvedLayout(project) === 'ranking' ? (portrait ? 145 : 130) : 200);
  const startY = 380 + Math.max(0, (available - rowHeight * count) / 2);
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" style={{fontFamily: chartFonts[project.settings.fontFamily].family, fontWeight: project.settings.fontWeight, fontStyle: 'style' in chartFonts[project.settings.fontFamily] ? (chartFonts[project.settings.fontFamily] as {style: string}).style : 'normal', ...style}} role="img" aria-label={`${project.benchmark.game} GPU performance comparison`}>
    <defs><style>{[...new Set([project.settings.fontFamily, ...Object.values(project.settings.elementFonts ?? {}).filter((id): id is Project['settings']['fontFamily'] => !!id)])].map(chartFontFace).join('\n')}</style><linearGradient id="chart-background" x2="1" y2="1"><stop stopColor={project.settings.backgroundColor}/><stop offset="1" stopColor="#283537"/></linearGradient></defs>
    {project.settings.background !== 'transparent' && <rect width={width} height={height} fill={project.settings.background === 'gradient' ? 'url(#chart-background)' : project.settings.backgroundColor}/>}
    <ChartHeader project={project} width={width} portrait={portrait}/>
    {[0, 0.25, 0.5, 0.75, 1].map(tick => <g key={tick}>
      <line x1={x + tick * barWidth} x2={x + tick * barWidth} y1={370} y2={height - 190 - legendSpace} stroke="#ffffff" strokeOpacity={0.06}/>
      <text x={x + tick * barWidth} y={height - 171 - legendSpace} fill={project.settings.chartStyle === 'museum' ? '#b9c089' : '#b5c1bd'} fontSize={(18) * project.settings.fontScale} textAnchor="middle">{scale * tick > 1_000_000 ? (scale * tick).toExponential(1) : Number((scale * tick).toFixed(1))}</text>
    </g>)}
    {rows.map((row, index) => {
      const Component = synthetic ? SyntheticBars : GPUBar;
      return <Component key={row.id + index} row={row} index={index} project={project} x={x} y={startY + index * rowHeight} barWidth={barWidth} rowHeight={rowHeight} scale={scale} portrait={portrait} count={count} progress={animationProgress(frame - Math.round(project.settings.startPauseSeconds * project.settings.fps), project.settings.fps, project.settings.durationSeconds, index, count, project.settings.animation)}/>;
    })}
    <ChartFooter project={project} width={width} height={height}/>
  </svg>;
}
