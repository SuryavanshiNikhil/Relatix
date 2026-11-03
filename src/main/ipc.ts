import { registerApiProxy } from './apiProxy'
import type { BackendHandle } from './backend'

export function registerIpcHandlers(handle: BackendHandle): void {
  registerApiProxy(handle)
}
