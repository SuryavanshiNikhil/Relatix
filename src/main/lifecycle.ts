import { randomUUID } from 'node:crypto'
import type { BrowserWindow } from 'electron'
import { IPC_CHANNELS } from '../shared/ipc'
import type { AppDocumentState, LifecycleResult } from '../preload/types'

export interface QuitEventLike {
  preventDefault(): void
}

export interface WebContentsLike {
  send(channel: string, ...args: unknown[]): void
  isDestroyed?: () => boolean
}

export interface IpcMainLike {
  handle(channel: string, listener: (event: unknown, ...args: unknown[]) => unknown): void
  on(channel: string, listener: (event: unknown, ...args: unknown[]) => void): void
  removeListener(channel: string, listener: (event: unknown, ...args: unknown[]) => void): void
}

export interface DialogLike {
  showMessageBox(options: {
    buttons: string[]
    cancelId: number
    defaultId: number
    detail: string
    message: string
    type: 'warning' | 'error'
    window?: BrowserWindow | null
  }): Promise<{ response: number }>
  showErrorBox(title: string, content: string): void
}

export interface AppLike {
  on(event: 'before-quit', listener: (event: QuitEventLike) => void): void
  quit(): void
}

export interface LifecycleDependencies {
  app: AppLike
  dialog: DialogLike
  ipcMain: IpcMainLike
  timeoutMs?: number
}

export interface LifecycleManager {
  registerIpc(): void
  installWindowGuard(window: BrowserWindow): void
  installAppQuitGuard(getWindow: () => BrowserWindow | null, stopBackend: () => Promise<void>): void
  approveClose(): void
  isCloseApproved(): boolean
  requestApproval(window: BrowserWindow | null): Promise<boolean>
}

const EMPTY_DOCUMENT_STATE: AppDocumentState = {
  projectName: '',
  dirty: false,
  invalidUnsaved: false,
  canSave: false,
  validationErrorCount: 0,
  saving: false,
  pending: false,
}

const APPROVAL_BUTTONS = ['Wait for save', 'Discard changes & close', 'Cancel'] as const
const CANCEL_RESPONSE = 2
const WAIT_RESPONSE = 0
const DISCARD_RESPONSE = 1

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function normalizeDocumentState(value: unknown): AppDocumentState {
  if (!isRecord(value)) {
    return EMPTY_DOCUMENT_STATE
  }
  const projectName = isRecord(value.projectName) ? '' : value.projectName
  return {
    projectName: typeof projectName === 'string' ? projectName : '',
    dirty: value.dirty === true,
    invalidUnsaved: value.invalidUnsaved === true,
    canSave: value.canSave === true,
    validationErrorCount:
      typeof value.validationErrorCount === 'number' && Number.isFinite(value.validationErrorCount)
        ? value.validationErrorCount
        : 0,
    saving: value.saving === true,
    pending: value.pending === true,
  }
}

function normalizeResult(value: unknown): LifecycleResult {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, message: 'The application did not return a valid result.' }
  }
  return {
    ok: value.ok,
    ...(typeof value.message === 'string' && value.message ? { message: value.message } : {}),
  }
}

function hasUnsavedWork(state: AppDocumentState): boolean {
  return state.dirty || state.invalidUnsaved || state.saving || state.pending
}

function approvalDetail(state: AppDocumentState): string {
  if (state.invalidUnsaved) {
    return 'This project has validation errors, so it cannot be saved. Discard changes & close keeps the last saved project unchanged.'
  }
  if (state.saving) {
    return 'A save is currently in progress. Wait for save finishes the write before Relatix closes.'
  }
  if (state.pending) {
    return 'Autosave or recovery work is still queued. Wait for save finishes it before Relatix closes.'
  }
  if (!state.canSave) {
    return 'This project cannot be saved while the current conflict exists. Discard changes & close keeps the last saved project unchanged.'
  }
  return 'You have unsaved changes in this project. If you close Relatix now, your unsaved changes will be permanently lost.'
}

