import type { ApiResponse, ProjectRecord, ProjectSummary } from '../../preload/types'

export interface ProjectCreateInput {
  name: string
  description: string
  schema: unknown
  layout: unknown
}

export interface ProjectUpdateInput extends ProjectCreateInput {
  expectedRevision: number
}

export class ProjectService {
  list(): Promise<ApiResponse<ProjectSummary[]>> {
    return window.relatix.api.request<ProjectSummary[]>({
      method: 'GET',
      path: '/api/v1/projects',
    })
  }

  get(projectId: string): Promise<ApiResponse<ProjectRecord>> {
    return window.relatix.api.request<ProjectRecord>({
      method: 'GET',
      path: `/api/v1/projects/${projectId}`,
    })
  }

  create(input: ProjectCreateInput): Promise<ApiResponse<ProjectRecord>> {
    return window.relatix.api.request<ProjectRecord>({
      method: 'POST',
      path: '/api/v1/projects',
      body: input,
    })
  }

  update(projectId: string, input: ProjectUpdateInput): Promise<ApiResponse<ProjectRecord>> {
    return window.relatix.api.request<ProjectRecord>({
      method: 'PUT',
      path: `/api/v1/projects/${projectId}`,
      body: input,
    })
  }

  delete(projectId: string, expectedRevision: number): Promise<ApiResponse<unknown>> {
    return window.relatix.api.request({
      method: 'DELETE',
      path: `/api/v1/projects/${projectId}`,
      body: { expectedRevision },
    })
  }
}
