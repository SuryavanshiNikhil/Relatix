import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({
  ipcMain: { handle: vi.fn() },
  net: { fetch: vi.fn() },
}))

import { isAllowedRequest } from '../../src/main/apiProxy'

describe('isAllowedRequest', () => {
  it('allows only the Phase 0 health endpoint', () => {
    expect(isAllowedRequest('GET', '/api/v1/health')).toBe(true)
    expect(isAllowedRequest('get', '/api/v1/health')).toBe(true)
  })

  it('rejects unapproved methods and paths', () => {
    expect(isAllowedRequest('POST', '/api/v1/health')).toBe(false)
    expect(isAllowedRequest('GET', '/api/v1/projects')).toBe(false)
    expect(isAllowedRequest('GET', '/health')).toBe(false)
    expect(isAllowedRequest('GET', 'http://127.0.0.1/api/v1/health')).toBe(false)
  })

  it('rejects query strings, traversal, fragments, and backslashes', () => {
    expect(isAllowedRequest('GET', '/api/v1/health?debug=1')).toBe(false)
    expect(isAllowedRequest('GET', '/api/v1/../health')).toBe(false)
    expect(isAllowedRequest('GET', '/api/v1/health#fragment')).toBe(false)
    expect(isAllowedRequest('GET', '\\api\\v1\\health')).toBe(false)
  })
})
