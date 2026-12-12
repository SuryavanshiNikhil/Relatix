import { ipcMain, net } from 'electron'
import type { ApiErrorPayload, ApiFailure, ApiRequest, ApiResponse } from '../preload/types'

const ALLOWED_REQUESTS: Readonly<Record<string, readonly string[]>> = {
  '/api/v1/health': ['GET'],
  '/api/v1/projects': ['GET', 'POST'],
  '/api/v1/validate': ['POST'],
  '/api/v1/sql/generate': ['POST'],
}

const REQUEST_TIMEOUT_MS = 10_000
const MAX_PATH_LENGTH = 256
const PROJECT_PATH_PATTERN =
  /^\/api\/v1\/projects\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function failure(status: number, code: string, message: string, details?: unknown): ApiFailure {
  const error: ApiErrorPayload = { code, message }
  if (details !== undefined) {
    error.details = details
  }
  return { ok: false, status, error }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isApiRequest(value: unknown): value is ApiRequest {
  if (!isRecord(value)) {
    return false
  }
  return (
    typeof value.method === 'string' &&
    typeof value.path === 'string' &&
    (value.requestId === undefined || typeof value.requestId === 'string')
  )
}

export function isAllowedRequest(method: string, requestPath: string): boolean {
  if (!requestPath.startsWith('/api/v1/') || requestPath.length > MAX_PATH_LENGTH) {
    return false
  }
  if (
    requestPath.includes('\\') ||
    requestPath.includes('?') ||
    requestPath.includes('#') ||
    requestPath.includes('..')
  ) {
    return false
  }

  const allowedMethods = ALLOWED_REQUESTS[requestPath]
  if (allowedMethods?.includes(method.toUpperCase())) {
    return true
  }
  if (PROJECT_PATH_PATTERN.test(requestPath)) {
    return ['GET', 'PUT', 'DELETE'].includes(method.toUpperCase())
  }
  return false
}

function extractError(payload: unknown): ApiErrorPayload {
  if (isRecord(payload) && isRecord(payload.error)) {
    const { code, message, details } = payload.error
    if (typeof code === 'string' && typeof message === 'string') {
      return { code, message, details }
    }
  }
  return {
    code: 'BACKEND_ERROR',
    message: 'The Relatix backend rejected the request.',
  }
}

function logE2eApiFailure(
  method: string,
  requestPath: string,
  status: number,
  error: ApiErrorPayload,
): void {
  if (process.env.RELATIX_E2E !== '1') {
    return
  }
  console.error(
    `[relatix-api] ${method.toUpperCase()} ${requestPath} -> ${status} ${error.code}: ${error.message}`,
  )
}

export function registerApiProxy({ baseUrl, token }: { baseUrl: string; token: string }): void {
  ipcMain.handle('api:request', async (_event, request: unknown): Promise<ApiResponse<unknown>> => {
    const method =
      isRecord(request) && typeof request.method === 'string' ? request.method : 'UNKNOWN'
    const requestPath =
      isRecord(request) && typeof request.path === 'string' ? request.path : 'unknown'
    const fail = (status: number, code: string, message: string): ApiFailure => {
      const result = failure(status, code, message)
      logE2eApiFailure(method, requestPath, status, result.error)
      return result
    }

    if (!isApiRequest(request)) {
      return fail(400, 'INVALID_REQUEST', 'The API request is malformed.')
    }
    if (!isAllowedRequest(request.method, request.path)) {
      return fail(403, 'FORBIDDEN', 'The API request is not allowlisted.')
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-Relatix-Token': token,
    }

    let body: string | undefined
    if (request.method !== 'GET') {
      try {
        body = JSON.stringify(request.body ?? {})
      } catch {
        return fail(400, 'INVALID_REQUEST', 'The API request body is not serializable.')
      }
      headers['Content-Type'] = 'application/json'
    }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

    try {
      const response = await net.fetch(`${baseUrl}${request.path}`, {
        method: request.method,
        headers,
        body,
        signal: controller.signal,
      })
      const text = await response.text()

      let payload: unknown = null
      if (text.length > 0) {
        try {
          payload = JSON.parse(text)
        } catch {
          return fail(502, 'INVALID_BACKEND_RESPONSE', 'The backend returned invalid JSON.')
        }
      }

      if (!response.ok) {
        const error = extractError(payload)
        logE2eApiFailure(method, requestPath, response.status, error)
        return { ok: false, status: response.status, error }
      }

      return { ok: true, status: response.status, data: payload }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        return fail(504, 'BACKEND_TIMEOUT', 'The Relatix backend did not respond in time.')
      }
      return fail(502, 'BACKEND_UNAVAILABLE', 'Unable to reach the Relatix backend.')
    } finally {
      clearTimeout(timeout)
    }
  })
}
