import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({
  ipcMain: { handle: vi.fn() },
  net: { fetch: vi.fn() },
}))

import { isAllowedRequest } from '../../src/main/apiProxy'

describe('isAllowedRequest', () => {
  it('allows the health, validation, and project collection endpoints', () => {
    expect(isAllowedRequest('GET', '/api/v1/health')).toBe(true)
    expect(isAllowedRequest('get', '/api/v1/health')).toBe(true)
    expect(isAllowedRequest('POST', '/api/v1/validate')).toBe(true)
    expect(isAllowedRequest('get', '/api/v1/validate')).toBe(false)
    expect(isAllowedRequest('POST', '/api/v1/sql/generate')).toBe(true)
    expect(isAllowedRequest('GET', '/api/v1/sql/generate')).toBe(false)
    expect(isAllowedRequest('GET', '/api/v1/projects')).toBe(true)
    expect(isAllowedRequest('POST', '/api/v1/projects')).toBe(true)
  })

  it('allows project-item methods only with a UUID path', () => {
    const projectPath = '/api/v1/projects/123e4567-e89b-42d3-a456-426614174000'
    expect(isAllowedRequest('GET', projectPath)).toBe(true)
    expect(isAllowedRequest('PUT', projectPath)).toBe(true)
    expect(isAllowedRequest('DELETE', projectPath)).toBe(true)
    expect(isAllowedRequest('POST', projectPath)).toBe(false)
  })

  it('rejects unapproved methods and paths', () => {
    expect(isAllowedRequest('POST', '/api/v1/health')).toBe(false)
    expect(isAllowedRequest('PATCH', '/api/v1/projects')).toBe(false)
    expect(isAllowedRequest('GET', '/api/v1/projects/not-a-uuid')).toBe(false)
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
