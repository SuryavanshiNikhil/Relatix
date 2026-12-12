import type { ApiErrorPayload, ProjectSummary, RecoverySnapshot } from '../../preload/types'
import { annotateRecoverySummary, type AnnotatedRecoverySummary } from '../domain/recovery'
import { RecoveryService } from '../services/recoveryService'
import { schemaEditorStore } from './schemaEditorStore'

export interface RecoveryState {
  status: 'idle' | 'checking' | 'reviewing' | 'error'
  entries: AnnotatedRecoverySummary[]
  promptVisible: boolean
  active: AnnotatedRecoverySummary | null
  snapshot: RecoverySnapshot | null
  readOnly: boolean
  error: ApiErrorPayload | null
}

type Listener = (state: RecoveryState) => void

class RecoveryStore {
  private readonly service = new RecoveryService()
  private state: RecoveryState = {
    status: 'idle',
    entries: [],
    promptVisible: false,
    active: null,
    snapshot: null,
    readOnly: false,
    error: null,
  }
  private readonly listeners = new Set<Listener>()

  getState = (): RecoveryState => this.state

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private setState(update: RecoveryState): void {
    this.state = update
    for (const listener of this.listeners) {
      listener(update)
    }
  }

  async check(savedProjects: ProjectSummary[]): Promise<void> {
    this.setState({ ...this.state, status: 'checking', error: null })
    const response = await this.service.list()
    if (!response.ok) {
      this.setState({
        ...this.state,
        status: 'error',
        error: response.error,
        promptVisible: false,
      })
      return
    }
    const entries = response.data.map((entry) => {
      const saved = savedProjects.find((project) => project.id === entry.projectId)
      return annotateRecoverySummary(entry, saved)
    })
    this.setState({
      ...this.state,
      status: 'idle',
      entries,
      promptVisible: entries.length > 0,
      error: null,
    })
  }

  async review(projectId: string): Promise<boolean> {
    const entry = this.state.entries.find((item) => item.projectId === projectId)
    if (!entry) {
      return false
    }
    this.setState({ ...this.state, status: 'reviewing', error: null })
    if (!entry.canReview) {
      const response = await this.service.inspect(projectId)
      if (!response.ok) {
        this.setState({ ...this.state, status: 'error', error: response.error })
        return false
      }
      this.setState({
        ...this.state,
        status: 'idle',
        active: entry,
        snapshot: response.data.snapshot,
        readOnly: true,
        promptVisible: false,
      })
      return true
    }
    const response = await this.service.read(projectId)
    if (!response.ok) {
      this.setState({ ...this.state, status: 'error', error: response.error })
      return false
    }
    const isDraft = entry.baseRevision === 0 && !entry.savedProjectName
    if (!isDraft) {
      const opened = await schemaEditorStore.openProject(projectId)
      if (!opened) {
        this.setState({
          ...this.state,
          status: 'error',
          error: {
            code: 'RECOVERY_OPEN_FAILED',
            message: 'The saved project could not be opened.',
          },
        })
        return false
      }
    }
    const applied = schemaEditorStore.applyRecovery(response.data)
    if (!applied) {
      this.setState({
        ...this.state,
        status: 'error',
        error: { code: 'RECOVERY_APPLY_FAILED', message: 'The recovery data could not be opened.' },
      })
      return false
    }
    this.setState({
      ...this.state,
      status: 'idle',
      active: entry,
      snapshot: response.data,
      readOnly: false,
      promptVisible: false,
    })
    return true
  }

  async inspect(projectId: string): Promise<boolean> {
    const entry = this.state.entries.find((item) => item.projectId === projectId)
    if (!entry) {
      return false
    }
    this.setState({ ...this.state, status: 'reviewing', error: null })
    const response = await this.service.inspect(projectId)
    if (!response.ok) {
      this.setState({ ...this.state, status: 'error', error: response.error })
      return false
    }
    this.setState({
      ...this.state,
      status: 'idle',
      active: entry,
      snapshot: response.data.snapshot,
      readOnly: true,
      promptVisible: false,
    })
    return true
  }

  async discard(projectId: string): Promise<boolean> {
    const response = await this.service.discard(projectId)
    if (!response.ok) {
      this.setState({ ...this.state, status: 'error', error: response.error })
      return false
    }
    const entries = this.state.entries.filter((entry) => entry.projectId !== projectId)
    this.setState({
      ...this.state,
      status: 'idle',
      entries,
      promptVisible: entries.length > 0,
      active: this.state.active?.projectId === projectId ? null : this.state.active,
      snapshot: this.state.active?.projectId === projectId ? null : this.state.snapshot,
      error: null,
    })
    return true
  }

  async openSaved(projectId: string): Promise<boolean> {
    const entry = this.state.entries.find((item) => item.projectId === projectId)
    if (!entry?.canOpenSaved) {
      this.setState({
        ...this.state,
        status: 'error',
        error: {
          code: 'RECOVERY_SAVED_PROJECT_UNAVAILABLE',
          message: 'The saved project for this recovery entry is no longer available.',
        },
      })
      return false
    }
    const opened = await schemaEditorStore.openProject(projectId)
    if (!opened) {
      this.setState({
        ...this.state,
        status: 'error',
        error: {
          code: 'RECOVERY_OPEN_FAILED',
          message:
            'The saved project could not be opened or the unsaved-changes prompt was cancelled.',
        },
      })
      return false
    }
    this.later()
    return true
  }

  later(): void {
    this.setState({ ...this.state, promptVisible: false, active: null, snapshot: null })
  }
}

export const recoveryStore = new RecoveryStore()
