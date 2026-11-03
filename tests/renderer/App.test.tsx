import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { App } from '../../src/renderer/app/App'
import type { ApiResponse } from '../../src/preload/types'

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
  const request = vi.fn().mockResolvedValue(response)
  window.relatix = { api: { request } }
  return request
}

describe('App', () => {
  it('renders authenticated backend health through the IPC bridge', async () => {
    const request = mockRequest({ ok: true, status: 200, data: healthPayload })

    render(<App />)

    expect(await screen.findByText('Connected')).toBeInTheDocument()
    expect(screen.getByText('Relatix 0.1.0')).toBeInTheDocument()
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

  it('can recheck the backend connection', async () => {
    const request = mockRequest({ ok: true, status: 200, data: healthPayload })
    const user = userEvent.setup()

    render(<App />)
    await screen.findByText('Connected')
    await user.click(screen.getByRole('button', { name: 'Check backend' }))

    expect(request).toHaveBeenCalledTimes(2)
  })
})
