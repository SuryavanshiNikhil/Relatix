import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../../src/renderer/app/App'
import { schemaEditorStore } from '../../src/renderer/store/schemaEditorStore'
import { preferencesStore } from '../../src/renderer/store/preferencesStore'
import type { ApiResponse, ProjectSummary, RecoverySummary } from '../../src/preload/types'

const healthPayload = {
  status: 'ok',
  appName: 'Relatix',
  appVersion: '0.1.0',
  backendVersion: '0.1.0',
  schemaVersion: 1,
  layoutVersion: 1,
  pythonVersion: '3.13.17',
}

function mockRequest(response: ApiResponse<unknown>) {
  const request = vi.fn().mockImplementation((apiRequest: { path: string }) => {
    if (apiRequest.path === '/api/v1/projects') {
      return Promise.resolve({ ok: true, status: 200, data: [] })
    }
    return Promise.resolve(response)
  })
  window.relatix = { api: { request } }
  return request
}

describe('App', () => {
  beforeEach(() => {
    preferencesStore.reset()
    schemaEditorStore.newProject('Test project')
  })

  it('opens Home after the splash screen and returns to Home from other views', async () => {
    mockRequest({ ok: true, status: 200, data: healthPayload })
    const user = userEvent.setup()

    render(<App />)

    expect(screen.getByRole('dialog', { name: 'Starting Relatix' })).toBeInTheDocument()
    await waitFor(
      () => {
        expect(screen.getByRole('region', { name: 'Relatix home' })).toBeInTheDocument()
      },
      { timeout: 8000 },
    )
    expect(screen.getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page')

    await user.click(screen.getByRole('button', { name: 'Manual builder' }))
    expect(screen.queryByRole('region', { name: 'Relatix home' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Manual schema builder' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Home' }))
    expect(screen.getByRole('region', { name: 'Relatix home' })).toBeInTheDocument()
  })

  it('opens and closes the keyboard shortcut reference', async () => {
    mockRequest({ ok: true, status: 200, data: healthPayload })
    const user = userEvent.setup()
    render(<App />)

    await screen.findByText('Connected')
    const splash = screen.queryByRole('dialog', { name: 'Starting Relatix' })
    if (splash) {
      await waitFor(
        () => {
          expect(screen.queryByRole('dialog', { name: 'Starting Relatix' })).not.toBeInTheDocument()
        },
        { timeout: 8000 },
      )
    }

    await user.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }))
    expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Keyboard shortcuts' })).not.toBeInTheDocument()
    })
  })

  it('undoes schema edits with Ctrl+Z but leaves text-field undo native', async () => {
    mockRequest({ ok: true, status: 200, data: healthPayload })
    render(<App />)

    await screen.findByText('Connected')
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true })
    expect(schemaEditorStore.getState().schema.entities ?? []).toHaveLength(0)

    expect(schemaEditorStore.addEntity({ name: 'Order' })).toBe(true)
    const input = screen.getByLabelText('Project name')
    fireEvent.keyDown(input, { key: 'z', ctrlKey: true })
    expect(schemaEditorStore.getState().schema.entities ?? []).toHaveLength(1)
  })

  it('renders authenticated backend health through the IPC bridge', async () => {
    const request = mockRequest({ ok: true, status: 200, data: healthPayload })

    render(<App />)

    expect(await screen.findByText('Connected')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Relatix' })).toBeInTheDocument()
    expect(screen.getByText('v0.1.0')).toBeInTheDocument()
    expect(screen.getByText('3.13.17')).toBeInTheDocument()
    expect(request).toHaveBeenCalledWith({ method: 'GET', path: '/api/v1/health' })
  })

  it('shows an actionable error when the backend rejects the request', async () => {
    mockRequest({
      ok: false,
      status: 401,
      error: { code: 'UNAUTHORIZED', message: 'A valid Relatix token is required.' },
    })

    render(<App />)

    expect(await screen.findByText('A valid Relatix token is required.')).toBeInTheDocument()
    expect(screen.getByText('Unavailable')).toBeInTheDocument()
  })

  it('can recheck the backend connection with visible feedback', async () => {
    let healthCalls = 0
    const request = vi.fn().mockImplementation((apiRequest: { path: string }) => {
      if (apiRequest.path === '/api/v1/health') {
        healthCalls += 1
        if (healthCalls === 1) {
          return Promise.resolve({ ok: true, status: 200, data: healthPayload })
        }
        return new Promise((resolve) => {
          setTimeout(() => resolve({ ok: true, status: 200, data: healthPayload }), 50)
        })
      }
      return Promise.resolve({ ok: true, status: 200, data: [] })
    })
    window.relatix = { api: { request } }
    const user = userEvent.setup()

    render(<App />)
    await screen.findByText('Connected')
    expect(screen.getByText(/Last checked/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Check backend' }))
    expect(await screen.findByText('Checking backend')).toBeInTheDocument()
    expect(await screen.findByText(/Last checked/)).toBeInTheDocument()
    expect(healthCalls).toBe(2)
  })

  it('runs Auto Layout from the diagram workspace and updates the visible layout', async () => {
    const request = vi.fn().mockImplementation((apiRequest) => {
      if (apiRequest.path === '/api/v1/validate') {
        return Promise.resolve({
          ok: true,
          status: 200,
          data: {
            schemaVersion: 1,
            issues: [],
            errorCount: 0,
            warningCount: 0,
            isValid: true,
          },
        })
      }
      if (apiRequest.path === '/api/v1/projects') {
        return Promise.resolve({ ok: true, status: 200, data: [] })
      }
      return Promise.resolve({ ok: true, status: 200, data: healthPayload })
    })
    window.relatix = { api: { request } }
    const user = userEvent.setup()
    schemaEditorStore.newProject('Auto layout project')
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)
    expect(schemaEditorStore.addEntity({ name: 'Order' })).toBe(true)
    const before = schemaEditorStore.getState().layout

    render(<App />)
    await screen.findByText('Connected')
    await user.click(screen.getByRole('button', { name: 'Diagram' }))
    await user.click(screen.getByRole('button', { name: 'Auto Layout' }))

    await waitFor(() => {
      expect(schemaEditorStore.getState().layout).not.toEqual(before)
    })
    expect(schemaEditorStore.getState().layoutBusy).toBe(false)
    expect(screen.getByTestId('chen-diagram')).toBeInTheDocument()
  })

  it('opens the live diagram workspace from the view tabs', async () => {
    mockRequest({ ok: true, status: 200, data: healthPayload })
    const user = userEvent.setup()

    render(<App />)
    await screen.findByText('Connected')
    await user.click(screen.getByRole('button', { name: 'Diagram' }))

    expect(screen.getByRole('region', { name: 'Chen ER diagram workspace' })).toBeInTheDocument()
    expect(
      screen.getByText('Add an entity or relationship to render the diagram.'),
    ).toBeInTheDocument()
  })

  it('opens the export workspace from the workspace toolbar export navigation', async () => {
    mockRequest({ ok: true, status: 200, data: healthPayload })
    const user = userEvent.setup()

    render(<App />)
    await screen.findByText('Connected')
    await waitFor(() => {
      expect(screen.getByRole('region', { name: 'Relatix home' })).toBeInTheDocument()
    })

    const exportButtons = screen.getAllByRole('button', { name: 'Export' })
    expect(exportButtons).toHaveLength(2)
    const toolbarExport = exportButtons.at(-1)
    if (toolbarExport) {
      await user.click(toolbarExport)
    }

    expect(screen.getByRole('region', { name: 'Export workspace' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Export SVG' })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Include cardinality' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('saves the project with Ctrl+S', async () => {
    const state = schemaEditorStore.getState()
    const project = {
      id: '123e4567-e89b-42d3-a456-426614174000',
      name: state.name,
      description: state.description,
      revision: 1,
      createdAt: '2026-11-21T00:00:00Z',
      updatedAt: '2026-11-21T00:00:00Z',
      schema: state.schema,
      layout: state.layout,
    }
    const request = vi.fn().mockImplementation((apiRequest: { method: string; path: string }) => {
      if (apiRequest.path === '/api/v1/health') {
        return Promise.resolve({ ok: true, status: 200, data: healthPayload })
      }
      if (apiRequest.path === '/api/v1/projects' && apiRequest.method === 'GET') {
        return Promise.resolve({ ok: true, status: 200, data: [] })
      }
      if (apiRequest.path === '/api/v1/validate') {
        return Promise.resolve({
          ok: true,
          status: 200,
          data: {
            schemaVersion: 1,
            issues: [],
            errorCount: 0,
            warningCount: 0,
            isValid: true,
          },
        })
      }
      if (apiRequest.path === '/api/v1/projects' && apiRequest.method === 'POST') {
        return Promise.resolve({ ok: true, status: 201, data: project })
      }
      return Promise.resolve({
        ok: false,
        status: 404,
        error: { code: 'NOT_FOUND', message: 'Unexpected request.' },
      })
    })
    window.relatix = { api: { request } }
    const user = userEvent.setup()

    render(<App />)
    await screen.findByText('Connected')
    fireEvent.keyDown(window, { key: 's', ctrlKey: true })

    await waitFor(() => {
      expect(request).toHaveBeenCalledWith(
        expect.objectContaining({ method: 'POST', path: '/api/v1/projects' }),
      )
    })
    await waitFor(() => {
      expect(screen.getByTestId('save-status')).toHaveTextContent(/^saved · No unsaved changes/)
    })
    await user.click(screen.getByRole('button', { name: 'New project' }))
    expect(screen.getByLabelText('Project name')).toHaveValue('Untitled project')
    expect(screen.getByRole('button', { name: 'Create project' })).toBeEnabled()
  })

  it('explains why an invalid project was not created', async () => {
    const request = vi.fn().mockImplementation((apiRequest: { method: string; path: string }) => {
      if (apiRequest.path === '/api/v1/health') {
        return Promise.resolve({ ok: true, status: 200, data: healthPayload })
      }
      if (apiRequest.path === '/api/v1/projects' && apiRequest.method === 'GET') {
        return Promise.resolve({ ok: true, status: 200, data: [] })
      }
      if (apiRequest.path === '/api/v1/validate') {
        return Promise.resolve({
          ok: true,
          status: 200,
          data: {
            schemaVersion: 1,
            issues: [
              {
                code: 'SCH001',
                severity: 'error',
                message: 'A schema needs at least one entity.',
                target: { kind: 'schema' },
              },
            ],
            errorCount: 1,
            warningCount: 0,
            isValid: false,
          },
        })
      }
      return Promise.resolve({ ok: true, status: 201, data: {} })
    })
    window.relatix = { api: { request } }
    const user = userEvent.setup()

    render(<App />)
    await screen.findByText('Connected')
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('was not created')
    expect(alert).toHaveTextContent('1 error')
    expect(request).not.toHaveBeenCalledWith(
      expect.objectContaining({ method: 'POST', path: '/api/v1/projects' }),
    )
  })

  it('adds Student and reports both missing requirements when creation is blocked', async () => {
    const request = vi.fn().mockImplementation((apiRequest: { method: string; path: string }) => {
      if (apiRequest.path === '/api/v1/health') {
        return Promise.resolve({ ok: true, status: 200, data: healthPayload })
      }
      if (apiRequest.path === '/api/v1/projects' && apiRequest.method === 'GET') {
        return Promise.resolve({ ok: true, status: 200, data: [] })
      }
      if (apiRequest.path === '/api/v1/validate') {
        return Promise.resolve({
          ok: true,
          status: 200,
          data: {
            schemaVersion: 1,
            issues: [
              {
                code: 'ENT001',
                severity: 'error',
                message: 'Strong entity must have at least one primary key attribute.',
                target: { kind: 'entity' },
              },
              {
                code: 'SCH006',
                severity: 'error',
                message: 'Entity has no attributes.',
                target: { kind: 'entity' },
              },
            ],
            errorCount: 2,
            warningCount: 0,
            isValid: false,
          },
        })
      }
      return Promise.resolve({ ok: true, status: 201, data: {} })
    })
    window.relatix = { api: { request } }
    const user = userEvent.setup()

    render(<App />)
    await screen.findByText('Connected')
    await user.click(screen.getByRole('button', { name: 'Manual builder' }))
    await user.type(screen.getByLabelText('New entity name'), 'Student')
    await user.click(screen.getByRole('button', { name: 'Add entity' }))
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    expect(await screen.findByRole('button', { name: 'Student (strong)' })).toBeInTheDocument()
    expect(schemaEditorStore.getState().schema.entities?.map((entity) => entity.name)).toEqual([
      'Student',
    ])
    expect(await screen.findByTestId('validation-summary')).toHaveTextContent('2 error(s)')
    expect(screen.getByTestId('validation-summary')).toHaveTextContent(
      'Strong entity must have at least one primary key attribute.',
    )
    expect(screen.getByTestId('validation-summary')).toHaveTextContent('Entity has no attributes.')
    expect(request).not.toHaveBeenCalledWith(
      expect.objectContaining({ method: 'POST', path: '/api/v1/projects' }),
    )
  }, 15000)

  it('creates a valid Student project after the primary key is added', async () => {
    const request = vi.fn().mockImplementation((apiRequest: { method: string; path: string }) => {
      if (apiRequest.path === '/api/v1/health') {
        return Promise.resolve({ ok: true, status: 200, data: healthPayload })
      }
      if (apiRequest.path === '/api/v1/projects' && apiRequest.method === 'GET') {
        return Promise.resolve({ ok: true, status: 200, data: [] })
      }
      if (apiRequest.path === '/api/v1/validate') {
        return Promise.resolve({
          ok: true,
          status: 200,
          data: {
            schemaVersion: 1,
            issues: [],
            errorCount: 0,
            warningCount: 0,
            isValid: true,
          },
        })
      }
      if (apiRequest.path === '/api/v1/projects' && apiRequest.method === 'POST') {
        const state = schemaEditorStore.getState()
        return Promise.resolve({
          ok: true,
          status: 201,
          data: {
            id: '123e4567-e89b-42d3-a456-426614174000',
            name: state.name,
            description: state.description,
            revision: 1,
            createdAt: '2026-11-21T00:00:00Z',
            updatedAt: '2026-11-21T00:00:00Z',
            schema: state.schema,
            layout: state.layout,
          },
        })
      }
      return Promise.resolve({ ok: false, status: 404, error: { code: 'NOT_FOUND' } })
    })
    window.relatix = { api: { request } }
    const user = userEvent.setup()

    render(<App />)
    await screen.findByText('Connected')
    await user.click(screen.getByRole('button', { name: 'Manual builder' }))
    await user.type(screen.getByLabelText('New entity name'), 'Student')
    await user.click(screen.getByRole('button', { name: 'Add entity' }))
    await user.type(screen.getByLabelText('New attribute name'), 'student_id')
    await user.selectOptions(screen.getByLabelText('New attribute key status'), 'primary')
    await user.click(screen.getByRole('button', { name: 'Add attribute' }))
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    await waitFor(() => {
      expect(schemaEditorStore.getState().project).not.toBeNull()
    })
    const state = schemaEditorStore.getState()
    expect(state.schema.entities?.[0]?.name).toBe('Student')
    expect(state.schema.entities?.[0]?.attributes?.[0]?.name).toBe('student_id')
    expect(state.schema.entities?.[0]?.attributes?.[0]?.keyStatus).toBe('primary')
    expect(state.saveStatus).toBe('saved')
  }, 15000)

  it('guards unsaved changes when another project is requested', async () => {
    mockRequest({ ok: true, status: 200, data: healthPayload })
    const user = userEvent.setup()
    schemaEditorStore.newProject('Unsaved project')
    expect(schemaEditorStore.addEntity({ name: 'Customer' })).toBe(true)

    render(<App />)
    await screen.findByText('Connected')
    await user.click(screen.getByRole('button', { name: 'New project' }))

    const dialog = await screen.findByRole('dialog', { name: 'Unsaved changes' })
    expect(dialog).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog', { name: 'Unsaved changes' })).not.toBeInTheDocument()
  })

  it('offers explicit recovery actions when a journal entry is present', async () => {
    mockRequest({ ok: true, status: 200, data: healthPayload })
    const entry: RecoverySummary = {
      journalSequence: 1,
      projectId: '123e4567-e89b-42d3-a456-426614174000',
      projectName: 'University',
      baseRevision: 2,
      schemaVersion: 1,
      layoutVersion: 1,
      savedAt: '2026-11-21T12:00:00Z',
      integrity: 'valid',
      checksumValid: true,
      validation: { isValid: false, errorCount: 1, warningCount: 0 },
    }
    window.relatix = {
      api: { request: vi.fn().mockResolvedValue({ ok: true, status: 200, data: [] }) },
      recovery: {
        write: vi.fn(),
        list: vi.fn().mockResolvedValue({ ok: true, status: 200, data: [entry] }),
        read: vi.fn(),
        inspect: vi.fn(),
        discard: vi.fn().mockResolvedValue({ ok: true, status: 200, data: { discarded: true } }),
      },
    }

    render(<App />)

    expect(await screen.findByRole('dialog', { name: 'Crash recovery' })).toBeInTheDocument()
    expect(screen.getByText('University')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Review recovered edits' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'View recovery data' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Discard recovery data' })).toBeEnabled()
  })

  it('shows refresh feedback and opens a saved project from the Projects view', async () => {
    const state = schemaEditorStore.getState()
    const projectId = '123e4567-e89b-42d3-a456-426614174000'
    const summary: ProjectSummary = {
      id: projectId,
      name: 'Stored project',
      description: '',
      revision: 1,
      createdAt: '2026-11-21T00:00:00Z',
      updatedAt: '2026-11-21T00:00:00Z',
    }
    const record = { ...summary, schema: state.schema, layout: state.layout }
    let listCalls = 0
    const request = vi.fn().mockImplementation((apiRequest: { method: string; path: string }) => {
      if (apiRequest.path === '/api/v1/health') {
        return Promise.resolve({ ok: true, status: 200, data: healthPayload })
      }
      if (apiRequest.path === '/api/v1/validate') {
        return Promise.resolve({
          ok: true,
          status: 200,
          data: {
            schemaVersion: 1,
            issues: [],
            errorCount: 0,
            warningCount: 0,
            isValid: true,
          },
        })
      }
      if (apiRequest.path === '/api/v1/projects' && apiRequest.method === 'GET') {
        listCalls += 1
        if (listCalls === 1) {
          return Promise.resolve({ ok: true, status: 200, data: [summary] })
        }
        return new Promise((resolve) => {
          setTimeout(() => resolve({ ok: true, status: 200, data: [summary] }), 300)
        })
      }
      if (apiRequest.path === `/api/v1/projects/${projectId}` && apiRequest.method === 'GET') {
        return Promise.resolve({ ok: true, status: 200, data: record })
      }
      return Promise.resolve({
        ok: false,
        status: 404,
        error: { code: 'NOT_FOUND', message: 'Unexpected request.' },
      })
    })
    window.relatix = { api: { request } }
    const user = userEvent.setup()

    render(<App />)
    await screen.findByText('Connected')
    await waitFor(() => expect(listCalls).toBe(1))
    await user.click(screen.getByRole('button', { name: 'Projects' }))

    const openButton = await screen.findByRole('button', { name: 'Open Stored project' })
    await user.click(screen.getByRole('button', { name: 'Refresh projects' }))
    expect(await screen.findByTestId('project-refresh-status')).toHaveTextContent(
      'Refreshing the project list…',
    )
    expect(screen.getByTestId('save-status')).toBeInTheDocument()
    await waitFor(() => expect(listCalls).toBe(2))

    await user.click(openButton)
    await waitFor(() => {
      expect(schemaEditorStore.getState().name).toBe('Stored project')
    })
    expect(screen.getByRole('button', { name: 'Manual builder' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('deletes the open project from the project library and resets the editor', async () => {
    const projectId = '123e4567-e89b-42d3-a456-426614174000'
    const state = schemaEditorStore.getState()
    const summary: ProjectSummary = {
      id: projectId,
      name: 'Stored project',
      description: '',
      revision: 1,
      createdAt: '2026-11-21T00:00:00Z',
      updatedAt: '2026-11-21T00:00:00Z',
    }
    const record = { ...summary, schema: state.schema, layout: state.layout }
    let deleted = false
    const request = vi.fn().mockImplementation((apiRequest: { method: string; path: string }) => {
      if (apiRequest.path === '/api/v1/health') {
        return Promise.resolve({ ok: true, status: 200, data: healthPayload })
      }
      if (apiRequest.path === '/api/v1/validate') {
        return Promise.resolve({
          ok: true,
          status: 200,
          data: {
            schemaVersion: 1,
            issues: [],
            errorCount: 0,
            warningCount: 0,
            isValid: true,
          },
        })
      }
      if (apiRequest.path === '/api/v1/projects' && apiRequest.method === 'GET') {
        return Promise.resolve({ ok: true, status: 200, data: deleted ? [] : [summary] })
      }
      if (apiRequest.path === `/api/v1/projects/${projectId}` && apiRequest.method === 'GET') {
        return Promise.resolve({ ok: true, status: 200, data: record })
      }
      if (apiRequest.path === `/api/v1/projects/${projectId}` && apiRequest.method === 'DELETE') {
        deleted = true
        return Promise.resolve({
          ok: true,
          status: 200,
          data: { deleted: true, id: projectId },
        })
      }
      return Promise.resolve({
        ok: false,
        status: 404,
        error: { code: 'NOT_FOUND', message: 'Unexpected request.' },
      })
    })
    window.relatix = { api: { request } }
    const user = userEvent.setup()

    render(<App />)
    await screen.findByText('Connected')
    await user.click(screen.getByRole('button', { name: 'Projects' }))
    await user.click(await screen.findByRole('button', { name: 'Open Stored project' }))
    await waitFor(() => expect(schemaEditorStore.getState().name).toBe('Stored project'))

    await user.click(screen.getByRole('button', { name: 'Projects' }))
    await user.click(screen.getByRole('button', { name: 'Delete Stored project' }))
    await user.click(screen.getByRole('button', { name: 'Delete Stored project permanently' }))

    await waitFor(() => {
      expect(request).toHaveBeenCalledWith({
        method: 'DELETE',
        path: `/api/v1/projects/${projectId}`,
        body: { expectedRevision: 1 },
      })
    })
    await waitFor(() => expect(schemaEditorStore.getState().project).toBeNull())
    expect(schemaEditorStore.getState().name).toBe('Untitled project')
    expect(await screen.findByText('Your library is empty')).toBeInTheDocument()
  })

  it('keeps the open project when deleting a different saved project', async () => {
    const openId = '123e4567-e89b-42d3-a456-426614174000'
    const otherId = '223e4567-e89b-42d3-a456-426614174000'
    const state = schemaEditorStore.getState()
    const openSummary: ProjectSummary = {
      id: openId,
      name: 'Open project',
      description: '',
      revision: 1,
      createdAt: '2026-11-21T00:00:00Z',
      updatedAt: '2026-11-21T00:00:00Z',
    }
    const otherSummary: ProjectSummary = {
      id: otherId,
      name: 'Other project',
      description: '',
      revision: 4,
      createdAt: '2026-11-21T00:00:00Z',
      updatedAt: '2026-11-21T00:00:00Z',
    }
    const record = { ...openSummary, schema: state.schema, layout: state.layout }
    let deleted = false
    const request = vi.fn().mockImplementation((apiRequest: { method: string; path: string }) => {
      if (apiRequest.path === '/api/v1/health') {
        return Promise.resolve({ ok: true, status: 200, data: healthPayload })
      }
      if (apiRequest.path === '/api/v1/validate') {
        return Promise.resolve({
          ok: true,
          status: 200,
          data: {
            schemaVersion: 1,
            issues: [],
            errorCount: 0,
            warningCount: 0,
            isValid: true,
          },
        })
      }
      if (apiRequest.path === '/api/v1/projects' && apiRequest.method === 'GET') {
        return Promise.resolve({
          ok: true,
          status: 200,
          data: deleted ? [openSummary] : [openSummary, otherSummary],
        })
      }
      if (apiRequest.path === `/api/v1/projects/${openId}` && apiRequest.method === 'GET') {
        return Promise.resolve({ ok: true, status: 200, data: record })
      }
      if (apiRequest.path === `/api/v1/projects/${otherId}` && apiRequest.method === 'DELETE') {
        deleted = true
        return Promise.resolve({
          ok: true,
          status: 200,
          data: { deleted: true, id: otherId },
        })
      }
      return Promise.resolve({
        ok: false,
        status: 404,
        error: { code: 'NOT_FOUND', message: 'Unexpected request.' },
      })
    })
    window.relatix = { api: { request } }
    const user = userEvent.setup()

    render(<App />)
    await screen.findByText('Connected')
    await user.click(screen.getByRole('button', { name: 'Projects' }))
    await user.click(await screen.findByRole('button', { name: 'Open Open project' }))
    await waitFor(() => expect(schemaEditorStore.getState().name).toBe('Open project'))

    await user.click(screen.getByRole('button', { name: 'Projects' }))
    await user.click(screen.getByRole('button', { name: 'Delete Other project' }))
    await user.click(screen.getByRole('button', { name: 'Delete Other project permanently' }))

    await waitFor(() => {
      expect(request).toHaveBeenCalledWith({
        method: 'DELETE',
        path: `/api/v1/projects/${otherId}`,
        body: { expectedRevision: 4 },
      })
    })
    await waitFor(() => expect(screen.queryByText('Other project')).not.toBeInTheDocument())
    expect(schemaEditorStore.getState().project?.id).toBe(openId)
    expect(schemaEditorStore.getState().name).toBe('Open project')
  })

  it('does not allow recovery review against a newer saved revision', async () => {
    const projectId = '123e4567-e89b-42d3-a456-426614174000'
    const saved: ProjectSummary = {
      id: projectId,
      name: 'University',
      description: '',
      revision: 4,
      createdAt: '2026-11-21T00:00:00Z',
      updatedAt: '2026-11-21T13:00:00Z',
    }
    const entry: RecoverySummary = {
      journalSequence: 2,
      projectId,
      projectName: 'University',
      baseRevision: 2,
      schemaVersion: 1,
      layoutVersion: 1,
      savedAt: '2026-11-21T12:00:00Z',
      integrity: 'valid',
      checksumValid: true,
      validation: { isValid: false, errorCount: 1, warningCount: 0 },
    }
    window.relatix = {
      api: {
        request: vi.fn().mockResolvedValue({ ok: true, status: 200, data: [saved] }),
      },
      recovery: {
        write: vi.fn(),
        list: vi.fn().mockResolvedValue({ ok: true, status: 200, data: [entry] }),
        read: vi.fn(),
        inspect: vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          data: {
            snapshot: {
              ...entry,
              journalVersion: 1,
              schema: {},
              layout: {},
              checksum: '0'.repeat(64),
            },
            checksumValid: true,
          },
        }),
        discard: vi.fn().mockResolvedValue({ ok: true, status: 200, data: { discarded: true } }),
      },
    }

    render(<App />)

    const dialog = await screen.findByRole('dialog', { name: 'Crash recovery' })
    expect(dialog).toHaveTextContent('advanced beyond recovery base revision 2')
    expect(screen.getByRole('button', { name: 'Review recovered edits' })).toBeDisabled()
    await userEvent.setup().click(screen.getByRole('button', { name: 'View recovery data' }))
    expect(await screen.findByRole('dialog', { name: 'Recovery review' })).toHaveTextContent(
      'Recovery data (read-only)',
    )
  })
})
