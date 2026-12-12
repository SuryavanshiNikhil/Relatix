import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { existsSync, type WriteStream } from 'node:fs'
import { createServer } from 'node:net'
import path from 'node:path'
import { app, net } from 'electron'
import { openBackendLog } from './logger'
import { getAppPaths } from './paths'

export interface BackendHandle {
  baseUrl: string
  port: number
  token: string
}

interface BackendCommand {
  command: string
  args: string[]
  cwd: string
}

interface ExternalBackendConfig {
  baseUrl: string
  port: number
  token: string
}

let backendProcess: ChildProcess | null = null
let backendLog: WriteStream | null = null

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.unref()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      if (!address || typeof address === 'string') {
        server.close()
        reject(new Error('Unable to allocate a local backend port.'))
        return
      }

      const { port } = address
      server.close((error) => {
        if (error) {
          reject(error)
        } else {
          resolve(port)
        }
      })
    })
  })
}

function resolveBackendRoot(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'backend')
    : path.join(app.getAppPath(), 'backend')
}

function resolveBackendCommand(backendRoot: string, port: number): BackendCommand {
  const packagedExecutable = path.join(backendRoot, 'relatix-backend.exe')
  if (existsSync(packagedExecutable)) {
    return { command: packagedExecutable, args: [], cwd: backendRoot }
  }

  const configuredPython = process.env.RELATIX_BACKEND_PYTHON
  const candidates = [
    configuredPython,
    path.join(backendRoot, '.venv', 'Scripts', 'python.exe'),
    path.join(backendRoot, '.venv', 'bin', 'python'),
  ].filter((candidate): candidate is string => Boolean(candidate))

  const python = candidates.find((candidate) => existsSync(candidate))
  if (!python) {
    throw new Error(
      'Backend runtime was not found. Create backend\\.venv and install backend\\requirements.lock.',
    )
  }

  return {
    command: python,
    args: [
      '-m',
      'uvicorn',
      'relatix_backend.main:app',
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
    ],
    cwd: backendRoot,
  }
}

export function resolveExternalBackendConfig(): ExternalBackendConfig | null {
  const rawUrl = process.env.RELATIX_DEV_BACKEND_URL
  const token = process.env.RELATIX_DEV_BACKEND_TOKEN

  if (!rawUrl && !token) {
    return null
  }
  if (!rawUrl || !token) {
    throw new Error(
      'Development backend configuration is incomplete; set both RELATIX_DEV_BACKEND_URL and RELATIX_DEV_BACKEND_TOKEN.',
    )
  }

  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new Error('RELATIX_DEV_BACKEND_URL must be a valid localhost URL.')
  }

  const port = Number(parsed.port)
  if (
    parsed.protocol !== 'http:' ||
    parsed.hostname !== '127.0.0.1' ||
    parsed.username ||
    parsed.password ||
    parsed.pathname !== '/' ||
    parsed.search ||
    parsed.hash ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error('RELATIX_DEV_BACKEND_URL must be an http://127.0.0.1 URL with a valid port.')
  }
  if (token.length < 32 || /[\s\u0000-\u001f\u007f]/.test(token)) {
    throw new Error('RELATIX_DEV_BACKEND_TOKEN must be at least 32 characters with no whitespace.')
  }

  return { baseUrl: `http://127.0.0.1:${port}`, port, token }
}

async function waitForHealth(baseUrl: string, token: string): Promise<void> {
  const deadline = Date.now() + 15_000
  let lastFailure = 'no response'

  while (Date.now() < deadline) {
    try {
      const response = await net.fetch(`${baseUrl}/api/v1/health`, {
        headers: { 'X-Relatix-Token': token },
      })
      if (response.ok) {
        return
      }
      lastFailure = `HTTP ${response.status}`
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : 'unknown error'
    }
    await delay(250)
  }

  throw new Error(`Backend did not become ready within 15 seconds (${lastFailure}).`)
}

export async function startBackend(): Promise<BackendHandle> {
  const external = resolveExternalBackendConfig()
  if (external) {
    await waitForHealth(external.baseUrl, external.token)
    return external
  }

  const paths = getAppPaths()
  const port = await findFreePort()
  const token = randomBytes(32).toString('hex')
  const backendRoot = resolveBackendRoot()
  const command = resolveBackendCommand(backendRoot, port)
  const logStream = openBackendLog(paths.logPath)

  const child = spawn(command.command, command.args, {
    cwd: command.cwd,
    env: {
      ...process.env,
      RELATIX_PORT: String(port),
      RELATIX_TOKEN: token,
      RELATIX_DB_PATH: paths.dbPath,
      RELATIX_LOG_PATH: paths.logPath,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })

  backendProcess = child
  backendLog = logStream

  child.stdout?.pipe(logStream, { end: false })
  child.stderr?.pipe(logStream, { end: false })
  child.once('exit', (code, signal) => {
    if (backendProcess === child) {
      backendProcess = null
    }
    logStream.write(
      `\n[relatix] backend exited code=${code ?? 'null'} signal=${signal ?? 'null'}\n`,
    )
  })

  const baseUrl = `http://127.0.0.1:${port}`

  try {
    await waitForHealth(baseUrl, token)
  } catch (error) {
    await stopBackend()
    throw error
  }

  return { baseUrl, port, token }
}

export async function stopBackend(): Promise<void> {
  const child = backendProcess
  backendProcess = null

  if (child && child.exitCode === null && !child.killed) {
    child.kill()
    await Promise.race([once(child, 'exit'), delay(3_000)])
    if (child.exitCode === null && child.pid) {
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        windowsHide: true,
        stdio: 'ignore',
      })
    }
  }

  backendLog?.end()
  backendLog = null
}
