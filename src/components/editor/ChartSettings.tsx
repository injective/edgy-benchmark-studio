import type { ChartSettings as Settings } from '../../models/project';
import { presets } from '../../data/sample';
import { Field } from './Fields';
import { chartFonts } from '../../utils/typography';
import { totalDurationSeconds } from '../../utils/chart';
import { fontGroups, type FontGroup } from '../../utils/fontGroups';

export type ChartSettingsSection = 'composition' | 'appearance' | 'motion';

export function ChartSettings({
  settings,
  onChange,
  testMode = 'games',
  section,
}: {
  section?: ChartSettingsSection;
  testMode?: 'games' | 'synthetic';
  settings: Settings;
  onChange: (update: Partial<Settings>) => void;
}) {
  return (
    <>
      {(!section || section === 'composition') && (
        <section>
          <div className="section-heading">
            <h2>Composition</h2>
            <span className="unit">01</span>
          </div>
          <Field label="Quick preset">
            <select
              value=""
              onChange={(event) => {
                const { label: _label, ...preset } =
                  presets[event.target.value as keyof typeof presets];
                onChange(preset);
              }}
            >
              <option value="" disabled>
                Choose a preset…
              </option>
              {Object.entries(presets).map(([key, preset]) => (
                <option value={key} key={key}>
                  {preset.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Layout">
            <select
              value={settings.layout}
              onChange={(event) => onChange({ layout: event.target.value as Settings['layout'] })}
            >
              <option value="auto">Automatic</option>
              <option value="simple">Simple comparison</option>
              <option value="detailed">Detailed comparison</option>
              <option value="ranking">GPU ranking</option>
            </select>
          </Field>
          {testMode === 'games' && (
            <Field label="Visible metrics">
              <div className="segmented">
                <button
                  className={settings.metrics === 'average' ? 'selected' : ''}
                  aria-pressed={settings.metrics === 'average'}
                  onClick={() => onChange({ metrics: 'average' })}
                >
                  Average
                </button>
                <button
                  className={settings.metrics === 'both' ? 'selected' : ''}
                  aria-pressed={settings.metrics === 'both'}
                  onClick={() => onChange({ metrics: 'both' })}
                >
                  Avg + 1% Low
                </button>
              </div>
            </Field>
          )}
          <label className="checkbox">
            <input
              type="checkbox"
              checked={settings.showLegend}
              onChange={(event) => onChange({ showLegend: event.target.checked })}
            />{' '}
            Show metric legend
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={settings.showFpsComparison}
              onChange={(event) => onChange({ showFpsComparison: event.target.checked })}
            />{' '}
            {testMode === 'synthetic' ? 'Show score difference (%)' : 'Show FPS difference (%)'}
          </label>
          {settings.showFpsComparison && testMode === 'games' && (
            <p className="hint">
              Lowest FPS = 100%. Faster GPUs show their increase. Average and 1% Low use separate
              baselines. Percentages are omitted when the baseline is zero.
            </p>
          )}
          <Field label="Sort order">
            <select
              value={settings.sort}
              onChange={(event) => onChange({ sort: event.target.value as Settings['sort'] })}
            >
              <option value="manual">Manual order</option>
              <option value="avgDescending">
                {testMode === 'synthetic'
                  ? 'First metric · highest first'
                  : 'Average FPS · highest first'}
              </option>
              <option value="avgAscending">
                {testMode === 'synthetic'
                  ? 'First metric · lowest first'
                  : 'Average FPS · lowest first'}
              </option>
            </select>
          </Field>
          <div className="two-cols">
            <Field label="Canvas">
              <select
                value={settings.aspectRatio}
                onChange={(event) =>
                  onChange({ aspectRatio: event.target.value as Settings['aspectRatio'] })
                }
              >
                <option>16:9</option>
                <option>9:16</option>
              </select>
            </Field>
            <Field label="Output">
              <select
                value={settings.outputSize}
                onChange={(event) =>
                  onChange({ outputSize: event.target.value as Settings['outputSize'] })
                }
              >
                <option value="1080">1080p</option>
                <option value="1440">1440p</option>
                <option value="2160">4K UHD</option>
              </select>
            </Field>
          </div>
        </section>
      )}
      {(!section || section === 'appearance') && (
        <section>
          <div className="section-heading">
            <h2>Appearance</h2>
            <span className="unit">02</span>
          </div>
          <Field label="Chart style">
            <select
              value={settings.chartStyle}
              onChange={(event) => {
                const chartStyle = event.target.value as Settings['chartStyle'];
                onChange({
                  chartStyle,
                  accent: chartStyle === 'museum' ? '#fecd8c' : '#bbf76a',
                  backgroundColor: chartStyle === 'museum' ? '#001317' : '#121719',
                });
              }}
            >
              <option value="museum">Museum · yellow / green / black</option>
              <option value="classic">Classic minimal</option>
            </select>
          </Field>
          <Field label="Chart font">
            <select
              value={settings.fontFamily}
              onChange={(event) =>
                (() => {
                  const fontFamily = event.target.value as Settings['fontFamily'];
                  const font = chartFonts[fontFamily];
                  onChange({
                    fontFamily,
                    fontWeight: 'weight' in font ? (font.weight as Settings['fontWeight']) : 400,
                  });
                })()
              }
            >
              {Object.entries(chartFonts).map(([key, font]) => (
                <option value={key} key={key}>
                  {font.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label={`Text size · ${Math.round(settings.fontScale * 100)}%`}>
            <input
              type="range"
              min="0.75"
              max="1.2"
              step="0.05"
              value={settings.fontScale}
              onChange={(event) => onChange({ fontScale: Number(event.target.value) })}
            />
          </Field>
          <Field label="Text weight">
            <select
              value={settings.fontWeight}
              onChange={(event) =>
                onChange({ fontWeight: Number(event.target.value) as Settings['fontWeight'] })
              }
            >
              {[
                [100, 'Ultra Light'],
                [200, 'Thin'],
                [300, 'Light'],
                [400, 'Regular'],
                [500, 'Medium'],
                [600, 'Semibold'],
                [700, 'Bold'],
                [800, 'Heavy'],
                [900, 'Black'],
              ].map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <details className="element-fonts">
            <summary>Fonts by chart element</summary>
            <p className="hint">Choose a face for each element, or inherit the chart font.</p>
            {(Object.entries(fontGroups) as [FontGroup, string][]).map(([group, label]) => (
              <Field key={group} label={label}>
                <select
                  value={settings.elementFonts?.[group] ?? ''}
                  onChange={(event) =>
                    onChange({
                      elementFonts: {
                        ...settings.elementFonts,
                        [group]: event.target.value || undefined,
                      },
                    })
                  }
                >
                  <option value="">Use chart font</option>
                  {Object.entries(chartFonts).map(([key, font]) => (
                    <option key={key} value={key}>
                      {font.label}
                    </option>
                  ))}
                </select>
              </Field>
            ))}
          </details>
          <Field label="Theme">
            <select
              value={settings.themeId}
              onChange={(event) => {
                const themeId = event.target.value as Settings['themeId'];
                onChange({ themeId, background: themeId === 'overlay' ? 'transparent' : 'solid' });
              }}
            >
              <option value="dark">Dark Minimal</option>
              <option value="overlay">Transparent Overlay</option>
            </select>
          </Field>
          <Field label="Background">
            <select
              value={settings.background}
              onChange={(event) =>
                onChange({ background: event.target.value as Settings['background'] })
              }
            >
              <option value="solid">Solid</option>
              <option value="gradient">Subtle gradient</option>
              <option value="transparent">Transparent</option>
            </select>
          </Field>
          <div className="two-cols">
            <Field label="Accent">
              <input
                type="color"
                value={settings.accent}
                onChange={(event) => onChange({ accent: event.target.value })}
              />
            </Field>
            <Field label="Background color">
              <input
                type="color"
                value={settings.backgroundColor}
                onChange={(event) => onChange({ backgroundColor: event.target.value })}
              />
            </Field>
          </div>
          <Field label="Display precision">
            <select
              value={settings.decimals}
              onChange={(event) =>
                onChange({ decimals: Number(event.target.value) as Settings['decimals'] })
              }
            >
              <option value="0">Whole numbers</option>
              <option value="1">1 decimal place</option>
              <option value="2">2 decimal places</option>
            </select>
          </Field>
        </section>
      )}
      {(!section || section === 'motion') && (
        <section>
          <div className="section-heading">
            <h2>Motion</h2>
            <span className="unit">03</span>
          </div>
          <Field label="Start pause (seconds)">
            <input
              type="number"
              min="0"
              max="10"
              step="0.1"
              value={settings.startPauseSeconds}
              onChange={(event) => {
                const value = event.target.valueAsNumber;
                if (Number.isFinite(value))
                  onChange({ startPauseSeconds: Math.max(0, Math.min(10, value)) });
              }}
            />
          </Field>
          <p className="hint">
            Hold the initial frame before animation. Total video:{' '}
            {totalDurationSeconds(settings).toFixed(1)}s ({settings.startPauseSeconds}s pause +{' '}
            {settings.durationSeconds}s animation).
          </p>
          <Field label="Entrance animation">
            <select
              value={settings.animation}
              onChange={(event) =>
                onChange({ animation: event.target.value as Settings['animation'] })
              }
            >
              <option value="none">None · static</option>
              <option value="grow">Grow bars</option>
              <option value="slide">Slide in</option>
              <option value="fade">Fade in</option>
            </select>
          </Field>
          <div className="two-cols">
            <Field label={`Duration · ${settings.durationSeconds}s`}>
              <input
                type="range"
                min="3"
                max="15"
                step="0.5"
                value={settings.durationSeconds}
                onChange={(event) => onChange({ durationSeconds: Number(event.target.value) })}
              />
            </Field>
            <Field label="Frame rate">
              <select
                value={settings.fps}
                onChange={(event) => onChange({ fps: Number(event.target.value) as 30 | 60 })}
              >
                <option value="30">30 fps</option>
                <option value="60">60 fps</option>
              </select>
            </Field>
          </div>
        </section>
      )}
    </>
  );
}
