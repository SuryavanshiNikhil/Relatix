import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiRequest } from '../../src/preload/types'
import { ManualBuilder } from '../../src/renderer/features/manual/ManualBuilder'
import { schemaEditorStore } from '../../src/renderer/store/schemaEditorStore'

function mockBridge(handler: (request: ApiRequest) => unknown) {
  const request = vi.fn().mockImplementation(handler)
  window.relatix = { api: { request } }
  return request
}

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

describe('ManualBuilder', () => {
  beforeEach(() => {
    schemaEditorStore.newProject('Manual project')
    mockBridge((request) => {
      if (request.path === '/api/v1/validate') {
        return validResponse()
      }
      throw new Error(`Unexpected request: ${request.path}`)
    })
  })

  afterEach(() => {
    schemaEditorStore.newProject()
  })

  it('builds entities, keys, and relationships through canonical operations', async () => {
    const user = userEvent.setup()
    render(<ManualBuilder />)

    await user.type(screen.getByLabelText('New entity name'), 'Customer')
    await user.click(screen.getByRole('button', { name: 'Add entity' }))
    expect(await screen.findByRole('button', { name: 'Customer (strong)' })).toBeInTheDocument()

    await user.type(screen.getByLabelText('New attribute name'), 'customer_id')
    await user.selectOptions(screen.getByLabelText('New attribute key status'), 'primary')
    await user.click(screen.getByRole('button', { name: 'Add attribute' }))
    expect(await screen.findByText(/customer_id · simple · primary/)).toBeInTheDocument()

    await user.type(screen.getByLabelText('New entity name'), 'Order')
    await user.click(screen.getByRole('button', { name: 'Add entity' }))
    await user.click(await screen.findByRole('button', { name: 'Order (strong)' }))
    await user.type(screen.getByLabelText('New attribute name'), 'order_id')
    await user.selectOptions(screen.getByLabelText('New attribute key status'), 'primary')
    await user.click(screen.getByRole('button', { name: 'Add attribute' }))
    expect(await screen.findByText(/order_id · simple · primary/)).toBeInTheDocument()

    await user.type(screen.getByLabelText('New relationship name'), 'Places')
    await user.selectOptions(screen.getByLabelText('First endpoint participation'), 'mandatory')
    await user.selectOptions(screen.getByLabelText('Second endpoint participation'), 'mandatory')
    await user.click(screen.getByRole('button', { name: 'Add relationship' }))

    expect(await screen.findByRole('button', { name: 'Places · 1:M' })).toBeInTheDocument()
    const state = schemaEditorStore.getState()
    expect(state.schema.entities?.map((entity) => entity.name)).toEqual(['Customer', 'Order'])
    expect(state.schema.entities?.[0]?.attributes?.[0]?.keyStatus).toBe('primary')
    expect(state.schema.relationships?.[0]?.name).toBe('Places')
    expect(
      state.schema.relationships?.[0]?.endpoints?.map((endpoint) => endpoint.participation),
    ).toEqual(['mandatory', 'mandatory'])
  }, 15000)

  it('adds Student to the builder and keeps the canonical entity after validation', async () => {
    const request = mockBridge((validationRequest) => {
      if (validationRequest.path === '/api/v1/validate') {
        return {
          ok: true,
          status: 200,
          data: {
            schemaVersion: 1,
            issues: [
              {
                code: 'ENT001',
                message: 'Strong entity must have at least one primary key attribute.',
                severity: 'error',
                target: { kind: 'entity' },
              },
              {
                code: 'SCH006',
                message: 'Entity has no attributes.',
                severity: 'error',
                target: { kind: 'entity' },
              },
            ],
            errorCount: 2,
            warningCount: 0,
            isValid: false,
          },
        }
      }
      throw new Error(`Unexpected request: ${validationRequest.path}`)
    })
    const user = userEvent.setup()
    render(<ManualBuilder />)

    await user.type(screen.getByLabelText('New entity name'), 'Student')
    await user.click(screen.getByRole('button', { name: 'Add entity' }))

    expect(await screen.findByRole('button', { name: 'Student (strong)' })).toBeInTheDocument()
    expect(schemaEditorStore.getState().schema.entities?.map((entity) => entity.name)).toEqual([
      'Student',
    ])
    expect(
      await screen.findByText('Strong entity must have at least one primary key attribute.'),
    ).toBeInTheDocument()
    expect(await screen.findByText('Entity has no attributes.')).toBeInTheDocument()
    expect(
      request.mock.calls.filter(([bridgeRequest]) => bridgeRequest.path === '/api/v1/validate'),
    ).not.toHaveLength(0)
  }, 15000)

  it('shows validation issues returned through the IPC bridge', async () => {
    mockBridge((request) => {
      if (request.path === '/api/v1/validate') {
        return {
          ok: true,
          status: 200,
          data: {
            schemaVersion: 1,
            issues: [
              {
                code: 'ENT001',
                message: 'A strong entity requires a primary key.',
                severity: 'error',
                target: { id: 'entity-1', kind: 'entity' },
              },
            ],
            errorCount: 1,
            warningCount: 0,
            isValid: false,
          },
        }
      }
      throw new Error(`Unexpected request: ${request.path}`)
    })
    const user = userEvent.setup()
    render(<ManualBuilder />)

    await user.type(screen.getByLabelText('New entity name'), 'Customer')
    await user.click(screen.getByRole('button', { name: 'Add entity' }))

    expect(await screen.findByText('A strong entity requires a primary key.')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Validation issues' })).toBeInTheDocument()
  })
})
