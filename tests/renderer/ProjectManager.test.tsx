import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiResponse, ProjectRecord, ProjectSummary } from '../../src/preload/types'
import { FileService } from '../../src/renderer/services/fileService'
import {
  ProjectManager,
  type DeleteProjectResult,
} from '../../src/renderer/features/projects/ProjectManager'
import { projectStore } from '../../src/renderer/store/projectStore'
import { createImportExportText, IMPORT_IDS } from './importFixtures'

const first: ProjectSummary = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  name: 'University',
  description: 'Student records',
  revision: 2,
  createdAt: '2026-11-21T00:00:00Z',
  updatedAt: '2026-11-21T00:00:00Z',
}

const second: ProjectSummary = {
  id: '223e4567-e89b-42d3-a456-426614174000',
  name: 'Library',
  description: 'Book loans',
  revision: 1,
  createdAt: '2026-11-21T00:00:00Z',
  updatedAt: '2026-11-21T00:00:00Z',
}

async function seedProjects(projects: ProjectSummary[]): Promise<void> {
  window.relatix = {
    api: {
      request: vi.fn().mockResolvedValue({ ok: true, status: 200, data: projects }),
    },
  }
  await projectStore.list()
}

function renderManager(
  onDeleteProject: (projectId: string) => Promise<DeleteProjectResult> = vi
    .fn()
    .mockResolvedValue({ ok: true }),
): { onDeleteProject: ReturnType<typeof vi.fn>; onOpenProject: ReturnType<typeof vi.fn> } {
  const deleteSpy = vi.fn(onDeleteProject)
  const openSpy = vi.fn()
  render(
    <ProjectManager
      currentProjectId={null}
      onBack={vi.fn()}
      onDeleteProject={deleteSpy}
      onNewProject={vi.fn()}
      onOpenProject={openSpy}
      onRefresh={vi.fn()}
    />,
  )
  return { onDeleteProject: deleteSpy, onOpenProject: openSpy }
}

describe('ProjectManager delete flow', () => {
  beforeEach(async () => {
    await seedProjects([])
  })

  it('asks for confirmation, focuses Cancel, and does nothing when cancelled', async () => {
    await seedProjects([first])
    const user = userEvent.setup()
    const { onDeleteProject } = renderManager()

    await user.click(screen.getByRole('button', { name: `Delete ${first.name}` }))

    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent(`Delete “${first.name}”?`)
    expect(dialog).toHaveTextContent('cannot be undone')
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    expect(onDeleteProject).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(onDeleteProject).not.toHaveBeenCalled()
  })

  it('deletes the selected project after confirmation and closes the dialog', async () => {
    await seedProjects([first, second])
    const user = userEvent.setup()
    const { onDeleteProject } = renderManager()

    await user.click(screen.getByRole('button', { name: `Delete ${second.name}` }))
    await user.click(screen.getByRole('button', { name: `Delete ${second.name} permanently` }))

    expect(onDeleteProject).toHaveBeenCalledTimes(1)
    expect(onDeleteProject).toHaveBeenCalledWith(second.id)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('shows an actionable error and keeps the dialog open when deletion fails', async () => {
    await seedProjects([first])
    const user = userEvent.setup()
    renderManager(
      vi.fn().mockResolvedValue({
        ok: false,
        message: 'This project changed since the list was loaded. Refresh the list and try again.',
      }),
    )

    await user.click(screen.getByRole('button', { name: `Delete ${first.name}` }))
    await user.click(screen.getByRole('button', { name: `Delete ${first.name} permanently` }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This project changed since the list was loaded.',
    )
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: `Delete ${first.name} permanently` })).toBeEnabled()
    expect(screen.getByRole('button', { name: `Delete ${first.name}` })).toBeInTheDocument()
  })

  it('closes the confirmation with Escape', async () => {
    await seedProjects([first])
    const user = userEvent.setup()
    const { onDeleteProject } = renderManager()

    await user.click(screen.getByRole('button', { name: `Delete ${first.name}` }))
    fireEvent.keyDown(window, { key: 'Escape' })

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(onDeleteProject).not.toHaveBeenCalled()
  })
})

const IMPORTED_ID = '88888888-8888-4888-8888-888888888888'

function setupImportBridge(existing: ProjectSummary[]): ReturnType<typeof vi.fn> {
  const request = vi
    .fn()
    .mockImplementation((input: { method: string; path: string; body?: unknown }) => {
      if (input.method === 'GET' && input.path === '/api/v1/projects') {
        return Promise.resolve({ ok: true, status: 200, data: existing })
      }
      if (input.method === 'POST' && input.path === '/api/v1/projects') {
        const body = input.body as {
          name: string
          description: string
          schema: ProjectRecord['schema']
          layout: ProjectRecord['layout']
        }
        const record: ProjectRecord = {
          id: IMPORTED_ID,
          name: body.name,
          description: body.description,
          revision: 0,
          createdAt: '2026-11-21T00:00:00Z',
          updatedAt: '2026-11-21T00:00:00Z',
          schema: body.schema,
          layout: body.layout,
        }
        return Promise.resolve({ ok: true, status: 201, data: record })
      }
      return Promise.resolve({ ok: true, status: 200, data: [] })
    })
  window.relatix = {
    api: { request },
    file: { save: vi.fn(), exportPdf: vi.fn(), openJson: vi.fn() },
  }
  return request
}

function mockOpenJson(
  response: ApiResponse<{ canceled: boolean; filePath?: string; text?: string }>,
) {
  return vi.spyOn(FileService.prototype, 'openJson').mockResolvedValue(response)
}

