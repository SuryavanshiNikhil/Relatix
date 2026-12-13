import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

beforeEach(() => {
  // Deterministic offline default: the release lookup fails closed to the
  // unavailable state instead of touching the network during tests.
  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(new Error('network disabled in tests')),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
