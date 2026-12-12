import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProjectRecord } from '../../src/preload/types'
import type {
  ProjectCreateInput,
  ProjectUpdateInput,
} from '../../src/renderer/services/projectService'
import { projectStore } from '../../src/renderer/store/projectStore'

const projectId = '123e4567-e89b-42d3-a456-426614174000'

function record(overrides: Partial<ProjectRecord> = {}): ProjectRecord {
  return {
    id: projectId,
    name: 'University',
    description: '',
    revision: 0,
    createdAt: '2026-11-21T00:00:00Z',
    updatedAt: '2026-11-21T00:00:00Z',
    schema: {},
    layout: {},
    ...overrides,
  }
}

describe('projectStore', () => {
  beforeEach(() => {
    projectStore.getState()
  })

  it('lists projects through the preload API bridge', async () => {
    const request = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      data: [
        {
          id: '123e4567-e89b-42d3-a456-426614174000',
          name: 'University',
          description: '',
          revision: 0,
          createdAt: '2026-11-21T00:00:00Z',
          updatedAt: '2026-11-21T00:00:00Z',
        },
      ],
    })
    window.relatix = { api: { request } }

    await projectStore.list()

    expect(request).toHaveBeenCalledWith({
      method: 'GET',
      path: '/api/v1/projects',
    })
    expect(projectStore.getState().projects).toHaveLength(1)
  })

  it('preserves the error state returned by the bridge', async () => {
    window.relatix = {
      api: {
        request: vi.fn().mockResolvedValue({
          ok: false,
          status: 409,
          error: { code: 'CONFLICT', message: 'Revision conflict.' },
        }),
      },
    }

    await projectStore.open('123e4567-e89b-42d3-a456-426614174000')

    expect(projectStore.getState().status).toEqual({
      kind: 'error',
      error: { code: 'CONFLICT', message: 'Revision conflict.' },
    })
  })

  it('creates a project and stores the returned record', async () => {
    const created = record({ name: 'Created project' })
    const request = vi.fn().mockResolvedValue({ ok: true, status: 201, data: created })
    window.relatix = { api: { request } }
    const input: ProjectCreateInput = {
      name: created.name,
      description: '',
      schema: {},
      layout: {},
    }

    expect(await projectStore.create(input)).toEqual(created)

    expect(request).toHaveBeenCalledWith({
      method: 'POST',
      path: '/api/v1/projects',
      body: input,
    })
    expect(projectStore.getState().openProject).toEqual(created)
  })

  it('updates a project through the revision-guarded endpoint', async () => {
    const updated = record({ name: 'Updated project', revision: 1 })
    const request = vi.fn().mockResolvedValue({ ok: true, status: 200, data: updated })
    window.relatix = { api: { request } }
    const input: ProjectUpdateInput = {
      name: updated.name,
      description: '',
      schema: {},
      layout: {},
      expectedRevision: 0,
    }

    expect(await projectStore.save(projectId, input)).toEqual(updated)

    expect(request).toHaveBeenCalledWith({
      method: 'PUT',
      path: `/api/v1/projects/${projectId}`,
      body: input,
    })
    expect(projectStore.getState().openProject?.name).toBe('Updated project')
  })

  it('deletes only the currently open project', async () => {
    const opened = record()
    const request = vi.fn().mockImplementation((apiRequest) => {
      if (apiRequest.method === 'GET') {
        return Promise.resolve({ ok: true, status: 200, data: opened })
      }
      return Promise.resolve({ ok: true, status: 204, data: null })
    })
    window.relatix = { api: { request } }
    expect(await projectStore.open(projectId)).toBe(true)

    expect(await projectStore.closeAfterDelete(projectId)).toBe(true)

    expect(request).toHaveBeenCalledWith({
      method: 'DELETE',
      path: `/api/v1/projects/${projectId}`,
      body: { expectedRevision: opened.revision },
    })
    expect(projectStore.getState().openProject).toBeNull()
  })

  it('deletes a project that is not open without disturbing the open project', async () => {
    const otherId = '223e4567-e89b-42d3-a456-426614174000'
    const opened = record()
    const other = record({ id: otherId, name: 'Other project', revision: 3 })
    const request = vi.fn().mockImplementation((apiRequest) => {
      if (apiRequest.method === 'GET' && apiRequest.path === '/api/v1/projects') {
        return Promise.resolve({ ok: true, status: 200, data: [opened, other] })
      }
      if (apiRequest.method === 'GET') {
        return Promise.resolve({ ok: true, status: 200, data: opened })
      }
      return Promise.resolve({ ok: true, status: 200, data: { deleted: true } })
    })
    window.relatix = { api: { request } }
    await projectStore.list()
    expect(await projectStore.open(projectId)).toBe(true)

    const response = await projectStore.delete(otherId, 3)

    expect(response.ok).toBe(true)
    expect(request).toHaveBeenCalledWith({
      method: 'DELETE',
      path: `/api/v1/projects/${otherId}`,
      body: { expectedRevision: 3 },
    })
    expect(projectStore.getState().projects.map((item) => item.id)).toEqual([projectId])
    expect(projectStore.getState().openProject?.id).toBe(projectId)
  })

  it('keeps the list and open project intact when delete fails', async () => {
    const opened = record()
    const request = vi.fn().mockImplementation((apiRequest) => {
      if (apiRequest.method === 'GET' && apiRequest.path === '/api/v1/projects') {
        return Promise.resolve({ ok: true, status: 200, data: [opened] })
      }
      if (apiRequest.method === 'GET') {
        return Promise.resolve({ ok: true, status: 200, data: opened })
      }
      return Promise.resolve({
        ok: false,
        status: 409,
        error: { code: 'CONFLICT', message: 'Revision conflict.' },
      })
    })
    window.relatix = { api: { request } }
    await projectStore.list()
    expect(await projectStore.open(projectId)).toBe(true)

    const response = await projectStore.delete(projectId, 0)

    expect(response.ok).toBe(false)
    if (!response.ok) {
      expect(response.status).toBe(409)
      expect(response.error.code).toBe('CONFLICT')
    }
    expect(projectStore.getState().projects.map((item) => item.id)).toEqual([projectId])
    expect(projectStore.getState().openProject?.id).toBe(projectId)
    expect(projectStore.getState().status.kind).toBe('ready')
  })
})
