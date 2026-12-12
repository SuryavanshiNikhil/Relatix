import type { JSX } from 'react'
import type { ExportOrientation, ExportPageSize } from '../../../preload/types'
import { Icon, type IconName } from '../../app/components/Icon'
import { LogoMark } from '../../app/components/LogoMark'
import { AppButton, Panel, StatusChip } from '../../app/components/ui'
import { isPngScale, type PngScale } from '../../domain/export/pngRasterizer'
import {
  preferencesStore,
  type AccentPreference,
  type PreferencesState,
  type ThemePreference,
} from '../../store/preferencesStore'
import { usePreferences } from '../../store/usePreferences'
import { useProjectStoreState } from '../../store/useProjectStore'
import { useSchemaEditorState } from '../../store/useSchemaEditor'

const THEMES: ReadonlyArray<{ icon: IconName; id: ThemePreference; label: string }> = [
  { id: 'dark', label: 'Dark theme', icon: 'moon' },
  { id: 'light', label: 'Light theme', icon: 'sun' },
]

const ACCENTS: ReadonlyArray<{ id: AccentPreference; label: string; swatch: string }> = [
  { id: 'purple', label: 'Purple accent', swatch: '#8b5cf6' },
  { id: 'blue', label: 'Blue accent', swatch: '#3b82f6' },
  { id: 'green', label: 'Green accent', swatch: '#22c55e' },
  { id: 'cyan', label: 'Cyan accent', swatch: '#06b6d4' },
]

const PAGE_SIZES: ExportPageSize[] = ['A4', 'Letter']
const ORIENTATIONS: ExportOrientation[] = ['landscape', 'portrait']

type ExportContentKey = keyof Pick<
  PreferencesState,
  | 'exportIncludeAttributes'
  | 'exportIncludeCardinality'
  | 'exportIncludeDataTypes'
  | 'exportIncludeKeys'
>

const EXPORT_CONTENT: ReadonlyArray<{
  icon: IconName
  key: ExportContentKey
  label: string
}> = [
  { key: 'exportIncludeAttributes', label: 'Include attributes', icon: 'attributes' },
  { key: 'exportIncludeCardinality', label: 'Include cardinality', icon: 'cardinality' },
  { key: 'exportIncludeDataTypes', label: 'Include data types', icon: 'database' },
  { key: 'exportIncludeKeys', label: 'Include keys', icon: 'check' },
]

