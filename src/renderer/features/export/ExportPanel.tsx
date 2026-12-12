import { useState, type JSX } from 'react'
import { Icon, type IconName } from '../../app/components/Icon'
import { AppButton, Panel, StatusChip } from '../../app/components/ui'
import { isPngScale } from '../../domain/export/pngRasterizer'
import type { ChenSvgOptions } from '../../domain/layout/serializeChenSvg'
import { ExportService, type ExportFormat, type ExportOutcome } from '../../services/exportService'
import { preferencesStore, type PreferencesState } from '../../store/preferencesStore'
import { toastStore } from '../../store/toastStore'
import { usePreferences } from '../../store/usePreferences'
import { useSchemaEditorState } from '../../store/useSchemaEditor'
import { schemaEditorStore } from '../../store/schemaEditorStore'

const exportService = new ExportService()

export type ExportPanelVariant = 'compact' | 'workspace'

export interface ExportPanelProps {
  variant?: ExportPanelVariant
}

interface ExportStatus {
  kind: 'idle' | 'success' | 'error'
  message: string
}

const IDLE_STATUS: ExportStatus = { kind: 'idle', message: '' }

const OUTPUT_OPTIONS: ReadonlyArray<{
  key: keyof Pick<
    PreferencesState,
    | 'exportIncludeAttributes'
    | 'exportIncludeCardinality'
    | 'exportIncludeDataTypes'
    | 'exportIncludeKeys'
  >
  label: string
  icon: IconName
  description: string
}> = [
  {
    key: 'exportIncludeAttributes',
    label: 'Include attributes',
    icon: 'attributes',
    description: 'Draw attribute ellipses and their connectors.',
  },
  {
    key: 'exportIncludeCardinality',
    label: 'Include cardinality',
    icon: 'cardinality',
    description: 'Draw 1 and M labels beside relationship endpoints.',
  },
  {
    key: 'exportIncludeDataTypes',
    label: 'Include data types',
    icon: 'database',
    description: 'Show each attribute’s SQLite affinity inside its ellipse.',
  },
  {
    key: 'exportIncludeKeys',
    label: 'Include keys',
    icon: 'check',
    description: 'Underline primary and partial keys using Chen notation.',
  },
]

function statusFromOutcome(outcome: ExportOutcome): ExportStatus {
  if (outcome.canceled) {
    return { kind: 'success', message: 'Export canceled.' }
  }
  if (outcome.ok) {
    return { kind: 'success', message: `Saved ${outcome.filePath ?? 'export'}.` }
  }
  const issueSuffix =
    outcome.issues && outcome.issues.length > 0
      ? ` ${outcome.issues.length} validation issue${outcome.issues.length === 1 ? '' : 's'} remain.`
      : ''
  return {
    kind: 'error',
    message: `${outcome.code ?? 'EXPORT_FAILED'}: ${outcome.message ?? 'Export failed.'}${issueSuffix}`,
  }
}

function diagramOptionsFromPreferences(preferences: PreferencesState): ChenSvgOptions {
  return {
    includeAttributes: preferences.exportIncludeAttributes,
    includeCardinality: preferences.exportIncludeCardinality,
    includeDataTypes: preferences.exportIncludeDataTypes,
    includeKeys: preferences.exportIncludeKeys,
  }
}

function FormatCard({
  busy,
  description,
  icon,
  onExport,
  title,
}: {
  busy: boolean
  description: string
  icon: IconName
  onExport: () => void
  title: string
}): JSX.Element {
  return (
    <article className="export-page__format">
      <span className="export-page__format-icon">
        <Icon name={icon} size={20} />
      </span>
      <div className="export-page__format-copy">
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      <AppButton disabled={busy} icon="download" onClick={onExport} variant="primary">
        Export {title}
      </AppButton>
    </article>
  )
}

