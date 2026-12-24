import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ApiResponse, ProjectRecord, ProjectSummary } from '../../src/preload/types'
import type { LayoutDocument } from '../../src/renderer/domain/schema/types'
import { ProjectImportService } from '../../src/renderer/services/projectImportService'
import { projectStore } from '../../src/renderer/store/projectStore'
import { createImportExportText, IMPORT_IDS } from './importFixtures'

const summary: ProjectSummary = {
  id: '99999999-9999-4999-8999-999999999999',
  name: 'Existing project',
  description: '',
  revision: 0,
  createdAt: '2026-11-21T00:00:00Z',
  updatedAt: '2026-11-21T00:00:00Z',
}

const created: ProjectRecord = {
  id: '88888888-8888-4888-8888-888888888888',
  name: 'University import (imported)',
  description: 'Imported canonical schema',
  revision: 0,
  createdAt: '2026-11-21T00:00:00Z',
  updatedAt: '2026-11-21T00:00:00Z',
  schema: {},
  layout: {},
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ProjectImportService', () => {
  it('prepares a valid import with conflicts and a disambiguated name', () => {
    const service = new ProjectImportService()
    const preparation = service.prepare(createImportExportText(), [
      summary,
      { ...summary, id: IMPORT_IDS.project, name: 'University import' },
    ])

    expect(preparation.ok).toBe(true)
    if (!preparation.ok) {
      return
    }
    expect(preparation.conflict.identityMatch?.id).toBe(IMPORT_IDS.project)
    expect(preparation.proposedName).toBe('University import (imported)')
    expect(preparation.parsed.layoutFallbackReason).toBeNull()
  })

  it('commits the exact exported schema and layout without running ELK or adopting the project', async () => {
    const createUnadopted = vi
      .spyOn(projectStore, 'createUnadopted')
      .mockResolvedValue({ ok: true, status: 201, data: created })
    const service = new ProjectImportService()
    const preparation = service.prepare(createImportExportText(), [
      summary,
      { ...summary, id: IMPORT_IDS.project, name: 'University import' },
    ])
    expect(preparation.ok).toBe(true)
    if (!preparation.ok) {
      return
    }

    const result = await service.commit(preparation.parsed, preparation.proposedName)

    expect(result).toEqual({
      ok: true,
      project: created,
      layoutFallbackReason: null,
      renamed: true,
    })
    expect(createUnadopted).toHaveBeenCalledTimes(1)
    expect(createUnadopted).toHaveBeenCalledWith({
      name: 'University import (imported)',
      description: 'Imported canonical schema',
      schema: preparation.parsed.document.schema,
      layout: preparation.parsed.document.layout,
    })
    expect(projectStore.getState().openProject).toBeNull()
  })

  it('adds imported projects to the library list without replacing the current open project', async () => {
    const current: ProjectRecord = {
      ...created,
      id: summary.id,
      name: summary.name,
    }
    window.relatix = {
      api: {
        request: vi.fn().mockImplementation((request: { method: string; path: string }) => {
          if (request.method === 'GET' && request.path === '/api/v1/projects') {
            return Promise.resolve({ ok: true, status: 200, data: [summary] })
          }
          if (request.method === 'GET') {
            return Promise.resolve({ ok: true, status: 200, data: current })
          }
          return Promise.resolve({ ok: true, status: 201, data: created })
        }),
      },
    }
    await projectStore.list()
    await projectStore.open(summary.id)

    const service = new ProjectImportService()
    const preparation = service.prepare(createImportExportText(), [summary])
    expect(preparation.ok).toBe(true)
    if (!preparation.ok) {
      return
    }
    const result = await service.commit(preparation.parsed, preparation.proposedName)

    expect(result.ok).toBe(true)
    expect(projectStore.getState().openProject).toEqual(current)
    expect(projectStore.getState().projects.map((item) => item.id)).toEqual([
      summary.id,
      created.id,
    ])
  })

  it('retries with a generated layout and an explicit notice when the backend rejects the layout', async () => {
    const failure: ApiResponse<ProjectRecord> = {
      ok: false,
      status: 422,
      error: {
        code: 'INVALID_LAYOUT',
        message: 'Diagram layout is invalid.',
        details: { errors: ['Connector references a missing element.'] },
      },
    }
    const createUnadopted = vi
      .spyOn(projectStore, 'createUnadopted')
      .mockResolvedValueOnce(failure)
      .mockResolvedValueOnce({ ok: true, status: 201, data: created })
    const service = new ProjectImportService()
    const preparation = service.prepare(createImportExportText(), [])
    expect(preparation.ok).toBe(true)
    if (!preparation.ok) {
      return
    }

    const result = await service.commit(preparation.parsed, preparation.parsed.name)

    expect(result.ok).toBe(true)
    if (!result.ok) {
      return
    }
    expect(result.layoutFallbackReason).toContain('Connector references a missing element.')
    expect(createUnadopted).toHaveBeenCalledTimes(2)
    const retryLayout = createUnadopted.mock.calls[1]?.[0].layout as LayoutDocument
    expect(retryLayout.schemaDocumentId).toBe(IMPORT_IDS.document)
    expect(retryLayout.entities?.length).toBe(3)
    expect(retryLayout.connectors?.length).toBeGreaterThan(0)
    expect(retryLayout).not.toEqual(preparation.parsed.document.layout)
  })

  it('reports validation errors without retrying or clearing error state silently', async () => {
    const createUnadopted = vi.spyOn(projectStore, 'createUnadopted').mockResolvedValue({
      ok: false,
      status: 422,
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Schema has validation errors.',
        details: { issues: [{ code: 'ENT001', message: 'A strong entity needs a primary key.' }] },
      },
    })
    const clearError = vi.spyOn(projectStore, 'clearError')
    const service = new ProjectImportService()
    const preparation = service.prepare(createImportExportText(), [])
    expect(preparation.ok).toBe(true)
    if (!preparation.ok) {
      return
    }

    const result = await service.commit(preparation.parsed, preparation.parsed.name)

    expect(result).toEqual({
      ok: false,
      code: 'VALIDATION_FAILED',
      message: 'The imported project has validation errors: A strong entity needs a primary key.',
    })
    expect(createUnadopted).toHaveBeenCalledTimes(1)
    expect(clearError).toHaveBeenCalledTimes(1)
  })

  it('describes unsupported canonical payloads from the backend', async () => {
    vi.spyOn(projectStore, 'createUnadopted').mockResolvedValue({
      ok: false,
      status: 422,
      error: { code: 'INVALID_PAYLOAD', message: 'Project schema and layout are invalid.' },
    })
    const service = new ProjectImportService()
    const preparation = service.prepare(createImportExportText(), [])
    expect(preparation.ok).toBe(true)
    if (!preparation.ok) {
      return
    }

    const result = await service.commit(preparation.parsed, preparation.parsed.name)

    expect(result.ok).toBe(false)
    if (result.ok) {
      return
    }
    expect(result.message).toContain('unsupported or invalid canonical schema fields')
  })
})
