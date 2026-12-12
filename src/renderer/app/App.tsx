import { useCallback, useEffect, useRef, useState, type JSX } from 'react'
import type { components } from '../../shared/api/generated'
import { Modal } from './components/Modal'
import { Sidebar } from './components/Sidebar'
import { TitleBar } from './components/TitleBar'
import { Toasts } from './components/Toasts'
import { NAVIGATION_ITEMS, type WorkspaceView } from './navigation'
import { ShortcutHelp } from './ShortcutHelp'
import { dispatchShortcut } from './shortcuts'
import { ManualBuilder } from '../features/manual/ManualBuilder'
import { DiagramPanel } from '../features/diagram/DiagramPanel'
import { ExportPanel } from '../features/export/ExportPanel'
import { RecoveryPrompt } from '../features/recovery/RecoveryPrompt'
import { HomeDashboard } from '../features/home/HomeDashboard'
import { ModeSelection } from '../features/home/ModeSelection'
import { SplashScreen } from '../features/home/SplashScreen'
import { GuidedWizard } from '../features/wizard/GuidedWizard'
import { ProjectManager, type DeleteProjectResult } from '../features/projects/ProjectManager'
import { SchemaSqlView } from '../features/schema/SchemaSqlView'
import { SettingsView } from '../features/settings/SettingsView'
import { preferencesStore } from '../store/preferencesStore'
import { recoveryStore } from '../store/recoveryStore'
import { schemaEditorStore } from '../store/schemaEditorStore'
import { toastStore } from '../store/toastStore'
import { usePreferences } from '../store/usePreferences'
import { useSchemaEditorState } from '../store/useSchemaEditor'
import { useProjectStoreState } from '../store/useProjectStore'
import { projectStore } from '../store/projectStore'

type HealthPayload = components['schemas']['HealthResponse']
type PendingNavigation = { kind: 'new' } | { kind: 'open'; projectId: string }

type BackendViewState =
  | { kind: 'checking' }
  | { kind: 'connected'; health: HealthPayload }
  | { kind: 'error'; message: string }

type HealthCheckInfo = { checkedAt: string; latencyMs: number }

const HEALTH_CHECK_FEEDBACK_MS = 120
const SPLASH_MIN_MS = 3000

const STAGE_VIEWS = new Set<WorkspaceView>(
  NAVIGATION_ITEMS.filter((item) =>
    [
      'home',
      'new',
      'projects',
      'manual',
      'wizard',
      'diagram',
      'sql',
      'export',
      'settings',
    ].includes(item.view),
  ).map((item) => item.view),
)