export function createLifecycleManager(dependencies: LifecycleDependencies): LifecycleManager {
  const { app, dialog, ipcMain } = dependencies
  const timeoutMs = dependencies.timeoutMs ?? 10000
  let documentState = EMPTY_DOCUMENT_STATE
  let ipcRegistered = false
  let closeApproved = false
  let decisionPromise: Promise<boolean> | null = null

  const requestRenderer = (
    webContents: WebContentsLike,
    channel: string,
    resultChannel: string,
  ): Promise<LifecycleResult> =>
    new Promise((resolve) => {
      if (webContents.isDestroyed?.()) {
        resolve({ ok: false, message: 'The application window is no longer available.' })
        return
      }
      const requestId = randomUUID()
      let settled = false
      const finish = (result: LifecycleResult) => {
        if (settled) {
          return
        }
        settled = true
        clearTimeout(timer)
        ipcMain.removeListener(resultChannel, listener)
        resolve(result)
      }
      const listener = (event: unknown, ...args: unknown[]) => {
        if (event !== undefined && !isRecord(event)) {
          return
        }
        if (args[0] !== requestId) {
          return
        }
        finish(normalizeResult(args[1]))
      }
      const timer = setTimeout(() => {
        finish({ ok: false, message: 'The application did not respond before the timeout.' })
      }, timeoutMs)
      ipcMain.on(resultChannel, listener)
      webContents.send(channel, requestId)
    })

  const manager: LifecycleManager = {
    registerIpc() {
      if (ipcRegistered) {
        return
      }
      ipcRegistered = true
      ipcMain.handle(IPC_CHANNELS.documentStateChanged, async (_event, state: unknown) => {
        documentState = normalizeDocumentState(state)
        return { ok: true, status: 200, data: { accepted: true as const } }
      })
    },

    installWindowGuard(window) {
      let closeRequest: Promise<boolean> | null = null
      window.on('close', (event: QuitEventLike) => {
        if (closeApproved) {
          return
        }
        event.preventDefault()
        if (closeRequest) {
          return
        }
        closeRequest = manager
          .requestApproval(window)
          .then((approved) => {
            closeRequest = null
            if (!approved) {
              return false
            }
            closeApproved = true
            window.close()
            return true
          })
          .catch(() => {
            closeRequest = null
            return false
          })
      })
    },

    installAppQuitGuard(getWindow, stopBackend) {
      let approving = false
      let stopping = false
      let readyToQuit = false

      const shutdown = () => {
        if (stopping) {
          return
        }
        stopping = true
        void stopBackend()
          .catch(() => {
            dialog.showErrorBox(
              'Shutdown warning',
              'The local backend did not stop cleanly. Relatix will still close.',
            )
          })
          .finally(() => {
            readyToQuit = true
            app.quit()
          })
      }

      app.on('before-quit', (event) => {
        if (readyToQuit) {
          return
        }
        event.preventDefault()
        if (stopping) {
          return
        }
        if (closeApproved) {
          shutdown()
          return
        }
        if (approving) {
          return
        }
        approving = true
        void manager
          .requestApproval(getWindow())
          .then((approved) => {
            approving = false
            if (!approved) {
              return
            }
            closeApproved = true
            shutdown()
          })
          .catch(() => {
            approving = false
          })
      })
    },

    approveClose() {
      closeApproved = true
    },

    isCloseApproved() {
      return closeApproved
    },

    requestApproval(window) {
      if (closeApproved) {
        return Promise.resolve(true)
      }
      if (decisionPromise) {
        return decisionPromise
      }
      if (!hasUnsavedWork(documentState)) {
        return Promise.resolve(true)
      }
      decisionPromise = (async () => {
        const answer = await dialog.showMessageBox({
          buttons: [...APPROVAL_BUTTONS],
          cancelId: CANCEL_RESPONSE,
          defaultId: WAIT_RESPONSE,
          detail: approvalDetail(documentState),
          message: 'Unsaved Changes',
          type: 'warning',
          window,
        })
        if (answer.response === CANCEL_RESPONSE) {
          return false
        }
        if (answer.response === WAIT_RESPONSE) {
          const result = window
            ? await requestRenderer(
                window.webContents,
                IPC_CHANNELS.flushSave,
                IPC_CHANNELS.flushSaveResult,
              )
            : { ok: false, message: 'The application window is no longer available.' }
          if (!result.ok) {
            dialog.showErrorBox(
              'Changes were not saved',
              result.message ??
                'The changes could not be saved. Fix the reported issues or choose Discard changes & close.',
            )
            return false
          }
          return true
        }
        if (answer.response !== DISCARD_RESPONSE) {
          return false
        }
        const result = window
          ? await requestRenderer(
              window.webContents,
              IPC_CHANNELS.discardDocument,
              IPC_CHANNELS.discardDocumentResult,
            )
          : { ok: false, message: 'The application window is no longer available.' }
        if (!result.ok) {
          dialog.showErrorBox(
            'Changes were not discarded',
            result.message ??
              'Closing was canceled because the discarded changes could not be cleaned up.',
          )
          return false
        }
        return true
      })().finally(() => {
        decisionPromise = null
      })
      return decisionPromise
    },
  }

  return manager
}
