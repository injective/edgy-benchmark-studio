import { useEffect, useState } from 'react';
import { freshPcConfig, type PcConfig, type PcPresetSummary } from '../../models/pc-config';
import {
  applyHardware,
  applyVisual,
  hardwarePreset,
  visualPreset,
  pcHardwareSchema,
  pcVisualSchema,
  type PcLibraryKind,
} from '../../models/pc-preset-libraries';
import { pcLibrariesApi } from '../../state/pc-libraries-api';
import { Field } from '../editor/Fields';

interface Props {
  kind: PcLibraryKind;
  document: PcConfig;
  onChange: (document: PcConfig) => void;
}
export function PcPresetLibrary({ kind, document, onChange }: Props) {
  const storageKey = `benchmark-pc-library-${kind}`;
  const label = kind === 'hardware' ? 'PC configuration' : 'Visual';
  const [initial] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? 'null') as {
        opened: PcPresetSummary | null;
        name: string;
        saved: string;
      } | null;
    } catch {
      return null;
    }
  });
  const [opened, setOpened] = useState<PcPresetSummary | null>(initial?.opened ?? null);
  const [name, setName] = useState(initial?.name ?? 'My visual preset');
  const [saved, setSaved] = useState(initial?.saved ?? '');
  const [presets, setPresets] = useState<PcPresetSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const payload = kind === 'hardware' ? hardwarePreset(document) : visualPreset(document, name);
  const [baseline] = useState(() => JSON.stringify(payload));
  const valid = (kind === 'hardware' ? pcHardwareSchema : pcVisualSchema).safeParse(
    payload,
  ).success;
  const dirty = JSON.stringify(payload) !== (saved || baseline);

  useEffect(() => {
    let active = true;
    void pcLibrariesApi
      .list(kind)
      .then((items) => {
        if (active) setPresets(items);
      })
      .catch((error) => {
        if (active) setMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, [kind]);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ opened, name, saved }));
    } catch {
      /* The full slide draft is also saved by the workspace. */
    }
  }, [storageKey, opened, name, saved]);

  async function open(id: string) {
    if (
      dirty &&
      !window.confirm(`Replace unsaved ${label.toLowerCase()} changes? The other library is kept.`)
    )
      return;
    setBusy(true);
    try {
      if (!id) {
        const defaults = freshPcConfig();
        if (kind === 'hardware') onChange(applyHardware(document, hardwarePreset(defaults)));
        else {
          onChange(applyVisual(document, visualPreset(defaults, 'My visual preset')));
          setName('My visual preset');
        }
        setOpened(null);
        setSaved('');
        setMessage(`New ${label.toLowerCase()} draft.`);
        return;
      }
      const preset = await pcLibrariesApi.get(kind, id);
      if (kind === 'hardware')
        onChange(applyHardware(document, pcHardwareSchema.parse(preset.document)));
      else {
        const visual = pcVisualSchema.parse(preset.document);
        onChange(applyVisual(document, visual));
        setName(visual.name);
      }
      setOpened(preset);
      // Re-project after applying: visual palettes may contain fewer colors than the current PC.
      const applied =
        kind === 'hardware'
          ? hardwarePreset(applyHardware(document, pcHardwareSchema.parse(preset.document)))
          : visualPreset(applyVisual(document, pcVisualSchema.parse(preset.document)), preset.name);
      setSaved(JSON.stringify(applied));
      setMessage(
        `${label} opened. ${kind === 'hardware' ? 'Current design kept.' : 'Current hardware kept.'}`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not open preset.');
    } finally {
      setBusy(false);
    }
  }
  async function save(asCopy: boolean) {
    if (!valid) return;
    setBusy(true);
    try {
      const result = await pcLibrariesApi.save(
        kind,
        payload,
        !asCopy && opened ? opened : undefined,
      );
      setOpened(result);
      setSaved(JSON.stringify(payload));
      setMessage(`${label} preset saved in the cloud.`);
      setPresets(await pcLibrariesApi.list(kind));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save preset.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="pc-preset-library">
      <h3>{label} presets</h3>
      <p>
        {kind === 'hardware'
          ? 'Components, models, specifications, order and visibility.'
          : 'Layout, slide text, fonts, colors and animation.'}
      </p>
      <Field label={`Saved ${label.toLowerCase()} preset`}>
        <select
          value={opened?.id ?? ''}
          disabled={busy}
          onChange={(event) => void open(event.target.value)}
        >
          <option value="">New preset</option>
          {presets.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.name}
            </option>
          ))}
          {opened && !presets.some((preset) => preset.id === opened.id) && (
            <option value={opened.id}>{opened.name}</option>
          )}
        </select>
      </Field>
      <Field label={`${label} preset name`}>
        <input
          value={kind === 'hardware' ? document.name : name}
          maxLength={160}
          onChange={(event) =>
            kind === 'hardware'
              ? onChange({ ...document, name: event.target.value })
              : setName(event.target.value)
          }
        />
      </Field>
      <div className="pc-actions">
        <button className="primary" disabled={!valid || busy} onClick={() => void save(false)}>
          {opened ? `Save ${label.toLowerCase()} changes` : `Save ${label.toLowerCase()} preset`}
        </button>
        {opened && (
          <button disabled={!valid || busy} onClick={() => void save(true)}>
            Save as new {label.toLowerCase()} preset
          </button>
        )}
        <button disabled={busy} onClick={() => void open('')}>
          New {label.toLowerCase()}
        </button>
        <button
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void pcLibrariesApi
              .list(kind)
              .then(setPresets)
              .catch((error) => setMessage(error.message))
              .finally(() => setBusy(false));
          }}
        >
          Refresh {label.toLowerCase()} presets
        </button>
      </div>
      <p className="pc-save-state">
        {!opened
          ? 'Not saved to the cloud'
          : dirty
            ? 'Cloud save required'
            : 'Cloud preset is up to date'}
      </p>
      <p role="status">{message}</p>
    </section>
  );
}
