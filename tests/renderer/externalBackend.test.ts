import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({
  app: { isPackaged: false, getAppPath: () => process.cwd() },
  net: { fetch: vi.fn() },
}))

import { resolveExternalBackendConfig } from '../../src/main/backend'

const validToken = 'a'.repeat(32)

function clearExternalBackendEnv(): void {
  delete process.env.RELATIX_DEV_BACKEND_URL
  delete process.env.RELATIX_DEV_BACKEND_TOKEN
}

describe('resolveExternalBackendConfig', () => {
  afterEach(() => {
    clearExternalBackendEnv()
  })

  it('returns null when no external development backend is configured', () => {
    clearExternalBackendEnv()
    expect(resolveExternalBackendConfig()).toBeNull()
  })

  it('accepts a loopback development backend URL and token', () => {
    process.env.RELATIX_DEV_BACKEND_URL = 'http://127.0.0.1:64123/'
    process.env.RELATIX_DEV_BACKEND_TOKEN = validToken

    expect(resolveExternalBackendConfig()).toEqual({
      baseUrl: 'http://127.0.0.1:64123',
      port: 64123,
      token: validToken,
    })
  })

  it('rejects incomplete configuration', () => {
    process.env.RELATIX_DEV_BACKEND_URL = 'http://127.0.0.1:64123'
    expect(() => resolveExternalBackendConfig()).toThrow(/incomplete/)
  })

  it('rejects non-loopback URLs and short tokens', () => {
    process.env.RELATIX_DEV_BACKEND_URL = 'http://localhost:64123'
    process.env.RELATIX_DEV_BACKEND_TOKEN = validToken
    expect(() => resolveExternalBackendConfig()).toThrow(/127\.0\.0\.1/)

    process.env.RELATIX_DEV_BACKEND_URL = 'http://127.0.0.1:64123'
    process.env.RELATIX_DEV_BACKEND_TOKEN = 'short'
    expect(() => resolveExternalBackendConfig()).toThrow(/32 characters/)
  })
})