export function App(): JSX.Element {
  const [backend, setBackend] = useState<BackendViewState>({ kind: 'checking' })
  const [healthCheck, setHealthCheck] = useState<HealthCheckInfo | null>(null)
  const healthCheckTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const splashMountedAtRef = useRef<number>(0)
  const [view, setView] = useState<WorkspaceView>('home')
  const [pendingNavigation, setPendingNavigation] = useState<PendingNavigation | null>(null)
  const [navigationWorking, setNavigationWorking] = useState(false)
  const [showSplash, setShowSplash] = useState(true)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const saveAndContinueRef = useRef<HTMLButtonElement>(null)
  const previousSaveStatus = useRef(schemaEditorStore.getState().saveStatus)
  const editor = useSchemaEditorState()
  const projects = useProjectStoreState()
  const preferences = usePreferences()

  const loadHealth = useCallback(async () => {
    const startedAt = performance.now()
    try {
      const response = await window.relatix.api.request<HealthPayload>({
        method: 'GET',
        path: '/api/v1/health',
      })
      if (response.ok) {
        setBackend({ kind: 'connected', health: response.data })
        setHealthCheck({
          checkedAt: new Date().toLocaleTimeString(),
          latencyMs: Math.max(0, Math.round(performance.now() - startedAt)),
        })
      } else {
        setBackend({ kind: 'error', message: response.error.message })
        setHealthCheck(null)
      }
    } catch {
      setBackend({
        kind: 'error',
        message: 'The secure Electron preload bridge is unavailable.',
      })
      setHealthCheck(null)
    }
  }, [])

  const checkHealth = useCallback(() => {
    if (healthCheckTimer.current) {
      clearTimeout(healthCheckTimer.current)
    }
    setBackend({ kind: 'checking' })
    setHealthCheck(null)
    healthCheckTimer.current = setTimeout(() => {
      healthCheckTimer.current = null
      void loadHealth()
    }, HEALTH_CHECK_FEEDBACK_MS)
  }, [loadHealth])

  useEffect(
    () => () => {
      if (healthCheckTimer.current) {
        clearTimeout(healthCheckTimer.current)
      }
    },
    [],
  )

  useEffect(() => {
    splashMountedAtRef.current = Date.now()
  }, [])

  useEffect(() => {
    if (!showSplash) {
      return
    }
    const servicesReady =
      backend.kind !== 'checking' &&
      (projects.status.kind === 'ready' || projects.status.kind === 'error')
    if (!servicesReady) {
      return
    }
    const elapsed = Date.now() - splashMountedAtRef.current
    const remaining = SPLASH_MIN_MS - elapsed
    const timer = setTimeout(() => setShowSplash(false), Math.max(remaining, 0))
    return () => clearTimeout(timer)
  }, [backend.kind, projects.status.kind, showSplash])

  const refreshProjects = useCallback(async () => {
    await projectStore.list()
    await recoveryStore.check(projectStore.getState().projects)
  }, [])

  const deleteProject = useCallback(
    async (projectId: string): Promise<DeleteProjectResult> => {
      const openProject = schemaEditorStore.getState().project
      const summary = projectStore.getState().projects.find((item) => item.id === projectId)
      const revision = openProject?.id === projectId ? openProject.revision : summary?.revision
      if (revision === undefined) {
        return {
          ok: false,
          message: 'This project is no longer in the library. Refresh the list and try again.',
        }
      }
      const response = await projectStore.delete(projectId, revision)
      if (!response.ok) {
        const message =
          response.status === 409
            ? 'This project changed since the list was loaded. Refresh the list and try again.'
            : response.error.message
        toastStore.push('error', 'Delete failed', message)
        return { ok: false, message }
      }
      if (openProject?.id === projectId) {
        await schemaEditorStore.forgetProject(projectId)
      }
      await recoveryStore.discard(projectId)
      await refreshProjects()
      toastStore.push('success', 'Project deleted')
      return { ok: true }
    },
    [refreshProjects],
  )

  useEffect(() => {
    const status = editor.saveStatus
    const previous = previousSaveStatus.current
    if (status === previous) {
      return
    }
    previousSaveStatus.current = status
    if (status === 'saved') {
      toastStore.push('success', 'Project saved', editor.name || undefined)
    } else if (status === 'error') {
      toastStore.push(
        'error',
        'Save failed',
        editor.error?.message ?? 'The project could not be saved.',
      )
    }
  }, [editor.error, editor.name, editor.saveStatus])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadHealth()
    }, 0)
    return () => clearTimeout(timer)
  }, [loadHealth])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      await projectStore.list()
      if (!cancelled) {
        await recoveryStore.check(projectStore.getState().projects)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const lifecycle = window.relatix.app
    if (!lifecycle) {
      return
    }
    const publish = () => {
      void lifecycle
        .reportDocumentState(schemaEditorStore.getDocumentState())
        .catch(() => undefined)
    }
    publish()
    const unsubscribe = schemaEditorStore.subscribe(publish)
    const offSave = lifecycle.onSave(async () => {
      const saved = await schemaEditorStore.flushPendingWork()
      if (saved) {
        return { ok: true }
      }
      return {
        ok: false,
        message:
          schemaEditorStore.getState().error?.message ??
          'The current changes could not be saved. The window was left open.',
      }
    })
    const offDiscard = lifecycle.onDiscard(async () => {
      await schemaEditorStore.discardForExit()
    })
    return () => {
      unsubscribe()
      offSave()
      offDiscard()
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      dispatchShortcut(event, 'global', {
        save: () => {
          void schemaEditorStore.saveProject()
        },
        undo: () => schemaEditorStore.undoLayout(),
        redo: () => schemaEditorStore.redoLayout(),
        toggleShortcutHelp: () => {
          if (showSplash) {
            return false
          }
          setShortcutsOpen((open) => !open)
        },
      })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showSplash])

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      const status = schemaEditorStore.getDocumentState()
      if (!status.dirty && !status.saving && !status.pending) {
        return
      }
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [editor.dirty, editor.saveStatus])

  const applyNavigation = useCallback(async (navigation: PendingNavigation): Promise<boolean> => {
    const opened =
      navigation.kind === 'new'
        ? schemaEditorStore.newProject()
        : await schemaEditorStore.openProject(navigation.projectId)
    if (!opened) {
      return false
    }
    setView('manual')
    setPendingNavigation(null)
    return true
  }, [])

  const requestNavigation = useCallback(
    (navigation: PendingNavigation) => {
      const status = schemaEditorStore.getDocumentState()
      if (status.dirty || status.saving || status.pending) {
        setPendingNavigation(navigation)
        return
      }
      void applyNavigation(navigation)
    },
    [applyNavigation],
  )

  const saveAndContinue = useCallback(async () => {
    if (!pendingNavigation || navigationWorking) {
      return
    }
    const navigation = pendingNavigation
    setNavigationWorking(true)
    try {
      const saved = await schemaEditorStore.saveProject()
      if (!saved || !(await schemaEditorStore.flushPendingWork())) {
        return
      }
      await applyNavigation(navigation)
    } finally {
      setNavigationWorking(false)
    }
  }, [applyNavigation, navigationWorking, pendingNavigation])

  const discardAndContinue = useCallback(async () => {
    if (!pendingNavigation || navigationWorking) {
      return
    }
    const navigation = pendingNavigation
    setNavigationWorking(true)
    try {
      await schemaEditorStore.discardPendingWork()
      await applyNavigation(navigation)
    } finally {
      setNavigationWorking(false)
    }
  }, [applyNavigation, navigationWorking, pendingNavigation])

  const backendStatus = (
    <div className="status-card" aria-live="polite">
      <span className={`status-pill status-pill--${backend.kind}`}>
        {backend.kind === 'checking'
          ? 'Checking'
          : backend.kind === 'connected'
            ? 'Connected'
            : 'Unavailable'}
      </span>
      {backend.kind === 'connected' ? (
        <span>
          Python <strong>{backend.health.pythonVersion}</strong>
          {healthCheck ? (
            <>
              {' · Last checked '}
              {healthCheck.checkedAt}
              {' · '}
              {healthCheck.latencyMs}
              {' ms'}
            </>
          ) : null}
        </span>
      ) : backend.kind === 'error' ? (
        <span className="error-text">{backend.message}</span>
      ) : (
        <span>Checking backend</span>
      )}
      <button type="button" onClick={checkHealth} disabled={backend.kind === 'checking'}>
        Check backend
      </button>
    </div>
  )

  return (
    <main className={view === 'diagram' ? 'app-shell app-shell--diagram' : 'app-shell'}>
      <TitleBar
        dirty={editor.dirty}
        onHome={() => setView('home')}
        onShowShortcuts={() => setShortcutsOpen(true)}
        onToggleTheme={() =>
          preferencesStore.set('theme', preferences.theme === 'dark' ? 'light' : 'dark')
        }
        projectName={editor.name}
        saveState={editor.saveStatus}
        status={backendStatus}
        theme={preferences.theme}
      />

      <div className="app-shell__body">
        <Sidebar
          activeView={view}
          availableViews={[...STAGE_VIEWS]}
          onNavigate={(nextView) => setView(nextView)}
        />

        <div className="app-shell__content">
          <div className="app-toolbar">
            <section className="builder-card project-bar" aria-label="Project controls">
              <label>
                Project name
                <input
                  aria-label="Project name"
                  value={editor.name}
                  onChange={(event) =>
                    schemaEditorStore.setProjectMeta(event.target.value, editor.description)
                  }
                />
              </label>
              <label>
                Open project
                <select
                  aria-label="Open project"
                  value={editor.project?.id ?? ''}
                  onChange={(event) => {
                    if (event.target.value) {
                      requestNavigation({ kind: 'open', projectId: event.target.value })
                    }
                  }}
                >
                  <option value="">Select a saved project</option>
                  {projects.projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="project-bar__actions">
                <button
                  type="button"
                  onClick={() => void refreshProjects()}
                  disabled={projects.status.kind === 'loading'}
                >
                  {projects.status.kind === 'loading' ? 'Refreshing…' : 'Refresh projects'}
                </button>
                <button type="button" onClick={() => requestNavigation({ kind: 'new' })}>
                  New project
                </button>
                <button
                  type="button"
                  onClick={() => void schemaEditorStore.saveProject()}
                  disabled={editor.saveStatus === 'saving'}
                >
                  {editor.saveStatus === 'saving'
                    ? 'Saving…'
                    : editor.project
                      ? 'Save project'
                      : 'Create project'}
                </button>
              </div>
              <div className="project-bar__autosave">
                <label className="autosave-toggle">
                  <input
                    type="checkbox"
                    checked={editor.autosaveEnabled}
                    onChange={(event) => schemaEditorStore.setAutosaveEnabled(event.target.checked)}
                  />
                  Autosave
                </label>
                <span
                  className={`autosave-status${editor.autosaveEnabled ? ' autosave-status--enabled' : ''}`}
                >
                  {editor.autosaveEnabled ? 'On' : 'Off'}
                </span>
              </div>
              <p role="status" className="builder-hint" data-testid="save-status">
                {editor.saveStatus} · {editor.dirty ? 'Unsaved changes' : 'No unsaved changes'} ·
                Autosave {editor.autosaveStatus}
              </p>
              {projects.status.kind === 'loading' ? (
                <p role="status" className="builder-hint" data-testid="project-refresh-status">
                  Refreshing the project list…
                </p>
              ) : null}
              {projects.status.kind === 'error' ? (
                <p role="alert" className="builder-hint error-text">
                  Could not load projects: {projects.status.error.message}
                </p>
              ) : null}
              {editor.saveStatus === 'invalid' ? (
                <p
                  role="alert"
                  className="builder-hint error-text"
                  data-testid="validation-summary"
                >
                  Project was not {editor.project ? 'saved' : 'created'} because validation found{' '}
                  {editor.validation?.errorCount ?? 0} error(s).{' '}
                  {editor.issues
                    .filter((issue) => issue.severity === 'error')
                    .slice(0, 3)
                    .map((issue) => issue.message)
                    .join(' ')}
                </p>
              ) : null}
            </section>
            <button
              className="ui-button ui-button--secondary ui-button--md app-toolbar__export"
              onClick={() => setView('export')}
              type="button"
            >
              Export
            </button>
          </div>

          {editor.error ? (
            <div className="builder-card error-banner" role="alert">
              <p>
                {editor.error.code}: {editor.error.message}
              </p>
              {editor.saveStatus === 'conflict' ? (
                <button type="button" onClick={() => void schemaEditorStore.reloadAfterConflict()}>
                  Reload saved project
                </button>
              ) : null}
              <button type="button" onClick={() => schemaEditorStore.clearError()}>
                Dismiss
              </button>
            </div>
          ) : null}

          <RecoveryPrompt />

          {view === 'home' ? (
            <HomeDashboard
              onNavigate={(nextView) => setView(nextView)}
              onNewProject={() => requestNavigation({ kind: 'new' })}
            />
          ) : view === 'new' ? (
            <ModeSelection
              onNavigate={(nextView) => setView(nextView)}
              onResetProject={() => requestNavigation({ kind: 'new' })}
            />
          ) : view === 'projects' ? (
            <ProjectManager
              currentProjectId={editor.project?.id ?? null}
              onBack={() => setView('manual')}
              onDeleteProject={deleteProject}
              onNewProject={() => requestNavigation({ kind: 'new' })}
              onOpenProject={(projectId) => requestNavigation({ kind: 'open', projectId })}
              onRefresh={() => void refreshProjects()}
            />
          ) : view === 'manual' ? (
            <ManualBuilder />
          ) : view === 'sql' ? (
            <SchemaSqlView />
          ) : view === 'export' ? (
            <ExportPanel variant="workspace" />
          ) : view === 'wizard' ? (
            <GuidedWizard onCancel={() => setView('new')} />
          ) : view === 'settings' ? (
            <SettingsView />
          ) : (
            <DiagramPanel
              schema={editor.schema}
              layout={editor.layout}
              layoutBusy={editor.layoutBusy}
              layoutDragging={editor.layoutDragging}
              canUndoLayout={editor.canUndoLayout}
              canRedoLayout={editor.canRedoLayout}
              onAutoLayout={() => void schemaEditorStore.autoLayout()}
              onResetLayout={() => void schemaEditorStore.resetLayout()}
              onUndoLayout={() => schemaEditorStore.undoLayout()}
              onRedoLayout={() => schemaEditorStore.redoLayout()}
            />
          )}

          {pendingNavigation ? (
            <Modal
              actions={
                <>
                  <button
                    className="ui-button ui-button--primary ui-button--md"
                    disabled={navigationWorking || editor.saveStatus === 'saving'}
                    onClick={() => void saveAndContinue()}
                    ref={saveAndContinueRef}
                    type="button"
                  >
                    {navigationWorking ? 'Working…' : 'Save and continue'}
                  </button>
                  <button
                    className="ui-button ui-button--secondary ui-button--md"
                    disabled={navigationWorking}
                    onClick={() => void discardAndContinue()}
                    type="button"
                  >
                    Discard changes
                  </button>
                  <button
                    className="ui-button ui-button--ghost ui-button--md"
                    disabled={navigationWorking}
                    onClick={() => setPendingNavigation(null)}
                    type="button"
                  >
                    Cancel
                  </button>
                </>
              }
              description={
                editor.validation && !editor.validation.isValid
                  ? 'Validation errors must be fixed before these changes can be saved. Discarding will remove them from the editor; recovery data may remain on this device.'
                  : 'Save your changes before switching projects, or discard them to continue.'
              }
              initialFocusRef={saveAndContinueRef}
              onClose={() => {
                if (!navigationWorking) {
                  setPendingNavigation(null)
                }
              }}
              open
              title="Unsaved changes"
            />
          ) : null}

          <footer className="security-note">
            Validation and persistence run through the authenticated Electron main-process proxy.
            The backend token is never sent to this renderer.
          </footer>
        </div>
      </div>

      {shortcutsOpen ? <ShortcutHelp onClose={() => setShortcutsOpen(false)} /> : null}

      <Toasts />

      {showSplash ? (
        <SplashScreen
          backendState={backend.kind}
          projectState={projects.status.kind}
          theme={preferences.theme}
        />
      ) : null}
    </main>
  )
}
