import type { JSX } from 'react'
import { Icon } from '../../app/components/Icon'
import { LogoMark } from '../../app/components/LogoMark'
import { AppButton, EmptyState, Panel, StatusChip } from '../../app/components/ui'
import type { WorkspaceView } from '../../app/navigation'
import { useProjectStoreState } from '../../store/useProjectStore'
import { useSchemaEditorState } from '../../store/useSchemaEditor'

function formatTimestamp(value: string | null): string {
  if (!value) {
    return 'Not saved yet'
  }
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return value
  }
  return parsed.toLocaleString()
}

export function HomeDashboard({
  onNavigate,
  onNewProject,
}: {
  onNavigate: (view: WorkspaceView) => void
  onNewProject: () => void
}): JSX.Element {
  const editor = useSchemaEditorState()
  const projects = useProjectStoreState()
  const entities = editor.schema.entities ?? []
  const relationships = editor.schema.relationships ?? []
  const attributeCount =
    entities.reduce((total, entity) => total + (entity.attributes?.length ?? 0), 0) +
    relationships.reduce((total, relationship) => total + (relationship.attributes?.length ?? 0), 0)
  const errorCount = editor.validation?.errorCount ?? 0
  const warningCount = editor.validation?.warningCount ?? 0
  const validationTone = !editor.validation
    ? 'neutral'
    : errorCount > 0
      ? 'error'
      : warningCount > 0
        ? 'warning'
        : 'success'
  const validationLabel = !editor.validation
    ? 'Not validated'
    : errorCount > 0
      ? `${errorCount} error${errorCount === 1 ? '' : 's'}`
      : warningCount > 0
        ? `${warningCount} warning${warningCount === 1 ? '' : 's'}`
        : 'Valid schema'
  const recentProjects = projects.projects.slice(0, 4)

  return (
    <section aria-label="Relatix home" className="page home-page">
      <header className="page__header">
        <div className="page__title">
          <p className="eyebrow">Offline schema workspace</p>
          <h2>Welcome back</h2>
          <p>
            Build precise Chen ER diagrams, validate them locally, and export editable vector output
            without a network connection.
          </p>
        </div>
        <div className="page__actions">
          <AppButton icon="plus" onClick={onNewProject} variant="primary">
            Start blank project
          </AppButton>
          <AppButton icon="wizard" onClick={() => onNavigate('wizard')}>
            Open guided wizard
          </AppButton>
        </div>
      </header>

      <div className="home-page__hero">
        <div className="home-page__hero-copy">
          <div className="home-page__hero-brand">
            <LogoMark size={44} variant="symbol" />
            <StatusChip tone="accent">Current workspace</StatusChip>
          </div>
          <h3>{editor.name || 'Untitled project'}</h3>
          <p>
            {editor.description ||
              'Your canonical schema, layout, validation state, and exports stay in sync.'}
          </p>
          <div className="home-page__hero-actions">
            <AppButton icon="diagram" onClick={() => onNavigate('diagram')} variant="primary">
              Open diagram
            </AppButton>
            <AppButton icon="attributes" onClick={() => onNavigate('manual')}>
              Continue editing
            </AppButton>
          </div>
        </div>
        <div className="home-page__metrics">
          <div>
            <strong>{entities.length}</strong>
            <span>Entities</span>
          </div>
          <div>
            <strong>{relationships.length}</strong>
            <span>Relationships</span>
          </div>
          <div>
            <strong>{attributeCount}</strong>
            <span>Attributes</span>
          </div>
        </div>
      </div>

      <div className="page__grid">
        <Panel
          description="State of the active schema and its last persistence result."
          title="Workspace status"
        >
          <div className="home-page__status-grid">
            <div>
              <span>Validation</span>
              <StatusChip tone={validationTone}>{validationLabel}</StatusChip>
            </div>
            <div>
              <span>Save state</span>
              <strong>{editor.dirty ? 'Unsaved changes' : editor.saveStatus}</strong>
            </div>
            <div>
              <span>Last saved</span>
              <strong>{formatTimestamp(editor.lastSavedAt)}</strong>
            </div>
            <div>
              <span>Autosave</span>
              <strong>{editor.autosaveEnabled ? editor.autosaveStatus : 'Off'}</strong>
            </div>
          </div>
          {editor.issues.length > 0 ? (
            <ul className="home-page__issue-list">
              {editor.issues.slice(0, 3).map((issue, index) => (
                <li key={`${issue.code}-${index}`}>
                  <Icon name={issue.severity === 'error' ? 'warning' : 'info'} size={14} />
                  <span>{issue.message}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </Panel>

        <Panel
          actions={
            <AppButton icon="chevron-right" onClick={() => onNavigate('projects')} size="sm">
              Browse all
            </AppButton>
          }
          description="Saved projects on this device."
          title="Recent projects"
        >
          {recentProjects.length === 0 ? (
            <EmptyState
              description="No saved projects yet. Start a blank schema or use the guided wizard to create one."
              icon="folder"
              title="Your library is empty"
            />
          ) : (
            <ul className="home-page__project-list">
              {recentProjects.map((project) => (
                <li key={project.id}>
                  <span className="home-page__project-icon">
                    <Icon name="folder" size={16} />
                  </span>
                  <span className="home-page__project-copy">
                    <strong>{project.name}</strong>
                    <small>
                      Revision {project.revision} · {formatTimestamp(project.updatedAt)}
                    </small>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          className="home-page__methods"
          description="Both methods produce the same canonical schema."
          title="Choose your method"
        >
          <button className="home-page__method" onClick={() => onNavigate('wizard')} type="button">
            <span className="home-page__method-icon">
              <Icon name="wizard" size={20} />
            </span>
            <span>
              <strong>Guided wizard</strong>
              <small>Step through entities, attributes, and relationships.</small>
            </span>
            <Icon name="chevron-right" size={16} />
          </button>
          <button className="home-page__method" onClick={() => onNavigate('manual')} type="button">
            <span className="home-page__method-icon">
              <Icon name="attributes" size={20} />
            </span>
            <span>
              <strong>Manual builder</strong>
              <small>Edit the schema directly with full control.</small>
            </span>
            <Icon name="chevron-right" size={16} />
          </button>
        </Panel>
      </div>
    </section>
  )
}
