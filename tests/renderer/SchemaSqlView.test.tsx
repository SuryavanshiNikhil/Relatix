import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SchemaSqlView } from '../../src/renderer/features/schema/SchemaSqlView'
import type { ValidationIssue } from '../../src/renderer/domain/schema/types'
import { schemaEditorStore } from '../../src/renderer/store/schemaEditorStore'

const generateMock = vi.hoisted(() => vi.fn())

vi.mock('../../src/renderer/services/sqlService', () => {
  class SqlServiceMock {
    generate = generateMock
  }
  return { SqlService: SqlServiceMock }
})

const warning = {
  code: 'SQL001',
  message: 'Mandatory participation is not enforceable on this relationship.',
  severity: 'warning',
  target: { kind: 'schema' },
} as unknown as ValidationIssue

describe('SchemaSqlView', () => {
  beforeEach(() => {
    generateMock.mockReset()
    schemaEditorStore.newProject('SQL view project')
  })

  it('shows the canonical schema JSON in the schema tab', async () => {
    const user = userEvent.setup()
    render(<SchemaSqlView />)

    expect(screen.getByRole('heading', { name: 'SQL & schema' })).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Schema JSON' }))

    expect(screen.getByRole('tabpanel', { name: 'Canonical schema JSON' })).toHaveTextContent(
      '"schemaVersion": 1',
    )
  })

  it('generates SQL from the live schema and shows backend warnings', async () => {
    const user = userEvent.setup()
    generateMock.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        sql: 'CREATE TABLE student (student_id TEXT NOT NULL PRIMARY KEY);',
        warnings: [warning],
        validation: null,
      },
    })
    render(<SchemaSqlView />)

    await user.click(screen.getByRole('button', { name: 'Generate SQL' }))

    expect(generateMock).toHaveBeenCalledWith(schemaEditorStore.getState().schema)
    expect(await screen.findByText(/CREATE TABLE student/)).toBeInTheDocument()
    expect(screen.getByText('SQL001')).toBeInTheDocument()
  })

  it('shows the relationship-table mapping hint for SQL001 warnings', async () => {
    const user = userEvent.setup()
    generateMock.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        sql: 'CREATE TABLE "Has_2" (id TEXT NOT NULL);',
        warnings: [
          {
            ...warning,
            message:
              "Generated table name collision resolved deterministically. Relationship 'Has' between 'Beta' and 'Delta' was emitted as table 'Has_2' to avoid a name collision.",
            hint: "Original relationship 'Has' (Beta to Delta, id: rel-2) maps to table 'Has_2'.",
          },
        ],
        validation: null,
      },
    })
    render(<SchemaSqlView />)

    await user.click(screen.getByRole('button', { name: 'Generate SQL' }))

    expect(await screen.findByText(/maps to table 'Has_2'/)).toBeInTheDocument()
    expect(screen.getByText(/Relationship 'Has' between 'Beta' and 'Delta'/)).toBeInTheDocument()
  })

  it('shows an actionable alert when SQL generation fails', async () => {
    const user = userEvent.setup()
    generateMock.mockResolvedValue({
      ok: false,
      status: 422,
      error: { code: 'VALIDATION_FAILED', message: 'Fix validation errors first.' },
    })
    render(<SchemaSqlView />)

    await user.click(screen.getByRole('button', { name: 'Generate SQL' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'VALIDATION_FAILED: Fix validation errors first.',
    )
  })
})
