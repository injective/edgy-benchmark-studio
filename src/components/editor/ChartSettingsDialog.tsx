import { useEffect, useRef, useState } from 'react';
import type { Project } from '../../models/project';
import { BenchmarkChart } from '../chart/BenchmarkChart';
import { ChartSettings, type ChartSettingsSection } from './ChartSettings';
import './chart-settings-dialog.css';

const sections: Array<{ id: ChartSettingsSection; label: string; detail: string }> = [
  { id: 'composition', label: 'Composition', detail: 'Layout, metrics & canvas' },
  { id: 'appearance', label: 'Appearance', detail: 'Fonts, colors & precision' },
  { id: 'motion', label: 'Motion', detail: 'Animation & timing' },
];

interface Props {
  project: Project;
  onChange: (update: Partial<Project['settings']>) => void;
  onClose: () => void;
}

export function ChartSettingsDialog({ project, onChange, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [section, setSection] = useState<ChartSettingsSection>('composition');
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = dialog.current!;
    const opener = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element.showModal();
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
      opener?.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="chart-settings-dialog"
      aria-labelledby="chart-settings-title"
      aria-describedby="chart-settings-description"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="chart-settings-shell">
        <header className="chart-settings-header">
          <div>
            <p className="chart-settings-eyebrow">MAKE IT YOURS / DESIGN STUDIO</p>
            <h2 id="chart-settings-title">Chart settings</h2>
            <p id="chart-settings-description">
              Fine-tune your chart. Changes appear in the preview immediately.
            </p>
          </div>
          <button
            type="button"
            className="chart-settings-close"
            aria-label="Close chart settings"
            onClick={onClose}
          >
            ×
          </button>
        </header>
        <div className="chart-settings-layout">
          <nav className="chart-settings-navigation" aria-label="Chart settings categories">
            {sections.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={section === item.id}
                onClick={() => {
                  setSection(item.id);
                  if (content.current) content.current.scrollTop = 0;
                }}
              >
                <span className="chart-settings-number">0{index + 1}</span>
                <span>
                  <strong>{item.label}</strong>
                  <small>{item.detail}</small>
                </span>
              </button>
            ))}
          </nav>
          <div className="chart-settings-content" ref={content}>
            <ChartSettings
              section={section}
              testMode={project.benchmark.testMode}
              settings={project.settings}
              onChange={onChange}
            />
          </div>
          <aside className="chart-settings-preview">
            <div className="chart-settings-preview-heading">
              <span className="live-dot" /> LIVE PREVIEW
            </div>
            <div
              className={`chart-settings-preview-canvas ${project.settings.aspectRatio === '9:16' ? 'is-portrait' : ''}`}
              aria-hidden="true"
            >
              <BenchmarkChart
                project={project}
                style={{ display: 'block', width: '100%', height: 'auto' }}
              />
            </div>
            <p>
              {project.benchmark.game || 'Your benchmark'}
              <span>Preview, PNG and video share these settings.</span>
            </p>
          </aside>
        </div>
        <footer className="chart-settings-footer">
          <span>Changes apply live. Close this window to continue editing or export.</span>
          <button type="button" className="primary" onClick={onClose}>
            Done
          </button>
        </footer>
      </div>
    </dialog>
  );
}
