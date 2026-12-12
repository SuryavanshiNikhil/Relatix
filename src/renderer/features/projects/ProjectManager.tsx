import { useRef, useState, type JSX } from 'react'
import { Icon } from '../../app/components/Icon'
import { Modal } from '../../app/components/Modal'
import { AppButton, EmptyState, Panel, StatusChip } from '../../app/components/ui'
import { useProjectStoreState } from '../../store/useProjectStore'
import type { ProjectSummary } from '../../../preload/types'

export interface DeleteProjectResult {
  ok: boolean
  message?: string
}

function formatTimestamp(value: string): string {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return value
  }
  return parsed.toLocaleString()
}

export function ProjectManager({
  currentProjectId,
  onBack,
  onDeleteProject,
  onNewProject,
  onOpenProject,
  onRefresh,
}: {
  currentProjectId: string | null
  onBack: () => void
  onDeleteProject: (projectId: string) => Promise<DeleteProjectResult>
  onNewProject: () => void
  onOpenProject: (projectId: string) => void
  onRefresh: () => void
}): JSX.Element {
  const [query, setQuery] = useState('')
  const [pendingDelete, setPendingDelete] = useState<ProjectSummary | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const cancelDeleteRef = useRef<HTMLButtonElement>(null)
  const projects = useProjectStoreState()
  const normalizedQuery = query.trim().toLowerCase()
  const visibleProjects = projects.projects.filter((project) => {
    if (!normalizedQuery) {
      return true
    }
    return (
      project.name.toLowerCase().includes(normalizedQuery) ||
      project.description.toLowerCase().includes(normalizedQuery)
    )
  })

  const confirmDelete = async () => {
    if (!pendingDelete || deleting) {
      return
    }
    setDeleting(true)
    setDeleteError(null)
    const result = await onDeleteProject(pendingDelete.id)
    setDeleting(false)
    if (result.ok) {
      setPendingDelete(null)
      return
    }
    setDeleteError(
      result.message ?? 'The project could not be deleted. Refresh the list and try again.',
    )
  }

  const cancelDelete = () => {
    if (!deleting) {
      setPendingDelete(null)
      setDeleteError(null)
    }
  }

  return (
    <section aria-label="Saved projects" className="page projects-page">
      <header className="page__header">
        <div className="page__title">
          <p className="eyebrow">Local project library</p>
          <h2>Projects</h2>
          <p>
            Open a saved Relatix project, check its revision details, or start a fresh canonical
            schema.
          </p>
        </div>
        <div className="page__actions">
          <AppButton
            aria-label="Refresh project library"
            icon="refresh"
            onClick={onRefresh}
            size="sm"
          >
            Refresh list
          </AppButton>
          <AppButton
            aria-label="Create a new project"
            icon="plus"
            onClick={onNewProject}
            variant="primary"
          >
            New project
          </AppButton>
        </div>
      </header>

      <div className="projects-page__summary">
        <StatusChip tone="accent">{projects.projects.length} saved</StatusChip>
        <span>
          <Icon name="info" size={14} />
          Projects are stored locally on this device.
        </span>
      </div>

      <Panel
        description="Search and open saved schemas with their saved diagram layout."
        title="Project library"
      >
        <label className="projects-page__search">
          <Icon name="search" size={16} />
          <input
            aria-label="Search projects"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name or description"
            type="search"
            value={query}
          />
        </label>

        {projects.status.kind === 'error' ? (
          <p className="projects-page__error" role="alert">
            Could not load projects: {projects.status.error.message}
          </p>
        ) : null}

        {visibleProjects.length === 0 ? (
          <EmptyState
            actions={
              <AppButton
                aria-label="Create first project"
                icon="plus"
                onClick={onNewProject}
                size="sm"
                variant="primary"
              >
                Create a project
              </AppButton>
            }
            description={
              normalizedQuery
                ? 'No saved projects match this search. Try a different name or description.'
                : 'No saved projects yet. Start a blank schema or use the guided wizard to create one.'
            }
            icon="folder"
            title={normalizedQuery ? 'No matching projects' : 'Your library is empty'}
          />
        ) : (
          <ul className="projects-page__list">
            {visibleProjects.map((project) => {
              const isCurrent = project.id === currentProjectId
              return (
                <li className="projects-page__item" key={project.id}>
                  <span className="projects-page__item-icon">
                    <Icon name="folder" size={19} />
                  </span>
                  <div className="projects-page__item-copy">
                    <div className="projects-page__item-heading">
                      <strong>{project.name}</strong>
                      {isCurrent ? <StatusChip tone="accent">Open now</StatusChip> : null}
                    </div>
                    <p>{project.description || 'No description provided.'}</p>
                    <small>
                      Revision {project.revision} · Updated {formatTimestamp(project.updatedAt)}
                    </small>
                  </div>
                  <div className="projects-page__item-actions">
                    <AppButton
                      aria-label={`Delete ${project.name}`}
                      icon="trash"
                      onClick={() => {
                        setDeleteError(null)
                        setPendingDelete(project)
                      }}
                      size="sm"
                      variant="danger"
                    >
                      Delete
                    </AppButton>
                    <AppButton
                      aria-label={`Open ${project.name}`}
                      icon="chevron-right"
                      onClick={() => onOpenProject(project.id)}
                      size="sm"
                    >
                      Open
                    </AppButton>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Panel>

      {pendingDelete ? (
        <Modal
          actions={
            <>
              <AppButton
                aria-label={`Delete ${pendingDelete.name} permanently`}
                disabled={deleting}
                onClick={() => void confirmDelete()}
                variant="danger"
              >
                {deleting ? 'Deleting…' : 'Delete project'}
              </AppButton>
              <button
                ref={cancelDeleteRef}
                type="button"
                disabled={deleting}
                onClick={cancelDelete}
              >
                Cancel
              </button>
            </>
          }
          danger
          description="This permanently removes the saved project and its diagram layout from this device. If this project is open in the editor, any unsaved changes are discarded. This action cannot be undone."
          error={deleteError}
          initialFocusRef={cancelDeleteRef}
          onClose={cancelDelete}
          open
          role="alertdialog"
          title={`Delete “${pendingDelete.name}”?`}
        />
      ) : null}

      <div className="projects-page__footer">
        <AppButton icon="chevron-left" onClick={onBack}>
          Back to builder
        </AppButton>
      </div>
    </section>
  )
}
