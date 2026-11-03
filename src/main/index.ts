import path from 'node:path'
import { app, BrowserWindow, dialog } from 'electron'
import { startBackend, stopBackend } from './backend'
import { registerIpcHandlers } from './ipc'

let mainWindow: BrowserWindow | null = null
let backendStopping = false
let backendStopped = false

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    show: false,
    backgroundColor: '#ffffff',
    title: 'Relatix',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  mainWindow = window

  window.once('ready-to-show', () => window.show())
  window.on('closed', () => {
    if (mainWindow === window) {
      mainWindow = null
    }
  })

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-attach-webview', (event) => event.preventDefault())

  if (process.env.RELATIX_SMOKE_TEST === '1') {
    window.webContents.once('did-finish-load', () => {
      void window.webContents
        .executeJavaScript("window.relatix.api.request({ method: 'GET', path: '/api/v1/health' })")
        .then((result: unknown) => {
          console.log(`RELATIX_SMOKE_RESULT=${JSON.stringify(result)}`)
          app.quit()
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : 'unknown smoke-test error'
          console.error(`RELATIX_SMOKE_ERROR=${message}`)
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
  registerIpcHandlers(handle)
  createWindow()
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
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

  app.on('before-quit', (event) => {
    if (backendStopped) {
      return
    }

    event.preventDefault()
    if (backendStopping) {
      return
    }

    backendStopping = true
    void stopBackend().finally(() => {
      backendStopped = true
      app.quit()
    })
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
      app.quit()
    })
}
