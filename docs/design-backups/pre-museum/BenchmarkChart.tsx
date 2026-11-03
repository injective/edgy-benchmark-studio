import type {CSSProperties} from 'react';
import type {Project, GPUResult} from '../../models/project';
import {animationProgress, isMeasured, resolvedLayout, scaleMaximum, sortedResults, statusLabels} from '../../utils/chart';

import {chartFonts} from '../../utils/typography';
const fit = (text: string, max: number) => text.length > max ? `${text.slice(0, max - 1)}…` : text;
export function MetricBar({x, y, width, height, color, low = false}: {x: number; y: number; width: number; height: number; color: string; low?: boolean}) {
  return <rect x={x} y={y} width={Math.max(0, width)} height={height} rx={3} fill={color} fillOpacity={low ? 0.32 : 1} stroke={low ? color : 'none'} strokeWidth={low ? 1.5 : 0}/>;
}
export function ValueLabel({x, y, text, color = '#f0f4ef', size = 28, scale = 1}: {x: number; y: number; text: string; color?: string; size?: number; scale?: number}) {
  return <text x={x} y={y} fill={color} fontSize={Math.min(size, 126 / Math.max(1, text.length * 0.62)) * scale} fontWeight="inherit" fontVariant="tabular-nums">{text}</text>;
}
export function ChartHeader({project, width, portrait}: {project: Project; width: number; portrait: boolean}) {
  const {benchmark, settings} = project;
  return <g>
    <rect x={72} y={72} width={7} height={26} rx={2} fill={settings.accent}/>
    <text x={96} y={93} fontSize={(22) * project.settings.fontScale} letterSpacing={2} fill={settings.accent}>https://www.youtube.com/@edgy.channel</text>
    <text x={72} y={portrait ? 184 : 190} fontSize={(portrait ? 57 : 76) * project.settings.fontScale} fontWeight={700} fill="#f0f4ef">{fit(benchmark.game || 'Untitled benchmark', portrait ? 24 : 39)}</text>
    <text x={72} y={245} fontSize={(25) * project.settings.fontScale} fill="#b5c1bd">{fit(`${benchmark.resolution}  /  ${benchmark.settings}`, portrait ? 56 : 110)}</text>
    <line x1={72} y1={290} x2={width - 72} y2={290} stroke="#ffffff" strokeOpacity={0.13}/>
    <text x={72} y={334} fontSize={(19) * project.settings.fontScale} letterSpacing={3} fill="#b5c1bd">GRAPHICS CARD</text>
    <text x={width - 72} y={334} textAnchor="end" fontSize={(19) * project.settings.fontScale} letterSpacing={2} fill="#b5c1bd">FRAMES PER SECOND · HIGHER IS BETTER</text>
  </g>;
}
export function GPUBar({row, index, project, x, y, barWidth, rowHeight, scale, progress, portrait, count}: {
  row: GPUResult; index: number; project: Project; x: number; y: number; barWidth: number; rowHeight: number; scale: number; progress: number; portrait: boolean; count: number;
}) {
  const {settings} = project;
  const both = settings.metrics === 'both';
  const color = row.color ?? settings.accent;
  const compact = count > 7;
  const barHeight = Math.min(both ? 27 : 46, both ? (rowHeight - (portrait ? 55 : 10) - 9) / 2 : rowHeight - (portrait ? 65 : 24));
  const top = portrait ? y + 42 : y + (rowHeight - (both ? barHeight * 2 + 9 : barHeight)) / 2;
  const measured = isMeasured(row);
  const offset = settings.animation === 'slide' ? (1 - progress) * -35 : 0;
  const opacity = settings.animation === 'fade' || settings.animation === 'slide' ? progress : 1;
  const growth = settings.animation === 'grow' ? progress : 1;
  const fmt = (value: number) => value > 1_000_000 ? value.toExponential(settings.decimals) : value.toFixed(settings.decimals);
  return <g opacity={opacity} transform={`translate(${offset} 0)`}>
    <title>{`${row.name}: ${measured ? `${row.avgFps} Average FPS; ${row.low1Fps ?? 'N/A'} 1% Low FPS` : statusLabels[row.status]}`}</title>
    <text x={72} y={portrait ? y + 24 : y + rowHeight / 2 + 8} fill="#f0f4ef" fontWeight={600} fontSize={(compact ? 23 : 29) * project.settings.fontScale}>{resolvedLayout(project) === 'ranking' ? `${String(index + 1).padStart(2, '0')}  ` : ''}{fit(row.name || 'Unnamed GPU', portrait ? 47 : 27)}</text>
    {!measured ? <text x={x} y={top + barHeight} fill="#b5c1bd" fontSize={(24) * project.settings.fontScale}>{row.status === 'ok' ? 'Average FPS required' : statusLabels[row.status]}</text> : <>
      <MetricBar x={x} y={top} width={(row.avgFps! / scale) * barWidth * growth} height={barHeight} color={color}/>
      <ValueLabel scale={project.settings.fontScale} x={x + barWidth + 22} y={top + barHeight * 0.8} text={fmt(row.avgFps!)} size={compact && !portrait ? 16 : 28}/>
      {both && <>
        {row.low1Fps != null && Number.isFinite(row.low1Fps) && row.low1Fps >= 0 && <MetricBar x={x} y={top + barHeight + 9} width={row.low1Fps / scale * barWidth * growth} height={barHeight} color={color} low/>}
        <ValueLabel scale={project.settings.fontScale} x={x + barWidth + 22} y={top + barHeight * 1.8 + 9} text={row.low1Fps != null && Number.isFinite(row.low1Fps) ? fmt(row.low1Fps) : 'N/A'} color="#b5c1bd" size={compact && !portrait ? 16 : 25}/>
      </>}
    </>}
    <line x1={72} y1={y + rowHeight} x2={x + barWidth + 130} y2={y + rowHeight} stroke="#ffffff" strokeOpacity={0.06}/>
  </g>;
}
export function ChartFooter({project, width, height}: {project: Project; width: number; height: number}) {
  return <g>
    <rect x={72} y={height - 143} width={24} height={12} rx={2} fill={project.settings.accent}/>
    <text x={109} y={height - 127} fontSize={(21) * project.settings.fontScale} fill="#f0f4ef">Average FPS</text>
    {project.settings.metrics === 'both' && <><rect x={300} y={height - 143} width={24} height={12} rx={2} fill={project.settings.accent} fillOpacity={0.32} stroke={project.settings.accent}/><text x={337} y={height - 127} fontSize={(21) * project.settings.fontScale} fill="#b5c1bd">1% Low FPS</text></>}
    <text x={width - 72} y={height - 127} textAnchor="end" fontSize={(18) * project.settings.fontScale} fill="#b5c1bd">{project.benchmark.results.length} GPUs · {resolvedLayout(project).toUpperCase()}</text>
    <text x={72} y={height - 66} fontSize={(19) * project.settings.fontScale} fill="#b5c1bd">{project.benchmark.illustrative ? 'ILLUSTRATIVE SAMPLE · NOT ACTUAL MEASUREMENTS' : fit(project.benchmark.notes || 'GPU BENCHMARK STUDIO', width > 1200 ? 130 : 75)}</text>
  </g>;
}
export function BenchmarkChart({project, frame = Number.MAX_SAFE_INTEGER, style}: {project: Project; frame?: number; style?: CSSProperties}) {
  const portrait = project.settings.aspectRatio === '9:16';
  const width = portrait ? 1080 : 1920;
  const height = portrait ? 1920 : 1080;
  const rows = sortedResults(project.benchmark.results, project.settings.sort);
  const count = Math.max(1, rows.length);
  const x = portrait ? 72 : 560;
  const barWidth = width - x - 218;
  const scale = scaleMaximum(rows, project.settings.metrics === 'both');
  const available = height - 570;
  const rowHeight = Math.min(available / count, resolvedLayout(project) === 'simple' ? 240 : resolvedLayout(project) === 'ranking' ? (portrait ? 145 : 130) : 200);
  const startY = 380 + Math.max(0, (available - rowHeight * count) / 2);
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" style={{fontFamily: chartFonts[project.settings.fontFamily].family, fontWeight: project.settings.fontWeight, ...style}} role="img" aria-label={`${project.benchmark.game} GPU performance comparison`}>
    <defs><linearGradient id="chart-background" x2="1" y2="1"><stop stopColor={project.settings.backgroundColor}/><stop offset="1" stopColor="#283537"/></linearGradient></defs>
    {project.settings.background !== 'transparent' && <rect width={width} height={height} fill={project.settings.background === 'gradient' ? 'url(#chart-background)' : project.settings.backgroundColor}/>}
    <ChartHeader project={project} width={width} portrait={portrait}/>
    {[0, 0.25, 0.5, 0.75, 1].map(tick => <g key={tick}>
      <line x1={x + tick * barWidth} x2={x + tick * barWidth} y1={370} y2={height - 190} stroke="#ffffff" strokeOpacity={0.06}/>
      <text x={x + tick * barWidth} y={height - 171} fill="#b5c1bd" fontSize={(18) * project.settings.fontScale} textAnchor="middle">{scale * tick > 1_000_000 ? (scale * tick).toExponential(1) : Number((scale * tick).toFixed(1))}</text>
    </g>)}
    {rows.map((row, index) => <GPUBar key={row.id + index} row={row} index={index} project={project} x={x} y={startY + index * rowHeight} barWidth={barWidth} rowHeight={rowHeight} scale={scale} portrait={portrait} count={count} progress={animationProgress(frame, project.settings.fps, project.settings.durationSeconds, index, count, project.settings.animation)}/>)}
    <ChartFooter project={project} width={width} height={height}/>
  </svg>;
}
