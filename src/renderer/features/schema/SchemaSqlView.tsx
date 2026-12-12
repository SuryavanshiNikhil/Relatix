import { useState, type JSX } from 'react'
import { Icon } from '../../app/components/Icon'
import { AppButton, Panel, StatusChip } from '../../app/components/ui'
import { SqlService, type SqlGenerationResult } from '../../services/sqlService'
import { schemaEditorStore } from '../../store/schemaEditorStore'
import { useSchemaEditorState } from '../../store/useSchemaEditor'
import { SchemaIssueList } from './SchemaIssueList'

const sqlService = new SqlService()

type OutputTab = 'schema' | 'sql'

interface OutputStatus {
  kind: 'idle' | 'success' | 'error'
  message: string
}

const IDLE_STATUS: OutputStatus = { kind: 'idle', message: '' }

function formatErrorDetails(details: unknown): string {
  if (!details || typeof details !== 'object') {
    return ''
  }
  const record = details as Record<string, unknown>
  const errors = Array.isArray(record.errors) ? record.errors : null
  if (!errors || errors.length === 0) {
    return ''
  }
  const parts = errors
    .slice(0, 3)
    .map((entry) => {
      if (!entry || typeof entry !== 'object') {
        return null
      }
      const item = entry as Record<string, unknown>
      const loc = Array.isArray(item.loc)
        ? item.loc.filter((v) => typeof v === 'string').join('.')
        : ''
      const msg = typeof item.msg === 'string' ? item.msg : ''
      if (loc && msg) return `${loc}: ${msg}`
      return msg || null
    })
    .filter((value): value is string => Boolean(value))
  if (parts.length === 0) {
    return ''
  }
  const suffix = errors.length > 3 ? ` (+${errors.length - 3} more)` : ''
  return ` — ${parts.join('; ')}${suffix}`
}

export function SchemaSqlView(): JSX.Element {
  const editor = useSchemaEditorState()
  const [activeTab, setActiveTab] = useState<OutputTab>('sql')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<SqlGenerationResult | null>(null)
  const [status, setStatus] = useState<OutputStatus>(IDLE_STATUS)
  const schemaJson = JSON.stringify(editor.schema, null, 2)
  const [lastSchemaJson, setLastSchemaJson] = useState(schemaJson)
  const errorCount = editor.validation?.errorCount ?? 0
  const warningCount = editor.validation?.warningCount ?? 0
  const entities = editor.schema.entities ?? []
  const relationships = editor.schema.relationships ?? []

  if (schemaJson !== lastSchemaJson) {
    setLastSchemaJson(schemaJson)
    setResult(null)
    setStatus(IDLE_STATUS)
  }

  const generate = async () => {
    if (busy || errorCount > 0) {
      return
    }
    const requestedSchema = editor.schema
    const requestedSchemaJson = JSON.stringify(requestedSchema)
    setBusy(true)
    setStatus(IDLE_STATUS)
    try {
      const response = await sqlService.generate(requestedSchema)
      if (JSON.stringify(schemaEditorStore.getState().schema) !== requestedSchemaJson) {
        return
      }
      if (!response.ok) {
        setResult(null)
        const details = formatErrorDetails((response.error as { details?: unknown }).details)
        setStatus({
          kind: 'error',
          message: `${response.error.code}: ${response.error.message}${details}`,
        })
        return
      }
      setResult(response.data)
      setStatus({ kind: 'success', message: 'SQLite schema generated from the validated schema.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="SQL and schema" className="page sql-page">
      <header className="page__header">
        <div className="page__title">
          <p className="eyebrow">Deterministic output</p>
          <h2>SQL &amp; schema</h2>
          <p>
            Generate SQLite from the same canonical schema used by the diagram, validation, and
            exports.
          </p>
        </div>
        <div className="page__actions">
          <AppButton
            aria-label="Generate SQL"
            disabled={busy || errorCount > 0}
            icon="database"
            onClick={() => void generate()}
            variant="primary"
          >
            {busy ? 'Generating…' : 'Generate SQL'}
          </AppButton>
        </div>
      </header>

      <div className="sql-page__summary">
        <StatusChip tone="accent">{entities.length} entities</StatusChip>
        <StatusChip tone="accent">{relationships.length} relationships</StatusChip>
        <StatusChip tone={errorCount > 0 ? 'error' : 'success'}>
          {errorCount} validation errors
        </StatusChip>
        <StatusChip tone={warningCount > 0 ? 'warning' : 'neutral'}>
          {warningCount} warnings
        </StatusChip>
      </div>

      <Panel
        description="Read-only views of current backend output and canonical input."
        title="Schema output"
      >
        <div aria-label="Schema output tabs" className="sql-page__tabs" role="tablist">
          <button
            aria-controls="sql-page-output"
            aria-selected={activeTab === 'sql'}
            onClick={() => setActiveTab('sql')}
            role="tab"
            type="button"
          >
            <Icon name="database" size={15} />
            Generated SQL
          </button>
          <button
            aria-controls="sql-page-output"
            aria-selected={activeTab === 'schema'}
            onClick={() => setActiveTab('schema')}
            role="tab"
            type="button"
          >
            <Icon name="attributes" size={15} />
            Schema JSON
          </button>
        </div>

        <div
          aria-label={activeTab === 'sql' ? 'Generated SQL output' : 'Canonical schema JSON'}
          className="sql-page__code-panel"
          id="sql-page-output"
          role="tabpanel"
        >
          {activeTab === 'sql' ? (
            result ? (
              <pre>{result.sql}</pre>
            ) : (
              <p className="sql-page__placeholder">
                {errorCount > 0
                  ? 'Fix the validation errors below before generating SQL.'
                  : 'Select Generate SQL to preview the current SQLite schema.'}
              </p>
            )
          ) : (
            <pre>{schemaJson}</pre>
          )}
        </div>

        {status.kind === 'idle' ? null : (
          <p
            className={status.kind === 'error' ? 'sql-page__error' : 'sql-page__success'}
            role={status.kind === 'error' ? 'alert' : 'status'}
          >
            {status.message}
          </p>
        )}

        {result && result.warnings.length > 0 ? (
          <ul className="sql-page__warnings" role="list">
            {result.warnings.map((warning, index) => (
              <li key={`${warning.code}-${index}`}>
                <Icon name="warning" size={14} />
                <span>
                  <strong>{warning.code}</strong> {warning.message}
                  {warning.hint ? (
                    <span className="sql-page__warning-hint">{warning.hint}</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </Panel>

      <div className="sql-page__issues">
        <SchemaIssueList issues={editor.issues} title="Validation issues" />
      </div>
    </section>
  )
}
