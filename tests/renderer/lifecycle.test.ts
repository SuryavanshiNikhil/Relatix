import { describe, expect, it, vi } from 'vitest'
import { createLifecycleManager } from '../../src/main/lifecycle'
import type { AppDocumentState, LifecycleResult } from '../../src/preload/types'
import { IPC_CHANNELS } from '../../src/shared/ipc'

type IpcListener = (event: unknown, ...args: unknown[]) => void
type WindowListener = (event: { preventDefault: () => void }) => void

interface Harness {
  manager: ReturnType<typeof createLifecycleManager>
  window: {
    on: ReturnType<typeof vi.fn>
    close: ReturnType<typeof vi.fn>
    webContents: { send: ReturnType<typeof vi.fn>; isDestroyed: () => boolean }
  }
  dialog: {
    showMessageBox: ReturnType<typeof vi.fn>
    showErrorBox: ReturnType<typeof vi.fn>
  }
  app: { on: ReturnType<typeof vi.fn>; quit: ReturnType<typeof vi.fn> }
  handlers: Map<string, (event: unknown, ...args: unknown[]) => unknown>
  listeners: Map<string, IpcListener[]>
  appListeners: Map<string, (event: { preventDefault: () => void }) => void>
  windowListeners: Map<string, WindowListener[]>
  report: (state: AppDocumentState) => Promise<unknown>
  respond: (channel: string, requestId: string, result: LifecycleResult) => void
  emitWindow: (event: string, payload: { preventDefault: () => void }) => void
  emitQuit: (payload: { preventDefault: () => void }) => void
}

const CLEAN_STATE: AppDocumentState = {
  projectName: 'University',
  dirty: false,
  invalidUnsaved: false,
  canSave: true,
  validationErrorCount: 0,
  saving: false,
  pending: false,
}

function createHarness(): Harness {
  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  const listeners = new Map<string, IpcListener[]>()
  const appListeners = new Map<string, (event: { preventDefault: () => void }) => void>()
  const windowListeners = new Map<string, WindowListener[]>()
  const ipcMain = {
    handle: vi.fn((channel: string, listener: (event: unknown, ...args: unknown[]) => unknown) => {
      handlers.set(channel, listener)
    }),
    on: vi.fn((channel: string, listener: IpcListener) => {
      const current = listeners.get(channel) ?? []
      current.push(listener)
      listeners.set(channel, current)
    }),
    removeListener: vi.fn((channel: string, listener: IpcListener) => {
      listeners.set(
        channel,
        (listeners.get(channel) ?? []).filter((item) => item !== listener),
      )
    }),
  }
  const showMessageBox = vi.fn().mockResolvedValue({ response: 0 })
  const dialog = { showMessageBox, showErrorBox: vi.fn() }
  const app = {
    on: vi.fn((event: string, listener: (event: { preventDefault: () => void }) => void) => {
      appListeners.set(event, listener)
    }),
    quit: vi.fn(),
  }
  const manager = createLifecycleManager({
    app,
    dialog,
    ipcMain,
    timeoutMs: 1000,
  })
  const window = {
    on: vi.fn((event: string, listener: WindowListener) => {
      const current = windowListeners.get(event) ?? []
      current.push(listener)
      windowListeners.set(event, current)
    }),
    close: vi.fn(),
    webContents: { send: vi.fn(), isDestroyed: () => false },
  }
  return {
    manager,
    window,
    dialog,
    app,
    handlers,
    listeners,
    appListeners,
    windowListeners,
    report: async (state) => {
      const handler = handlers.get(IPC_CHANNELS.documentStateChanged)
      if (!handler) {
        throw new Error('Lifecycle IPC was not registered.')
      }
      return await handler({}, state)
    },
    respond: (channel, requestId, result) => {
      for (const listener of listeners.get(channel) ?? []) {
        listener({}, requestId, result)
      }
    },
    emitWindow: (event, payload) => {
      for (const listener of windowListeners.get(event) ?? []) {
        listener(payload)
      }
    },
    emitQuit: (payload) => {
      appListeners.get('before-quit')?.(payload)
    },
  }
}

