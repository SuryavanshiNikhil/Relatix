import type { ApiFailure, ApiResponse, ProjectRecord, ProjectSummary } from '../../preload/types'
import type { ProjectCreateInput, ProjectUpdateInput } from '../services/projectService'
import { ProjectService } from '../services/projectService'

export type ProjectStoreStatus =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'error'; error: ApiFailure['error'] }

export interface ProjectStoreState {
  status: ProjectStoreStatus
  projects: ProjectSummary[]
  openProject: ProjectRecord | null
}

type Listener = (state: ProjectStoreState) => void

class ProjectStore {
  private readonly service = new ProjectService()
  private state: ProjectStoreState = {
    status: { kind: 'idle' },
    projects: [],
    openProject: null,
  }
  private readonly listeners = new Set<Listener>()

  getState(): ProjectStoreState {
    return this.state
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    listener(this.state)
    return () => this.listeners.delete(listener)
  }

  private setState(state: ProjectStoreState): void {
    this.state = state
    for (const listener of this.listeners) {
      listener(state)
    }
  }

  clearError(): void {
    if (this.state.status.kind === 'error') {
      this.setState({ ...this.state, status: { kind: 'ready' } })
    }
  }

  async list(): Promise<void> {
    this.setState({ ...this.state, status: { kind: 'loading' } })
    const response = await this.service.list()
    if (response.ok) {
      this.setState({
        status: { kind: 'ready' },
        projects: response.data,
        openProject: this.state.openProject,
      })
    } else {
      this.setState({ ...this.state, status: { kind: 'error', error: response.error } })
    }
  }

  async open(projectId: string): Promise<boolean> {
    this.setState({ ...this.state, status: { kind: 'loading' } })
    const response = await this.service.get(projectId)
    if (response.ok) {
      this.setState({
        status: { kind: 'ready' },
        projects: this.state.projects,
        openProject: response.data,
      })
      return true
    }
    this.setState({ ...this.state, status: { kind: 'error', error: response.error } })
    return false
  }

  async create(input: ProjectCreateInput): Promise<ProjectRecord | null> {
    this.setState({ ...this.state, status: { kind: 'loading' } })
    const response = await this.service.create(input)
    if (response.ok) {
      this.setState({
        status: { kind: 'ready' },
        projects: [...this.state.projects, response.data],
        openProject: response.data,
      })
      return response.data
    }
    this.setState({ ...this.state, status: { kind: 'error', error: response.error } })
    return null
  }

  async createUnadopted(input: ProjectCreateInput): Promise<ApiResponse<ProjectRecord>> {
    const response = await this.service.create(input)
    if (response.ok) {
      this.setState({
        status: { kind: 'ready' },
        projects: [...this.state.projects, response.data],
        openProject: this.state.openProject,
      })
    } else {
      this.setState({ ...this.state, status: { kind: 'error', error: response.error } })
    }
    return response
  }

  async save(projectId: string, input: ProjectUpdateInput): Promise<ProjectRecord | null> {
    this.setState({ ...this.state, status: { kind: 'loading' } })
    const response = await this.service.update(projectId, input)
    if (response.ok) {
      this.setState({
        status: { kind: 'ready' },
        projects: this.state.projects.map((item) => (item.id === projectId ? response.data : item)),
        openProject: response.data,
      })
      return response.data
    }
    this.setState({ ...this.state, status: { kind: 'error', error: response.error } })
    return null
  }

  async delete(projectId: string, expectedRevision: number): Promise<ApiResponse<unknown>> {
    const response = await this.service.delete(projectId, expectedRevision)
    if (!response.ok) {
      return response
    }
    this.setState({
      status: { kind: 'ready' },
      projects: this.state.projects.filter((item) => item.id !== projectId),
      openProject: this.state.openProject?.id === projectId ? null : this.state.openProject,
    })
    return response
  }

  async closeAfterDelete(projectId: string): Promise<boolean> {
    const project = this.state.openProject
    if (!project || project.id !== projectId) {
      return false
    }
    const response = await this.delete(projectId, project.revision)
    return response.ok
  }
}

export const projectStore = new ProjectStore()
