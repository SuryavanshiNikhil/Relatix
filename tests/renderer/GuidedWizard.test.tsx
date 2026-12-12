import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiRequest, ProjectRecord } from '../../src/preload/types'
import { GuidedWizard } from '../../src/renderer/features/wizard/GuidedWizard'
import { schemaEditorStore } from '../../src/renderer/store/schemaEditorStore'

function validResponse(): unknown {
  return {
    ok: true,
    status: 200,
    data: {
      schemaVersion: 1,
      issues: [],
      errorCount: 0,
      warningCount: 0,
      isValid: true,
    },
  }
}

function projectRecord(): ProjectRecord {
  const state = schemaEditorStore.getState()
  return {
    id: '123e4567-e89b-42d3-a456-426614174000',
    name: state.name,
    description: state.description,
    revision: 0,
    createdAt: '2026-11-21T00:00:00Z',
    updatedAt: '2026-11-21T00:00:00Z',
    schema: state.schema,
    layout: state.layout,
  }
}

function mockBridge(handler: (request: ApiRequest) => unknown) {
  const request = vi.fn().mockImplementation(handler)
  window.relatix = { api: { request } }
  return request
}

describe('GuidedWizard', () => {
  beforeEach(() => {
    schemaEditorStore.newProject('Untitled project')
    mockBridge((request) => {
      if (request.path === '/api/v1/validate') {
        return validResponse()
      }
      if (request.method === 'POST' && request.path === '/api/v1/projects') {
        return { ok: true, status: 201, data: projectRecord() }
      }
      throw new Error(`Unexpected request: ${request.method} ${request.path}`)
    })
  })

  afterEach(() => {
    schemaEditorStore.newProject()
  })

  it('guides input through all steps and creates the same canonical schema', async () => {
    const user = userEvent.setup()
    render(<GuidedWizard />)

    const nameInput = screen.getByLabelText('Wizard project name')
    fireEvent.change(nameInput, { target: { value: 'Wizard project' } })
    await user.click(screen.getByRole('button', { name: 'Next' }))

    await user.type(screen.getByLabelText('Wizard entity name'), 'Customer')
    await user.click(screen.getByRole('button', { name: 'Add entity' }))
    await user.type(screen.getByLabelText('Wizard entity name'), 'Order')
    await user.click(screen.getByRole('button', { name: 'Add entity' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))

    await user.type(screen.getByLabelText('Wizard attribute name'), 'customer_id')
    await user.selectOptions(screen.getByLabelText('Wizard attribute key'), 'primary')
    await user.click(screen.getByRole('button', { name: 'Add attribute' }))
    await user.selectOptions(
      screen.getByLabelText('Wizard attribute entity'),
      schemaEditorStore.getState().schema.entities?.[1]?.id ?? '',
    )
    await user.type(screen.getByLabelText('Wizard attribute name'), 'order_id')
    await user.selectOptions(screen.getByLabelText('Wizard attribute key'), 'primary')
    await user.click(screen.getByRole('button', { name: 'Add attribute' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))

    await user.type(screen.getByLabelText('Wizard relationship name'), 'Places')
    await user.selectOptions(screen.getByLabelText('Wizard first participation'), 'mandatory')
    await user.selectOptions(screen.getByLabelText('Wizard second participation'), 'mandatory')
    await user.click(screen.getByRole('button', { name: 'Add relationship' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))

    expect(await screen.findByText('Review schema')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Validate schema' }))

    const stateBeforeSave = schemaEditorStore.getState()
    expect(stateBeforeSave.name).toBe('Wizard project')
    expect(stateBeforeSave.schema.entities?.map((entity) => entity.name)).toEqual([
      'Customer',
      'Order',
    ])
    expect(stateBeforeSave.schema.relationships?.[0]?.name).toBe('Places')

    await user.click(screen.getByRole('button', { name: 'Create project' }))

    await waitFor(() => {
      expect(schemaEditorStore.getState().project).not.toBeNull()
    })
    expect(schemaEditorStore.getState().saveStatus).toBe('saved')
  }, 15000)

  it('allows returning to earlier answers without losing entered data', async () => {
    const user = userEvent.setup()
    render(<GuidedWizard />)

    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.type(screen.getByLabelText('Wizard entity name'), 'Customer')
    await user.click(screen.getByRole('button', { name: 'Add entity' }))
    await user.click(screen.getByRole('button', { name: 'Back' }))

    expect(await screen.findByLabelText('Wizard project name')).toHaveValue('Untitled project')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Customer (strong)')).toBeInTheDocument()
  })
})