export function SettingsView(): JSX.Element {
  const preferences = usePreferences()
  const editor = useSchemaEditorState()
  const projects = useProjectStoreState()
  const errorCount = editor.validation?.errorCount ?? 0

  return (
    <section aria-label="Relatix settings" className="page settings-page">
      <header className="page__header">
        <div className="page__title">
          <p className="eyebrow">Local preferences</p>
          <h2>Settings</h2>
          <p>
            Appearance and output defaults are stored on this device. Nothing is sent over the
            network.
          </p>
        </div>
        <div className="page__actions">
          <AppButton icon="refresh" onClick={() => preferencesStore.reset()}>
            Restore defaults
          </AppButton>
        </div>
      </header>

      <div className="settings-page__grid">
        <Panel description="Choose the application theme and accent color." title="Appearance">
          <div className="settings-page__field">
            <span className="settings-page__field-label">Theme</span>
            <div aria-label="Theme" className="settings-page__segmented" role="group">
              {THEMES.map((theme) => (
                <button
                  aria-label={theme.label}
                  aria-pressed={preferences.theme === theme.id}
                  key={theme.id}
                  onClick={() => preferencesStore.set('theme', theme.id)}
                  type="button"
                >
                  <Icon name={theme.icon} size={16} />
                  {theme.id === 'dark' ? 'Dark' : 'Light'}
                </button>
              ))}
            </div>
          </div>

          <div className="settings-page__field">
            <span className="settings-page__field-label">Accent</span>
            <div aria-label="Accent color" className="settings-page__accents" role="group">
              {ACCENTS.map((accent) => (
                <button
                  aria-label={accent.label}
                  aria-pressed={preferences.accent === accent.id}
                  key={accent.id}
                  onClick={() => preferencesStore.set('accent', accent.id)}
                  title={accent.label}
                  type="button"
                >
                  <span className="settings-page__swatch" style={{ background: accent.swatch }} />
                  {accent.id}
                </button>
              ))}
            </div>
          </div>
        </Panel>

        <Panel description="Control the live diagram canvas display." title="Diagram">
          <button
            aria-label="Show grid"
            aria-pressed={preferences.showGrid}
            className="settings-page__toggle"
            onClick={() => preferencesStore.set('showGrid', !preferences.showGrid)}
            type="button"
          >
            <span className="settings-page__toggle-copy">
              <Icon name="grid" size={17} />
              <span>
                <strong>Show grid</strong>
                <small>Display the canvas alignment grid.</small>
              </span>
            </span>
            <span aria-hidden="true" className="settings-page__toggle-state">
              {preferences.showGrid ? 'On' : 'Off'}
            </span>
          </button>
          <button
            aria-label="Snap to grid"
            aria-pressed={preferences.snapToGrid}
            className="settings-page__toggle"
            onClick={() => preferencesStore.set('snapToGrid', !preferences.snapToGrid)}
            type="button"
          >
            <span className="settings-page__toggle-copy">
              <Icon name="magnet" size={17} />
              <span>
                <strong>Snap to grid</strong>
                <small>Align dragged elements to 20px increments.</small>
              </span>
            </span>
            <span aria-hidden="true" className="settings-page__toggle-state">
              {preferences.snapToGrid ? 'On' : 'Off'}
            </span>
          </button>
        </Panel>

        <Panel description="Defaults used by the export controls on every view." title="Exports">
          <div className="settings-page__field">
            <span className="settings-page__field-label">Diagram content</span>
            <div aria-label="Diagram content" className="settings-page__segmented" role="group">
              {EXPORT_CONTENT.map((option) => (
                <button
                  aria-label={option.label}
                  aria-pressed={preferences[option.key]}
                  key={option.key}
                  onClick={() => preferencesStore.set(option.key, !preferences[option.key])}
                  title={option.label}
                  type="button"
                >
                  <Icon name={option.icon} size={15} />
                  {option.label.replace('Include ', '')}
                </button>
              ))}
            </div>
          </div>
          <label className="settings-page__field">
            <span className="settings-page__field-label">PNG scale</span>
            <select
              aria-label="PNG scale"
              onChange={(event) => {
                const value = Number(event.target.value)
                if (isPngScale(value)) {
                  preferencesStore.set('pngScale', value as PngScale)
                }
              }}
              value={preferences.pngScale}
            >
              <option value={1}>1x</option>
              <option value={2}>2x</option>
              <option value={3}>3x</option>
            </select>
          </label>
          <label className="settings-page__field">
            <span className="settings-page__field-label">PDF page size</span>
            <select
              aria-label="PDF page size"
              onChange={(event) =>
                preferencesStore.set('pdfPageSize', event.target.value as ExportPageSize)
              }
              value={preferences.pdfPageSize}
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
          <label className="settings-page__field">
            <span className="settings-page__field-label">PDF orientation</span>
            <select
              aria-label="PDF orientation"
              onChange={(event) =>
                preferencesStore.set('pdfOrientation', event.target.value as ExportOrientation)
              }
              value={preferences.pdfOrientation}
            >
              {ORIENTATIONS.map((orientation) => (
                <option key={orientation} value={orientation}>
                  {orientation === 'landscape' ? 'Landscape' : 'Portrait'}
                </option>
              ))}
            </select>
          </label>
        </Panel>

        <Panel description="Read-only information about the current workspace." title="Workspace">
          <div className="settings-page__facts">
            <div>
              <span>Current project</span>
              <strong>{editor.name || 'Untitled project'}</strong>
            </div>
            <div>
              <span>Saved projects</span>
              <strong>{projects.projects.length}</strong>
            </div>
            <div>
              <span>Validation</span>
              <StatusChip tone={errorCount > 0 ? 'error' : 'success'}>
                {errorCount > 0 ? `${errorCount} errors` : 'No errors'}
              </StatusChip>
            </div>
            <div>
              <span>Storage</span>
              <strong>Local device</strong>
            </div>
          </div>
        </Panel>

        <Panel
          description="Offline, rule-based Chen ER diagram generator for Windows."
          title="About Relatix"
        >
          <div className="settings-page__about">
            <LogoMark size={34} variant="primary" />
            <div className="settings-page__about-copy">
              <strong>Relatix 0.1.0</strong>
              <span>
                Deterministic Chen ER diagrams, validation, SQLite schema output, and editable
                exports.
              </span>
              <span className="settings-page__about-meta">
                Local rules · Local data · No AI diagram generation
              </span>
            </div>
          </div>
        </Panel>
      </div>
    </section>
  )
}