describe('ProjectManager import flow', () => {
  beforeEach(async () => {
    await seedProjects([])
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('imports a valid export, restores schema and diagram verbatim, and offers to open it', async () => {
    const request = setupImportBridge([first])
    mockOpenJson({
      ok: true,
      status: 200,
      data: {
        canceled: false,
        filePath: 'C:\\exports\\project.json',
        text: createImportExportText(),
      },
    })
    const user = userEvent.setup()
    const { onOpenProject } = renderManager()

    await user.click(screen.getByRole('button', { name: 'Import project' }))

    const banner = await screen.findByRole('status')
    expect(banner).toHaveTextContent('Imported “University import”')
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        path: '/api/v1/projects',
        body: expect.objectContaining({
          name: 'University import',
          description: 'Imported canonical schema',
          schema: expect.objectContaining({ documentId: IMPORT_IDS.document }),
          layout: expect.objectContaining({
            schemaDocumentId: IMPORT_IDS.document,
            viewport: { zoom: 1.35, panX: -48.5, panY: 72.25 },
          }),
        }),
      }),
    )
    const createCall = request.mock.calls.find(
      (call) => call[0].method === 'POST' && call[0].path === '/api/v1/projects',
    )
    expect(JSON.parse(createImportExportText()).schema).toEqual(
      (createCall?.[0].body as { schema: unknown }).schema,
    )
    expect(JSON.parse(createImportExportText()).layout).toEqual(
      (createCall?.[0].body as { layout: unknown }).layout,
    )

    await user.click(screen.getByRole('button', { name: 'Open imported University import' }))
    expect(onOpenProject).toHaveBeenCalledWith(IMPORTED_ID)
  })

  it('offers cancel or import as a new copy for duplicate identity without overwriting', async () => {
    const duplicate: ProjectSummary = {
      ...first,
      id: IMPORT_IDS.project,
      name: 'University import',
    }
    const request = setupImportBridge([duplicate])
    mockOpenJson({
      ok: true,
      status: 200,
      data: { canceled: false, text: createImportExportText() },
    })
    const user = userEvent.setup()
    renderManager()

    await user.click(screen.getByRole('button', { name: 'Import project' }))

    const dialog = await screen.findByRole('dialog', { name: 'Import a duplicate project?' })
    expect(dialog).toHaveTextContent('same exported identity')
    expect(dialog).toHaveTextContent('University import (imported)')
    expect(request.mock.calls.filter((call) => call[0].method === 'POST')).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(
      screen.queryByRole('dialog', { name: 'Import a duplicate project?' }),
    ).not.toBeInTheDocument()
    expect(request.mock.calls.filter((call) => call[0].method === 'POST')).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Import project' }))
    await user.click(await screen.findByRole('button', { name: 'Import as a new copy' }))

    await screen.findByRole('status')
    const createCall = request.mock.calls.find(
      (call) => call[0].method === 'POST' && call[0].path === '/api/v1/projects',
    )
    const body = createCall?.[0].body as { name: string; schema: { documentId: string } }
    expect(body.name).toBe('University import (imported)')
    expect(body.schema.documentId).toBe(IMPORT_IDS.document)
  })

  it('shows an actionable error for invalid JSON and never writes to the database', async () => {
    const request = setupImportBridge([first])
    mockOpenJson({ ok: true, status: 200, data: { canceled: false, text: '{not json' } })
    const user = userEvent.setup()
    renderManager()

    await user.click(screen.getByRole('button', { name: 'Import project' }))

    const dialog = await screen.findByRole('alertdialog', { name: 'Import failed' })
    expect(dialog).toHaveTextContent('IMPORT_INVALID_JSON')
    expect(dialog).toHaveTextContent('not valid JSON')
    expect(request.mock.calls.filter((call) => call[0].method === 'POST')).toHaveLength(0)
  })

  it('reports unsupported export versions with a clear message', async () => {
    const request = setupImportBridge([first])
    const unsupported = JSON.parse(createImportExportText()) as Record<string, unknown>
    unsupported.exportVersion = 99
    mockOpenJson({
      ok: true,
      status: 200,
      data: { canceled: false, text: JSON.stringify(unsupported) },
    })
    const user = userEvent.setup()
    renderManager()

    await user.click(screen.getByRole('button', { name: 'Import project' }))

    const dialog = await screen.findByRole('alertdialog', { name: 'Import failed' })
    expect(dialog).toHaveTextContent('IMPORT_UNSUPPORTED_VERSION')
    expect(dialog).toHaveTextContent('Unsupported project export version 99')
    expect(request.mock.calls.filter((call) => call[0].method === 'POST')).toHaveLength(0)
  })

  it('does nothing when the native picker is canceled', async () => {
    const request = setupImportBridge([first])
    mockOpenJson({ ok: true, status: 200, data: { canceled: true } })
    const user = userEvent.setup()
    renderManager()

    await user.click(screen.getByRole('button', { name: 'Import project' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(request.mock.calls.filter((call) => call[0].method === 'POST')).toHaveLength(0)
  })

  it('surfaces a native picker failure', async () => {
    const request = setupImportBridge([first])
    mockOpenJson({
      ok: false,
      status: 501,
      error: { code: 'FILE_IMPORT_UNAVAILABLE', message: 'Native file import is unavailable.' },
    })
    const user = userEvent.setup()
    renderManager()

    await user.click(screen.getByRole('button', { name: 'Import project' }))

    const dialog = await screen.findByRole('alertdialog', { name: 'Import failed' })
    expect(dialog).toHaveTextContent('FILE_IMPORT_UNAVAILABLE')
    expect(dialog).toHaveTextContent('Native file import is unavailable.')
    expect(request.mock.calls.filter((call) => call[0].method === 'POST')).toHaveLength(0)
  })
})
