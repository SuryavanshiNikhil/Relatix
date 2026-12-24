import { useRef, useState, type JSX } from 'react'
import { Icon } from '../../app/components/Icon'
import { Modal } from '../../app/components/Modal'
import { AppButton, EmptyState, Panel, StatusChip } from '../../app/components/ui'
import type { ImportPreparation } from '../../services/projectImportService'
import { FileService } from '../../services/fileService'
import { ProjectImportService } from '../../services/projectImportService'
import { projectStore } from '../../store/projectStore'
import { toastStore } from '../../store/toastStore'
import { useProjectStoreState } from '../../store/useProjectStore'
import type { ProjectSummary } from '../../../preload/types'

export interface DeleteProjectResult {
  ok: boolean
  message?: string
}

interface ImportError {
  code: string
  message: string
}

interface ImportSuccess {
  projectId: string
  projectName: string
  warning: string | null
  renamed: boolean
}

const fileService = new FileService()
const importService = new ProjectImportService()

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
  const [importBusy, setImportBusy] = useState(false)
  const [importError, setImportError] = useState<ImportError | null>(null)
  const [duplicateImport, setDuplicateImport] = useState<(ImportPreparation & { ok: true }) | null>(
    null,
  )
  const [importSuccess, setImportSuccess] = useState<ImportSuccess | null>(null)
  const cancelDeleteRef = useRef<HTMLButtonElement>(null)
  const cancelImportErrorRef = useRef<HTMLButtonElement>(null)
  const cancelDuplicateRef = useRef<HTMLButtonElement>(null)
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

  const commitImport = async (preparation: ImportPreparation, name: string): Promise<void> => {
    if (!preparation.ok) {
      return
    }
    const result = await importService.commit(
      preparation.parsed,
      name,
      preparation.parsed.layoutFallbackReason,
    )
    if (!result.ok) {
      setImportError({ code: result.code, message: result.message })
      return
    }
    setDuplicateImport(null)
    setImportSuccess({
      projectId: result.project.id,
      projectName: result.project.name,
      warning: result.layoutFallbackReason,
      renamed: result.renamed,
    })
    toastStore.push('success', 'Project imported', result.project.name)
    if (result.layoutFallbackReason) {
      toastStore.push('warning', 'Diagram layout regenerated', result.layoutFallbackReason)
    }
    onRefresh()
  }

  const processImportText = async (text: string): Promise<void> => {
    await projectStore.list()
    const preparation = importService.prepare(text, projectStore.getState().projects)
    if (!preparation.ok) {
      setImportError({ code: preparation.code, message: preparation.message })
      return
    }
    if (preparation.conflict.identityMatch || preparation.conflict.nameMatch) {
      setDuplicateImport({ ...preparation, ok: true })
      return
    }
    await commitImport(preparation, preparation.parsed.name)
  }

  const startImport = async () => {
    if (importBusy) {
      return
    }
    setImportBusy(true)
    setImportError(null)
    setImportSuccess(null)
    try {
      const response = await fileService.openJson()
      if (!response.ok) {
        setImportError({ code: response.error.code, message: response.error.message })
        return
      }
      if (response.data.canceled || response.data.text === undefined) {
        return
      }
      await processImportText(response.data.text)
    } finally {
      setImportBusy(false)
    }
  }

  const confirmDuplicateImport = async () => {
    if (!duplicateImport || importBusy) {
      return
    }
    setImportBusy(true)
    try {
      await commitImport(duplicateImport, duplicateImport.proposedName)
    } finally {
      setImportBusy(false)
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
            aria-label="Import project"
            disabled={importBusy}
            icon="upload"
            onClick={() => void startImport()}
            size="sm"
          >
            {importBusy ? 'Importing…' : 'Import project'}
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

      {importSuccess ? (
        <div className="projects-page__import-success" role="status">
          <Icon name="check" size={16} />
          <div>
            <strong>Imported “{importSuccess.projectName}”</strong>
            {importSuccess.renamed ? (
              <p>The name was adjusted to avoid a conflict with an existing project.</p>
            ) : null}
            {importSuccess.warning ? <p>{importSuccess.warning}</p> : null}
          </div>
          <AppButton
            aria-label={`Open imported ${importSuccess.projectName}`}
            icon="chevron-right"
            onClick={() => onOpenProject(importSuccess.projectId)}
            size="sm"
          >
            Open imported project
          </AppButton>
          <button type="button" onClick={() => setImportSuccess(null)}>
            Dismiss
          </button>
        </div>
      ) : null}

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

      {duplicateImport && duplicateImport.ok ? (
        <Modal
          actions={
            <>
              <AppButton
                aria-label="Import as a new copy"
                disabled={importBusy}
                icon="upload"
                onClick={() => void confirmDuplicateImport()}
                variant="primary"
              >
                {importBusy ? 'Importing…' : 'Import as a new copy'}
              </AppButton>
              <button
                ref={cancelDuplicateRef}
                type="button"
                disabled={importBusy}
                onClick={() => setDuplicateImport(null)}
              >
                Cancel
              </button>
            </>
          }
          description={
            <>
              {duplicateImport.conflict.identityMatch
                ? `A saved project with the same exported identity (“${duplicateImport.conflict.identityMatch.name}”) already exists.`
                : `A saved project named “${duplicateImport.conflict.nameMatch?.name}” already exists.`}{' '}
              Existing projects are never overwritten. A new project will be created as{' '}
              <strong>“{duplicateImport.proposedName}”</strong> with its own project ID; all
              internal entity, attribute, relationship, and diagram references are preserved.
            </>
          }
          initialFocusRef={cancelDuplicateRef}
          onClose={() => {
            if (!importBusy) {
              setDuplicateImport(null)
            }
          }}
          open
          title="Import a duplicate project?"
        >
          {duplicateImport.parsed.layoutFallbackReason ? (
            <p>{duplicateImport.parsed.layoutFallbackReason}</p>
          ) : null}
        </Modal>
      ) : null}

      {importError ? (
        <Modal
          actions={
            <button ref={cancelImportErrorRef} type="button" onClick={() => setImportError(null)}>
              Close
            </button>
          }
          description={`${importError.code}: ${importError.message}`}
          error={importError.message}
          initialFocusRef={cancelImportErrorRef}
          onClose={() => setImportError(null)}
          open
          role="alertdialog"
          title="Import failed"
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