async function settle(): Promise<void> {
  for (let index = 0; index < 10; index += 1) {
    await Promise.resolve()
  }
}

function lastRequestId(harness: Harness): string {
  const call = harness.window.webContents.send.mock.calls.at(-1)
  if (!call) {
    throw new Error('No renderer request was sent.')
  }
  return String(call[1])
}

describe('Electron lifecycle coordination', () => {
  it('closes immediately when there is no pending document work', async () => {
    const harness = createHarness()
    harness.manager.registerIpc()
    await harness.report(CLEAN_STATE)

    expect(await harness.manager.requestApproval(harness.window as never)).toBe(true)
    expect(harness.dialog.showMessageBox).not.toHaveBeenCalled()
  })

  it('always offers wait, discard, and cancel for unsaved changes', async () => {
    const harness = createHarness()
    harness.manager.registerIpc()
    await harness.report({ ...CLEAN_STATE, dirty: true })

    const approval = harness.manager.requestApproval(harness.window as never)
    await settle()
    expect(harness.dialog.showMessageBox).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Unsaved Changes',
        buttons: ['Wait for save', 'Discard changes & close', 'Cancel'],
        cancelId: 2,
        detail: expect.stringContaining('permanently lost'),
      }),
    )
    harness.respond(IPC_CHANNELS.flushSaveResult, lastRequestId(harness), { ok: true })
    expect(await approval).toBe(true)
  })

  it('waits for the renderer save result before approving close', async () => {
    const harness = createHarness()
    harness.manager.registerIpc()
    await harness.report({ ...CLEAN_STATE, dirty: true })

    const approval = harness.manager.requestApproval(harness.window as never)
    await settle()
    expect(harness.window.webContents.send).toHaveBeenCalledWith(
      IPC_CHANNELS.flushSave,
      expect.any(String),
    )

    harness.respond(IPC_CHANNELS.flushSaveResult, lastRequestId(harness), { ok: true })
    expect(await approval).toBe(true)
  })

  it('keeps the window open when the user cancels', async () => {
    const harness = createHarness()
    harness.dialog.showMessageBox.mockResolvedValue({ response: 2 })
    harness.manager.registerIpc()
    await harness.report({ ...CLEAN_STATE, dirty: true })

    expect(await harness.manager.requestApproval(harness.window as never)).toBe(false)
    expect(harness.window.webContents.send).not.toHaveBeenCalled()
  })

  it('discards changes and closes only after renderer cleanup succeeds', async () => {
    const harness = createHarness()
    harness.dialog.showMessageBox.mockResolvedValue({ response: 1 })
    harness.manager.registerIpc()
    await harness.report({ ...CLEAN_STATE, dirty: true, invalidUnsaved: true, canSave: false })

    const approval = harness.manager.requestApproval(harness.window as never)
    await settle()
    expect(harness.window.webContents.send).toHaveBeenCalledWith(
      IPC_CHANNELS.discardDocument,
      expect.any(String),
    )
    harness.respond(IPC_CHANNELS.discardDocumentResult, lastRequestId(harness), { ok: true })
    expect(await approval).toBe(true)
  })

  it('offers discard for a brand-new project that was never saved', async () => {
    const harness = createHarness()
    harness.dialog.showMessageBox.mockResolvedValue({ response: 1 })
    harness.manager.registerIpc()
    await harness.report({ ...CLEAN_STATE, projectName: '', dirty: true, canSave: true })

    const approval = harness.manager.requestApproval(harness.window as never)
    await settle()
    expect(harness.dialog.showMessageBox).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Unsaved Changes',
        buttons: ['Wait for save', 'Discard changes & close', 'Cancel'],
      }),
    )
    harness.respond(IPC_CHANNELS.discardDocumentResult, lastRequestId(harness), { ok: true })
    expect(await approval).toBe(true)
  })

  it('still offers discard while a manual save is in progress', async () => {
    const harness = createHarness()
    harness.dialog.showMessageBox.mockResolvedValue({ response: 1 })
    harness.manager.registerIpc()
    await harness.report({ ...CLEAN_STATE, dirty: true, saving: true, pending: true })

    const approval = harness.manager.requestApproval(harness.window as never)
    await settle()
    expect(harness.dialog.showMessageBox).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Unsaved Changes',
        buttons: ['Wait for save', 'Discard changes & close', 'Cancel'],
        detail: expect.stringContaining('save is currently in progress'),
      }),
    )
    expect(harness.window.webContents.send).toHaveBeenCalledWith(
      IPC_CHANNELS.discardDocument,
      expect.any(String),
    )
    harness.respond(IPC_CHANNELS.discardDocumentResult, lastRequestId(harness), { ok: true })
    expect(await approval).toBe(true)
  })

  it('still offers discard while autosave is queued', async () => {
    const harness = createHarness()
    harness.dialog.showMessageBox.mockResolvedValue({ response: 1 })
    harness.manager.registerIpc()
    await harness.report({ ...CLEAN_STATE, dirty: true, pending: true, saving: false })

    const approval = harness.manager.requestApproval(harness.window as never)
    await settle()
    expect(harness.dialog.showMessageBox).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Unsaved Changes',
        buttons: ['Wait for save', 'Discard changes & close', 'Cancel'],
        detail: expect.stringContaining('Autosave or recovery work'),
      }),
    )
    harness.respond(IPC_CHANNELS.discardDocumentResult, lastRequestId(harness), { ok: true })
    expect(await approval).toBe(true)
  })

  it('waits for a queued recovery write when Wait for save is chosen', async () => {
    const harness = createHarness()
    harness.dialog.showMessageBox.mockResolvedValue({ response: 0 })
    harness.manager.registerIpc()
    await harness.report({ ...CLEAN_STATE, dirty: true, pending: true, saving: false })

    const approval = harness.manager.requestApproval(harness.window as never)
    await settle()
    expect(harness.window.webContents.send).toHaveBeenCalledWith(
      IPC_CHANNELS.flushSave,
      expect.any(String),
    )
    harness.respond(IPC_CHANNELS.flushSaveResult, lastRequestId(harness), { ok: true })
    expect(await approval).toBe(true)
  })

  it('never traps an invalid project: Wait fails, then Discard can close', async () => {
    const harness = createHarness()
    harness.dialog.showMessageBox.mockResolvedValue({ response: 0 })
    harness.manager.registerIpc()
    await harness.report({
      ...CLEAN_STATE,
      dirty: true,
      invalidUnsaved: true,
      validationErrorCount: 2,
    })

    const waitApproval = harness.manager.requestApproval(harness.window as never)
    await settle()
    expect(harness.dialog.showMessageBox).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Unsaved Changes',
        buttons: ['Wait for save', 'Discard changes & close', 'Cancel'],
        detail: expect.stringContaining('validation errors'),
      }),
    )
    harness.respond(IPC_CHANNELS.flushSaveResult, lastRequestId(harness), {
      ok: false,
      message: 'Validation errors block saving.',
    })
    expect(await waitApproval).toBe(false)
    expect(harness.dialog.showErrorBox).toHaveBeenCalledWith(
      'Changes were not saved',
      'Validation errors block saving.',
    )

    harness.dialog.showMessageBox.mockResolvedValue({ response: 1 })
    const discardApproval = harness.manager.requestApproval(harness.window as never)
    await settle()
    harness.respond(IPC_CHANNELS.discardDocumentResult, lastRequestId(harness), { ok: true })
    expect(await discardApproval).toBe(true)
  })

  it('keeps the window open when discard cleanup fails', async () => {
    const harness = createHarness()
    harness.dialog.showMessageBox.mockResolvedValue({ response: 1 })
    harness.manager.registerIpc()
    await harness.report({ ...CLEAN_STATE, dirty: true })

    const approval = harness.manager.requestApproval(harness.window as never)
    await settle()
    harness.respond(IPC_CHANNELS.discardDocumentResult, lastRequestId(harness), {
      ok: false,
      message: 'Recovery cleanup failed.',
    })
    expect(await approval).toBe(false)
    expect(harness.dialog.showErrorBox).toHaveBeenCalledWith(
      'Changes were not discarded',
      'Recovery cleanup failed.',
    )
  })

  it('shares a single decision between duplicate close requests', async () => {
    const harness = createHarness()
    harness.manager.registerIpc()
    await harness.report({ ...CLEAN_STATE, dirty: true })

    const first = harness.manager.requestApproval(harness.window as never)
    const second = harness.manager.requestApproval(harness.window as never)
    await settle()
    expect(harness.dialog.showMessageBox).toHaveBeenCalledTimes(1)
    expect(harness.window.webContents.send).toHaveBeenCalledTimes(1)

    harness.respond(IPC_CHANNELS.flushSaveResult, lastRequestId(harness), { ok: true })
    expect(await first).toBe(true)
    expect(await second).toBe(true)
  })

  it('opens only one prompt for duplicate window close events', async () => {
    const harness = createHarness()
    harness.manager.registerIpc()
    harness.manager.installWindowGuard(harness.window as never)
    harness.dialog.showMessageBox.mockResolvedValue({ response: 2 })
    await harness.report({ ...CLEAN_STATE, dirty: true })

    const first = { preventDefault: vi.fn() }
    const second = { preventDefault: vi.fn() }
    harness.emitWindow('close', first)
    harness.emitWindow('close', second)
    await vi.waitFor(() => expect(harness.dialog.showMessageBox).toHaveBeenCalledTimes(1))
    await settle()
    expect(first.preventDefault).toHaveBeenCalled()
    expect(second.preventDefault).toHaveBeenCalled()
    expect(harness.manager.isCloseApproved()).toBe(false)
    expect(harness.window.close).not.toHaveBeenCalled()
  })

  it('closes the guarded window after approval without prompting twice', async () => {
    const harness = createHarness()
    harness.manager.registerIpc()
    harness.manager.installWindowGuard(harness.window as never)
    harness.dialog.showMessageBox.mockResolvedValue({ response: 0 })
    await harness.report({ ...CLEAN_STATE, dirty: true })

    harness.emitWindow('close', { preventDefault: vi.fn() })
    await settle()
    harness.respond(IPC_CHANNELS.flushSaveResult, lastRequestId(harness), { ok: true })
    await vi.waitFor(() => expect(harness.window.close).toHaveBeenCalledTimes(1))
    expect(harness.manager.isCloseApproved()).toBe(true)

    harness.emitWindow('close', { preventDefault: vi.fn() })
    await settle()
    expect(harness.dialog.showMessageBox).toHaveBeenCalledTimes(1)
  })

  it('waits for an in-flight save before approving application quit', async () => {
    const harness = createHarness()
    harness.manager.registerIpc()
    const stopBackend = vi.fn().mockResolvedValue(undefined)
    harness.manager.installAppQuitGuard(() => harness.window as never, stopBackend)
    await harness.report({ ...CLEAN_STATE, dirty: true, saving: true, pending: true })

    const event = { preventDefault: vi.fn() }
    harness.emitQuit(event)
    await settle()
    expect(event.preventDefault).toHaveBeenCalled()
    expect(harness.dialog.showMessageBox).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Unsaved Changes',
        buttons: ['Wait for save', 'Discard changes & close', 'Cancel'],
      }),
    )

    harness.respond(IPC_CHANNELS.flushSaveResult, lastRequestId(harness), { ok: true })
    await vi.waitFor(() => expect(stopBackend).toHaveBeenCalledTimes(1))
    await vi.waitFor(() => expect(harness.app.quit).toHaveBeenCalledTimes(1))
  })

  it('cancels application quit without stopping the backend', async () => {
    const harness = createHarness()
    harness.manager.registerIpc()
    const stopBackend = vi.fn().mockResolvedValue(undefined)
    harness.manager.installAppQuitGuard(() => harness.window as never, stopBackend)
    harness.dialog.showMessageBox.mockResolvedValue({ response: 2 })
    await harness.report({ ...CLEAN_STATE, dirty: true })

    const event = { preventDefault: vi.fn() }
    harness.emitQuit(event)
    await vi.waitFor(() => expect(harness.dialog.showMessageBox).toHaveBeenCalledTimes(1))
    await settle()
    expect(stopBackend).not.toHaveBeenCalled()
    expect(harness.app.quit).not.toHaveBeenCalled()
  })

  it('shows one quit prompt for duplicate before-quit events', async () => {
    const harness = createHarness()
    harness.manager.registerIpc()
    const stopBackend = vi.fn().mockResolvedValue(undefined)
    harness.manager.installAppQuitGuard(() => harness.window as never, stopBackend)
    harness.dialog.showMessageBox.mockResolvedValue({ response: 1 })
    await harness.report({ ...CLEAN_STATE, dirty: true })

    const first = { preventDefault: vi.fn() }
    const second = { preventDefault: vi.fn() }
    harness.emitQuit(first)
    harness.emitQuit(second)
    await vi.waitFor(() => expect(harness.dialog.showMessageBox).toHaveBeenCalledTimes(1))
    await settle()
    expect(first.preventDefault).toHaveBeenCalled()
    expect(second.preventDefault).toHaveBeenCalled()

    harness.respond(IPC_CHANNELS.discardDocumentResult, lastRequestId(harness), { ok: true })
    await vi.waitFor(() => expect(stopBackend).toHaveBeenCalledTimes(1))
    await vi.waitFor(() => expect(harness.app.quit).toHaveBeenCalledTimes(1))
  })

  it('stops the backend after an approved close without prompting again', async () => {
    const harness = createHarness()
    harness.manager.registerIpc()
    const stopBackend = vi.fn().mockResolvedValue(undefined)
    harness.manager.installAppQuitGuard(() => harness.window as never, stopBackend)
    harness.manager.approveClose()

    const event = { preventDefault: vi.fn() }
    harness.emitQuit(event)
    await vi.waitFor(() => expect(stopBackend).toHaveBeenCalledTimes(1))

    expect(event.preventDefault).toHaveBeenCalled()
    expect(harness.dialog.showMessageBox).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(harness.app.quit).toHaveBeenCalledTimes(1))
  })

  it('blocks a second quit until the backend has stopped', async () => {
    const harness = createHarness()
    harness.manager.registerIpc()
    let finishStop: (() => void) | undefined
    const stopBackend = vi.fn().mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finishStop = resolve
        }),
    )
    harness.manager.installAppQuitGuard(() => harness.window as never, stopBackend)
    harness.manager.approveClose()

    const first = { preventDefault: vi.fn() }
    const second = { preventDefault: vi.fn() }
    harness.emitQuit(first)
    harness.emitQuit(second)
    await settle()

    expect(first.preventDefault).toHaveBeenCalled()
    expect(second.preventDefault).toHaveBeenCalled()
    expect(stopBackend).toHaveBeenCalledTimes(1)
    expect(harness.app.quit).not.toHaveBeenCalled()

    finishStop?.()
    await vi.waitFor(() => expect(harness.app.quit).toHaveBeenCalledTimes(1))
  })

  it('cancels application quit when the renderer reports a failed save', async () => {
    const harness = createHarness()
    harness.manager.registerIpc()
    const stopBackend = vi.fn().mockResolvedValue(undefined)
    harness.manager.installAppQuitGuard(() => harness.window as never, stopBackend)
    await harness.report({ ...CLEAN_STATE, dirty: true })

    const event = { preventDefault: vi.fn() }
    harness.emitQuit(event)
    await settle()
    harness.respond(IPC_CHANNELS.flushSaveResult, lastRequestId(harness), {
      ok: false,
      message: 'Validation errors block saving.',
    })

    await settle()
    expect(harness.dialog.showErrorBox).toHaveBeenCalled()
    expect(stopBackend).not.toHaveBeenCalled()
    expect(harness.app.quit).not.toHaveBeenCalled()
  })

  it('still quits when the backend stop fails', async () => {
    const harness = createHarness()
    harness.manager.registerIpc()
    const stopBackend = vi.fn().mockRejectedValue(new Error('stop failed'))
    harness.manager.installAppQuitGuard(() => harness.window as never, stopBackend)
    harness.manager.approveClose()

    harness.emitQuit({ preventDefault: vi.fn() })
    await vi.waitFor(() => expect(harness.app.quit).toHaveBeenCalledTimes(1))
    expect(harness.dialog.showErrorBox).toHaveBeenCalledWith(
      'Shutdown warning',
      expect.stringContaining('did not stop cleanly'),
    )
  })
})
