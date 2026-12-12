import { registerApiProxy } from './apiProxy'
import type { BackendHandle } from './backend'
import type { ExportManager } from './exports'
import type { LifecycleManager } from './lifecycle'
import { registerRecoveryIpc } from './recovery'

export function registerIpcHandlers(
  handle: BackendHandle,
  lifecycle: LifecycleManager,
  exports: ExportManager,
): void {
  registerApiProxy(handle)
  registerRecoveryIpc()
  lifecycle.registerIpc()
  exports.registerIpc()
}
