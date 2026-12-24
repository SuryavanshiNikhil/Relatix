import { existsSync } from 'node:fs'
import path from 'node:path'
import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { startBackend, stopBackend } from './backend'
import { createExportManager, type PrintToPdfOptions, type PrintWindowLike } from './exports'
import { registerIpcHandlers } from './ipc'
import { createLifecycleManager } from './lifecycle'

if (process.env.RELATIX_E2E === '1' && process.env.RELATIX_E2E_USER_DATA) {
  app.setPath('userData', process.env.RELATIX_E2E_USER_DATA)
}

let mainWindow: BrowserWindow | null = null
const lifecycle = createLifecycleManager({ app, dialog, ipcMain })
const exportManager = createExportManager({
  ipcMain,
  dialog,
  openDialog: dialog,
  createPrintWindow: () => {
    const window = new BrowserWindow({
      show: false,
      width: 1,
      height: 1,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    })
    const contents = window.webContents
    return {
      setContent: (html: string) =>
        contents.loadURL(`data:text/html;base64,${Buffer.from(html, 'utf8').toString('base64')}`),
      once: (event: 'did-finish-load', listener: () => void) => contents.once(event, listener),
      printToPDF: (options: PrintToPdfOptions) => contents.printToPDF(options),
      close: () => window.close(),
      isDestroyed: () => window.isDestroyed(),
    } satisfies PrintWindowLike
  },
})

function resolveWindowIcon(): string | undefined {
  const candidates = app.isPackaged
    ? [path.join(process.resourcesPath, 'icon', 'relatix.ico')]
    : [
        path.join(app.getAppPath(), 'resources', 'icon', 'relatix.ico'),
        path.join(__dirname, '../../resources/icon/relatix.ico'),
      ]
  return candidates.find((candidate) => existsSync(candidate))
}

function createWindow(): void {
  const icon = resolveWindowIcon()
  const window = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    show: false,
    backgroundColor: '#ffffff',
    title: 'Relatix',
    ...(icon ? { icon } : {}),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  mainWindow = window
  lifecycle.installWindowGuard(window)

  window.once('ready-to-show', () => window.show())
  window.on('closed', () => {
    if (mainWindow === window) {
      mainWindow = null
    }
  })

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-attach-webview', (event) => event.preventDefault())
  // The renderer keeps a defensive beforeunload guard. Once Electron main has
  // approved the close, ignore that guard so the approved exit cannot be canceled.
  window.webContents.on('will-prevent-unload', (event) => {
    if (lifecycle.isCloseApproved()) {
      event.preventDefault()
    }
  })

  if (process.env.RELATIX_SMOKE_TEST === '1') {
    window.webContents.once('did-finish-load', () => {
      void window.webContents
        .executeJavaScript("window.relatix.api.request({ method: 'GET', path: '/api/v1/health' })")
        .then((result: unknown) => {
          console.log(`RELATIX_SMOKE_RESULT=${JSON.stringify(result)}`)
          lifecycle.approveClose()
          app.quit()
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : 'unknown smoke-test error'
          console.error(`RELATIX_SMOKE_ERROR=${message}`)
          lifecycle.approveClose()
          void stopBackend().finally(() => app.exit(1))
        })
    })
  }

  const developmentUrl = process.env.ELECTRON_RENDERER_URL
  const allowedOrigin = developmentUrl ? new URL(developmentUrl).origin : null

  window.webContents.on('will-navigate', (event, url) => {
    try {
      if (allowedOrigin && new URL(url).origin === allowedOrigin) {
        return
      }
    } catch {
      // Invalid or non-URL navigation is denied below.
    }
    event.preventDefault()
  })

  if (developmentUrl) {
    void window.loadURL(developmentUrl)
  } else {
    void window.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

async function bootstrap(): Promise<void> {
  const handle = await startBackend()
  registerIpcHandlers(handle, lifecycle, exportManager)
  createWindow()
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  lifecycle.installAppQuitGuard(() => mainWindow, stopBackend)

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore()
      }
      mainWindow.focus()
    }
  })

  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-attach-webview', (event) => event.preventDefault())
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })

  app
    .whenReady()
    .then(bootstrap)
    .catch((error: unknown) => {
      const message =
        error instanceof Error ? error.message : 'The local backend could not be started.'
      dialog.showErrorBox('Relatix could not start', message)
      lifecycle.approveClose()
      app.quit()
    })
}
