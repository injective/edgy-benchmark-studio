import { useEffect, useState } from 'react';
import { freshPcConfig, pcConfigSchema, type PcConfig } from '../../models/pc-config';
import { PcPresetLibrary } from './PcPresetLibrary';
import { chartFonts } from '../../utils/typography';
import { chartFontIds } from '../../utils/fontIds';
import { Field } from '../editor/Fields';
import { PcExportPanel } from './PcExportPanel';
import { downloadBlob } from '../../utils/export';
import './pc-configuration.css';

const draftKey = 'benchmark-pc-configuration';
function loadDraft(): {
  document: PcConfig;
} {
  try {
    const data = JSON.parse(localStorage.getItem(draftKey) ?? 'null');
    if (data) {
      const document = pcConfigSchema.parse(data.document);
      return { document };
    }
  } catch {
    /* A corrupt draft must not prevent opening the workspace. */
  }
  return { document: freshPcConfig() };
}

export function PcConfigurationWorkspace() {
  const [initial] = useState(loadDraft);
  const [document, setDocument] = useState(initial.document);
  const [message, setMessage] = useState('');
  const [localSaved, setLocalSaved] = useState(false);
  const validation = pcConfigSchema.safeParse(document);
  const ready =
    validation.success && document.components.some((item) => item.visible && item.value.trim());

  useEffect(() => {
    setLocalSaved(false);
    if (!pcConfigSchema.safeParse(document).success) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ document }));
        setLocalSaved(true);
      } catch {
        setMessage(
          'Local draft storage is unavailable. Download a JSON backup to keep your edits.',
        );
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [document]);

  function patch(update: Partial<PcConfig>) {
    setDocument((current) => ({ ...current, ...update }));
  }
  function patchComponent(id: string, update: Partial<PcConfig['components'][number]>) {
    setDocument((current) => ({
      ...current,
      components: current.components.map((item) =>
        item.id === id ? { ...item, ...update } : item,
      ),
    }));
  }
  function move(index: number, step: number) {
    const next = [...document.components];
    const target = index + step;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    patch({ components: next });
  }
  function changeThemeColor(key: keyof PcConfig['colors'], value: string) {
    setDocument((current) => ({
      ...current,
      colors: { ...current.colors, [key]: value },
      components:
        key === 'accent'
          ? current.components.map((item) =>
              item.color === current.colors.accent ? { ...item, color: value } : item,
            )
          : current.components,
    }));
  }
  const fontSelect = (key: keyof PcConfig['fonts'], label: string) => (
    <Field label={label}>
      <select
        value={document.fonts[key]}
        onChange={(event) =>
          patch({
            fonts: {
              ...document.fonts,
              [key]: event.target.value as PcConfig['fonts'][typeof key],
            },
          })
        }
      >
        {chartFontIds.map((id) => (
          <option key={id} value={id}>
            {chartFonts[id].label}
          </option>
        ))}
      </select>
    </Field>
  );
  return (
    <main className="pc-workspace">
      <aside className="panel pc-controls">
        <div className="panel-heading">
          <h2>PC configurations</h2>
          <span>01—12</span>
        </div>
        <div className="panel-body">
          <p>
            Combine any PC configuration with any visual preset. Each library saves independently.
          </p>
          <PcPresetLibrary kind="hardware" document={document} onChange={setDocument} />
          <PcPresetLibrary kind="visual" document={document} onChange={setDocument} />
          <p className="pc-save-state">
            {localSaved ? 'Slide draft saved locally' : 'Saving local slide draft…'}
          </p>
          <p role="status">{message}</p>
          {!validation.success && <p role="alert">{validation.error.issues[0].message}</p>}
          {validation.success && !ready && (
            <p>
              You can save this design as a template. Enter at least one visible component model to
              export the slide.
            </p>
          )}
          <section>
            <h3>Slide text</h3>
            {(['title', 'subtitle', 'channel', 'footer'] as const).map((key) => (
              <Field key={key} label={`PC ${key}`}>
                <input
                  value={document[key]}
                  maxLength={key === 'title' ? 100 : key === 'footer' ? 240 : 180}
                  onChange={(event) => patch({ [key]: event.target.value })}
                />
              </Field>
            ))}
          </section>
          <section>
            <h3>Hardware components</h3>
            {document.components.map((item, index) => (
              <article className="pc-component" key={item.id}>
                <div className="pc-component-top">
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={item.visible}
                      onChange={(event) =>
                        patchComponent(item.id, { visible: event.target.checked })
                      }
                    />
                    Show component {index + 1}
                  </label>
                  <input
                    aria-label={`PC component ${index + 1} color`}
                    type="color"
                    value={item.color}
                    onChange={(event) => patchComponent(item.id, { color: event.target.value })}
                  />
                </div>
                <Field label={`Component ${index + 1} label`}>
                  <input
                    value={item.label}
                    maxLength={50}
                    onChange={(event) => patchComponent(item.id, { label: event.target.value })}
                  />
                </Field>
                <Field label={`Component ${index + 1} model`}>
                  <input
                    value={item.value}
                    placeholder={`Your ${item.label.toLowerCase()}`}
                    maxLength={160}
                    onChange={(event) => patchComponent(item.id, { value: event.target.value })}
                  />
                </Field>
                <Field label={`Component ${index + 1} details`}>
                  <input
                    value={item.details}
                    placeholder="Clock speed, capacity, timings…"
                    maxLength={180}
                    onChange={(event) => patchComponent(item.id, { details: event.target.value })}
                  />
                </Field>
                <div className="pc-actions">
                  <button
                    aria-label={`Move PC component ${index + 1} up`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    ↑
                  </button>
                  <button
                    aria-label={`Move PC component ${index + 1} down`}
                    disabled={index === document.components.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    ↓
                  </button>
                  <button
                    aria-label={`Remove PC component ${index + 1}`}
                    disabled={document.components.length === 1}
                    onClick={() =>
                      patch({
                        components: document.components.filter((current) => current.id !== item.id),
                      })
                    }
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
            <button
              className="secondary full"
              disabled={document.components.length >= 12}
              onClick={() =>
                patch({
                  components: [
                    ...document.components,
                    {
                      id: crypto.randomUUID(),
                      label: 'Component',
                      value: '',
                      details: '',
                      visible: true,
                      color: document.colors.accent,
                    },
                  ],
                })
              }
            >
              + Add PC component
            </button>
          </section>
          <section>
            <h3>Fonts & appearance</h3>
            <Field label="PC slide layout">
              <select
                value={document.layout}
                onChange={(event) => patch({ layout: event.target.value as PcConfig['layout'] })}
              >
                <option value="museum">Museum Grid · chart-style header</option>
                <option value="editorial">Hardware Manifest · side panel</option>
              </select>
            </Field>
            {fontSelect('title', 'PC title font')}
            {fontSelect('labels', 'PC labels font')}
            {fontSelect('values', 'PC values font')}
            <Field label={`PC text size · ${Math.round(document.fontScale * 100)}%`}>
              <input
                type="range"
                min=".75"
                max="1.2"
                step=".01"
                value={document.fontScale}
                onChange={(event) => patch({ fontScale: Number(event.target.value) })}
              />
            </Field>
            <div className="pc-color-grid">
              {(Object.keys(document.colors) as Array<keyof PcConfig['colors']>).map((key) => (
                <Field key={key} label={`PC ${key} color`}>
                  <input
                    type="color"
                    value={document.colors[key]}
                    onChange={(event) => changeThemeColor(key, event.target.value)}
                  />
                </Field>
              ))}
            </div>
            <Field label="PC entrance animation">
              <select
                value={document.animation}
                onChange={(event) =>
                  patch({ animation: event.target.value as PcConfig['animation'] })
                }
              >
                <option value="slide">Staggered reveal</option>
                <option value="fade">Fade in</option>
                <option value="none">Static</option>
              </select>
            </Field>
          </section>
          <button
            className="secondary full"
            disabled={!validation.success}
            onClick={() =>
              downloadBlob(
                new Blob(
                  [JSON.stringify(validation.success ? validation.data : document, null, 2)],
                  { type: 'application/json' },
                ),
                `${document.name.replace(/[^\p{L}\p{N}_-]+/gu, '-') || 'pc-preset'}.json`,
              )
            }
          >
            Download complete slide JSON
          </button>
        </div>
      </aside>
      <PcExportPanel document={document} invalid={!ready} />
    </main>
  );
}
