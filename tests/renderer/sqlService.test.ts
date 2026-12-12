import { describe, expect, it, vi } from 'vitest'
import type { ApiResponse } from '../../src/preload/types'
import { SqlService } from '../../src/renderer/services/sqlService'
import { createExportFixture } from './exportFixtures'

function setRequest(response: ApiResponse<unknown>) {
  const request = vi.fn().mockResolvedValue(response)
  window.relatix = { api: { request } }
  return request
}

describe('SqlService', () => {
  it('posts the canonical schema through the authenticated API bridge', async () => {
    const request = setRequest({
      ok: true,
      status: 200,
      data: { sql: 'SELECT 1;', warnings: [], validation: null },
    })
    const fixture = createExportFixture()

    const response = await new SqlService().generate(fixture.schema)

    expect(request).toHaveBeenCalledWith({
      method: 'POST',
      path: '/api/v1/sql/generate',
      body: fixture.schema,
    })
    expect(response).toMatchObject({ ok: true, data: { sql: 'SELECT 1;' } })
  })

  it('rejects malformed SQL responses from the backend', async () => {
    setRequest({ ok: true, status: 200, data: { statement: 'SELECT 1;' } })

    const response = await new SqlService().generate(createExportFixture().schema)

    expect(response).toMatchObject({
      ok: false,
      error: { code: 'INVALID_SQL_RESPONSE' },
    })
  })
})