export function ExportPanel({ variant = 'compact' }: ExportPanelProps): JSX.Element {
  const preferences = usePreferences()
  const editor = useSchemaEditorState()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<ExportStatus>(IDLE_STATUS)

  const run = async (format: ExportFormat) => {
    if (busy) {
      return
    }
    setBusy(true)
    setStatus(IDLE_STATUS)
    try {
      const current = schemaEditorStore.getState()
      const outcome = await exportService.export(
        {
          format,
          pngScale: format === 'png' ? preferences.pngScale : undefined,
          pdfPageSize: format === 'pdf' ? preferences.pdfPageSize : undefined,
          pdfOrientation: format === 'pdf' ? preferences.pdfOrientation : undefined,
          diagramOptions:
            format === 'svg' || format === 'png' || format === 'pdf'
              ? diagramOptionsFromPreferences(preferences)
              : undefined,
        },
        {
          project: current.project,
          projectName: current.name,
          schema: current.schema,
          layout: current.layout,
          validation: current.validation,
        },
      )
      setStatus(statusFromOutcome(outcome))
      if (!outcome.canceled) {
        if (outcome.ok) {
          toastStore.push(
            'success',
            'Export complete',
            outcome.filePath ? `Saved ${outcome.filePath}.` : undefined,
          )
        } else {
          toastStore.push(
            'error',
            'Export failed',
            `${outcome.code ?? 'EXPORT_FAILED'}: ${outcome.message ?? 'Export failed.'}`,
          )
        }
      }
    } finally {
      setBusy(false)
    }
  }

  const statusMarkup =
    status.kind === 'idle' ? null : (
      <p
        role={status.kind === 'error' ? 'alert' : 'status'}
        className={status.kind === 'error' ? 'error-text' : 'builder-hint'}
        data-testid="export-status"
      >
        {status.message}
      </p>
    )

  if (variant === 'workspace') {
    const errorCount = editor.validation?.errorCount ?? 0
    return (
      <section aria-label="Export workspace" className="page export-page">
        <header className="page__header">
          <div className="page__title">
            <p className="eyebrow">Output studio</p>
            <h2>Export</h2>
            <p>
              Produce standalone diagram files, a portable project document, or validated SQLite DDL
              from the current schema and layout.
            </p>
          </div>
          <div className="page__actions">
            <StatusChip tone="accent">Black &amp; white vector output</StatusChip>
          </div>
        </header>

        <div className="export-page__grid">
          <Panel
            description="These options are applied to SVG, PNG, and PDF exports."
            title="Diagram content"
          >
            <div className="export-page__options">
              {OUTPUT_OPTIONS.map((option) => (
                <button
                  aria-label={option.label}
                  aria-pressed={preferences[option.key]}
                  className="export-page__option"
                  key={option.key}
                  onClick={() => preferencesStore.set(option.key, !preferences[option.key])}
                  type="button"
                >
                  <span className="export-page__option-copy">
                    <Icon name={option.icon} size={17} />
                    <span>
                      <strong>{option.label}</strong>
                      <small>{option.description}</small>
                    </span>
                  </span>
                  <span aria-hidden="true" className="export-page__option-state">
                    {preferences[option.key] ? 'On' : 'Off'}
                  </span>
                </button>
              ))}
            </div>
            <p className="builder-hint">
              Generated exports are always black on white. These controls change which canonical
              diagram details are drawn, not the export palette.
            </p>
          </Panel>

          <Panel
            description="Vector-first diagram formats for documents and presentations."
            title="Visual formats"
          >
            <div className="export-page__formats">
              <FormatCard
                busy={busy}
                description="Editable, self-contained SVG — the primary diagram export."
                icon="diagram"
                onExport={() => void run('svg')}
                title="SVG"
              />
              <FormatCard
                busy={busy}
                description={`Raster image at ${preferences.pngScale}x with a white background.`}
                icon="download"
                onExport={() => void run('png')}
                title="PNG"
              />
              <FormatCard
                busy={busy}
                description={`${preferences.pdfPageSize} ${preferences.pdfOrientation} vector print surface.`}
                icon="database"
                onExport={() => void run('pdf')}
                title="PDF"
              />
            </div>
            <div className="export-page__settings">
              <label>
                PNG scale
                <select
                  aria-label="PNG scale"
                  onChange={(event) => {
                    const value = Number(event.target.value)
                    if (isPngScale(value)) {
                      preferencesStore.set('pngScale', value)
                    }
                  }}
                  value={preferences.pngScale}
                >
                  <option value={1}>1x</option>
                  <option value={2}>2x</option>
                  <option value={3}>3x</option>
                </select>
              </label>
              <label>
                PDF page
                <select
                  aria-label="PDF page size"
                  onChange={(event) =>
                    preferencesStore.set('pdfPageSize', event.target.value as 'A4' | 'Letter')
                  }
                  value={preferences.pdfPageSize}
                >
                  <option value="A4">A4</option>
                  <option value="Letter">Letter</option>
                </select>
              </label>
              <label>
                PDF orientation
                <select
                  aria-label="PDF orientation"
                  onChange={(event) =>
                    preferencesStore.set(
                      'pdfOrientation',
                      event.target.value as 'landscape' | 'portrait',
                    )
                  }
                  value={preferences.pdfOrientation}
                >
                  <option value="landscape">Landscape</option>
                  <option value="portrait">Portrait</option>
                </select>
              </label>
            </div>
          </Panel>

          <Panel description="Data outputs use the canonical schema directly." title="Data formats">
            <div className="export-page__formats">
              <FormatCard
                busy={busy}
                description="Project JSON containing versioned schema and layout."
                icon="folder"
                onExport={() => void run('json')}
                title="JSON"
              />
              <FormatCard
                busy={busy}
                description={
                  errorCount > 0
                    ? 'SQL is blocked until schema validation errors are fixed.'
                    : 'Deterministic SQLite DDL with constraints and warnings.'
                }
                icon="database"
                onExport={() => void run('sql')}
                title="SQL"
              />
            </div>
          </Panel>

          <Panel
            description="Read-only snapshot of the document being exported."
            title="Current document"
          >
            <div className="export-page__facts">
              <div>
                <span>Project</span>
                <strong>{editor.name || 'Untitled project'}</strong>
              </div>
              <div>
                <span>Entities</span>
                <strong>{editor.schema.entities?.length ?? 0}</strong>
              </div>
              <div>
                <span>Relationships</span>
                <strong>{editor.schema.relationships?.length ?? 0}</strong>
              </div>
              <div>
                <span>Validation</span>
                <StatusChip tone={errorCount > 0 ? 'error' : 'success'}>
                  {errorCount > 0 ? `${errorCount} errors` : 'Ready'}
                </StatusChip>
              </div>
            </div>
            {statusMarkup}
          </Panel>
        </div>
      </section>
    )
  }

  return (
    <section className="builder-card export-bar" aria-label="Export current diagram">
      <h2>Export</h2>
      <div className="export-controls">
        <button type="button" disabled={busy} onClick={() => void run('svg')}>
          Export SVG
        </button>
        <label>
          PNG scale
          <select
            aria-label="PNG scale"
            value={preferences.pngScale}
            onChange={(event) => {
              const value = Number(event.target.value)
              if (isPngScale(value)) {
                preferencesStore.set('pngScale', value)
              }
            }}
          >
            <option value={1}>1x</option>
            <option value={2}>2x</option>
            <option value={3}>3x</option>
          </select>
        </label>
        <button type="button" disabled={busy} onClick={() => void run('png')}>
          Export PNG
        </button>
        <label>
          PDF page
          <select
            aria-label="PDF page size"
            value={preferences.pdfPageSize}
            onChange={(event) =>
              preferencesStore.set('pdfPageSize', event.target.value as 'A4' | 'Letter')
            }
          >
            <option value="A4">A4</option>
            <option value="Letter">Letter</option>
          </select>
        </label>
        <label>
          PDF orientation
          <select
            aria-label="PDF orientation"
            value={preferences.pdfOrientation}
            onChange={(event) =>
              preferencesStore.set('pdfOrientation', event.target.value as 'landscape' | 'portrait')
            }
          >
            <option value="landscape">Landscape</option>
            <option value="portrait">Portrait</option>
          </select>
        </label>
        <button type="button" disabled={busy} onClick={() => void run('pdf')}>
          Export PDF
        </button>
        <button type="button" disabled={busy} onClick={() => void run('json')}>
          Export JSON
        </button>
        <button type="button" disabled={busy} onClick={() => void run('sql')}>
          Export SQL
        </button>
      </div>
      {statusMarkup}
    </section>
  )
}
