export type ApiMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'

export interface ApiRequest {
  method: ApiMethod
  path: string
  body?: unknown
  requestId?: string
}

export interface ApiErrorPayload {
  code: string
  message: string
  details?: unknown
}

export interface ApiSuccess<T> {
  ok: true
  status: number
  data: T
}

export interface ApiFailure {
  ok: false
  status: number
  error: ApiErrorPayload
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure

export interface RelatixApi {
  api: {
    request<T = unknown>(request: ApiRequest): Promise<ApiResponse<T>>
  }
}
