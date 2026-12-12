import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { appendFileSync, existsSync } from 'node:fs'
import { mkdir, open, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEV_ENV_FILE, resolveDevConfig, serializeEnvFile } from './dev-config.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const backendRoot = path.join(root, 'backend')
const backendPython = path.join(backendRoot, '.venv', 'Scripts', 'python.exe')
const electronViteCli = path.join(root, 'node_modules', 'electron-vite', 'bin', 'electron-vite.js')
const envFilePath = path.join(root, DEV_ENV_FILE)
const devDataDir = path.join(backendRoot, 'dev-data')
const lockPath = path.join(devDataDir, 'dev-startup.lock')
const smokeMode = process.argv.includes('--smoke')
const e2eMode = process.argv.includes('--e2e')
const e2eCdpPort = Number.parseInt(process.env.RELATIX_E2E_CDP_PORT ?? '9333', 10)
const e2eReadyPath = path.join(devDataDir, 'e2e-ready.json')
const e2eRestartPath = path.join(devDataDir, 'e2e-restart.json')
const e2eLogPath = path.join(devDataDir, 'e2e-dev.log')
const e2eExportDir = path.join(root, 'e2e-artifacts', 'exports')
const e2eUserDataDir = path.join(root, 'e2e-artifacts', 'user-data')
const e2eDbPath = path.join(e2eUserDataDir, 'relatix.db')
const e2eBackendLogPath = path.join(e2eUserDataDir, 'logs', 'backend.log')

let lockHandle = null
let backendProcess = null
let frontendProcess = null
let lastFrontendProcess = null
let lockState = null
let shuttingDown = false
let activeToken = ''
let e2eLaunchId = 0
const recentOutput = []

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function sanitizeOutput(text) {
  return activeToken ? text.split(activeToken).join('[redacted]') : text
}

function appendE2eLog(text) {
  if (!e2eMode || !text) {
    return
  }
  try {
    appendFileSync(e2eLogPath, text, 'utf8')
  } catch {}
}

function log(message) {
  const text = sanitizeOutput(`[relatix] ${message}\n`)
  process.stdout.write(text)
  appendE2eLog(text)
}

function recordOutput(label, chunk) {
  const text = sanitizeOutput(chunk.toString())
  for (const line of text.split(/\r?\n/)) {
    if (line.length === 0) {
      continue
    }
    recentOutput.push(`[${label}] ${line}`)
  }
  if (recentOutput.length > 40) {
    recentOutput.splice(0, recentOutput.length - 40)
  }
  process.stdout.write(text)
  appendE2eLog(text)
}

function recentOutputText() {
  return recentOutput.slice(-12).join('\n')
}

function validateE2eConfig() {
  if (!e2eMode) {
    return
  }
  if (!Number.isInteger(e2eCdpPort) || e2eCdpPort < 1024 || e2eCdpPort > 65535) {
    throw new Error('RELATIX_E2E_CDP_PORT must be an integer between 1024 and 65535.')
  }
}

async function prepareE2eFiles() {
  if (!e2eMode) {
    return
  }
  await mkdir(devDataDir, { recursive: true })
  await mkdir(e2eExportDir, { recursive: true })
  await rm(e2eUserDataDir, { recursive: true, force: true })
  await mkdir(e2eUserDataDir, { recursive: true })
  await mkdir(path.dirname(e2eBackendLogPath), { recursive: true })
  await writeFile(e2eLogPath, '', 'utf8')
  await rm(e2eReadyPath, { force: true })
  await rm(e2eRestartPath, { force: true })
}

async function writeE2eReady(frontendPid, backendUrl) {
  if (!e2eMode) {
    return
  }
  e2eLaunchId += 1
  await writeFile(
    e2eReadyPath,
    `${JSON.stringify({
      cdpUrl: `http://127.0.0.1:${e2eCdpPort}`,
      cdpPort: e2eCdpPort,
      backendUrl,
      frontendPid,
      launchId: e2eLaunchId,
      logPath: e2eLogPath,
      exportDir: e2eExportDir,
    })}\n`,
    'utf8',
  )
}

async function waitForCdpReady(child) {
  const deadline = Date.now() + 20_000
  let lastError = 'no response'
  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(
        `Electron exited before the E2E debugging port was ready (code ${child.exitCode}).`,
      )
    }
    try {
      const response = await fetch(`http://127.0.0.1:${e2eCdpPort}/json/version`, {
        signal: AbortSignal.timeout(1_000),
      })
      if (response.ok) {
        await response.json()
        return
      }
      lastError = `HTTP ${response.status}`
    } catch (error) {
      lastError = error instanceof Error ? error.message : 'unknown error'
    }
    await delay(250)
  }
  throw new Error(
    `Electron E2E debugging port did not become ready within 20 seconds (${lastError}).`,
  )
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) {
    return false
  }
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error && error.code === 'EPERM'
  }
}

function terminatePidTree(pid) {
  if (!isPidAlive(pid)) {
    return
  }
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], {
      windowsHide: true,
      stdio: 'ignore',
    })
    return
  }
  try {
    process.kill(-pid, 'SIGTERM')
  } catch {
    try {
      process.kill(pid, 'SIGTERM')
    } catch {
      return
    }
  }
}

async function waitForExit(child, timeoutMs) {
  if (child.exitCode !== null || child.signalCode !== null) {
    return
  }
  await Promise.race([once(child, 'exit'), delay(timeoutMs)])
}

async function stopProcessTree(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) {
    return
  }
  const pid = child.pid
  if (!pid) {
    return
  }
  child.kill()
  await waitForExit(child, 3_000)
  if (child.exitCode === null && child.signalCode === null) {
    terminatePidTree(pid)
  }
}

function parseLock(contents) {
  try {
    const parsed = JSON.parse(contents)
    return {
      starterPid: Number(parsed.starterPid),
      backendPid: Number(parsed.backendPid) || null,
      frontendPid: Number(parsed.frontendPid) || null,
    }
  } catch {
    return { starterPid: Number(contents.trim()), backendPid: null, frontendPid: null }
  }
}

async function writeLock() {
  if (!lockHandle || !lockState) {
    return
  }
  await writeFile(
    lockPath,
    `${JSON.stringify({
      starterPid: lockState.starterPid,
      backendPid: backendProcess?.pid ?? null,
      frontendPid: frontendProcess?.pid ?? null,
    })}\n`,
    'utf8',
  )
}

async function cleanupStaleLock(contents) {
  const stale = parseLock(contents)
  for (const pid of [stale.backendPid, stale.frontendPid]) {
    if (isPidAlive(pid) && pid !== process.pid) {
      log(`Stopping leftover Relatix development process tree ${pid}.`)
      terminatePidTree(pid)
      await delay(250)
    }
  }
  await rm(lockPath, { force: true })
}

async function acquireLock() {
  await mkdir(devDataDir, { recursive: true })
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      lockHandle = await open(lockPath, 'wx')
      lockState = { starterPid: process.pid }
      await writeLock()
      return
    } catch (error) {
      if (!error || error.code !== 'EEXIST') {
        throw error
      }
      const contents = await readFile(lockPath, 'utf8').catch(() => '')
      const existing = parseLock(contents)
      if (isPidAlive(existing.starterPid) && existing.starterPid !== process.pid) {
        throw new Error(
          `Another Relatix development startup is already running (pid ${existing.starterPid}).`,
        )
      }
      await cleanupStaleLock(contents)
    }
  }
  throw new Error('Unable to acquire the Relatix development startup lock.')
}

async function releaseLock() {
  lockHandle = null
  lockState = null
  await rm(lockPath, { force: true })
}

async function findFreePort() {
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

function canBindPort(port) {
  return new Promise((resolve) => {
    const server = createServer()
    server.unref()
    server.once('error', () => resolve(false))
    server.listen(port, '127.0.0.1', () => {
      server.close(() => resolve(true))
    })
  })
}

async function ensureBackendRuntime() {
  if (!existsSync(backendPython)) {
    throw new Error(
      `Backend virtual environment is missing. Run: py -3.13 -m venv backend\\.venv, then backend\\.venv\\Scripts\\python.exe -m pip install -r backend\\requirements.lock`,
    )
  }

  const check = spawn(backendPython, ['-c', 'import fastapi, uvicorn, pydantic'], {
    cwd: backendRoot,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
  let stderr = ''
  check.stderr?.on('data', (chunk) => {
    stderr += chunk.toString()
  })
  await waitForExit(check, 30_000)
  if (check.exitCode !== 0) {
    throw new Error(
      `Backend dependencies are missing. Install backend\\requirements.lock. ${stderr.trim()}`.trim(),
    )
  }
}

async function loadDevConfig() {
  const fileContents = existsSync(envFilePath) ? await readFile(envFilePath, 'utf8') : ''
  const config = resolveDevConfig({
    environment: process.env,
    fileContents,
    generatedPort: await findFreePort(),
  })

  if (config.persistChanged) {
    await writeFile(envFilePath, serializeEnvFile(config.persistedValues), {
      encoding: 'utf8',
      mode: 0o600,
    })
    if (config.generatedToken) {
      log(`Created ${DEV_ENV_FILE} with a local development token.`)
    }
  }

  process.env.RELATIX_TOKEN = config.token
  process.env.RELATIX_PORT = String(config.port)
  activeToken = config.token
  return config
}

async function ensurePortAvailable(config) {
  if (await canBindPort(config.port)) {
    return
  }
  if (process.env.RELATIX_PORT !== undefined) {
    throw new Error(
      `RELATIX_PORT ${config.port} is already in use. Choose a free port or stop the existing process.`,
    )
  }
  const oldPort = config.port
  config.port = await findFreePort()
  config.persistedValues.RELATIX_PORT = String(config.port)
  await writeFile(envFilePath, serializeEnvFile(config.persistedValues), {
    encoding: 'utf8',
    mode: 0o600,
  })
  process.env.RELATIX_PORT = String(config.port)
  log(`Configured backend port ${oldPort} was in use; using ${config.port}.`)
}

async function startBackend(config) {
  const dbPath = e2eMode ? e2eDbPath : path.join(devDataDir, 'relatix.db')
  const logPath = e2eMode ? e2eBackendLogPath : path.join(devDataDir, 'backend.log')
  await mkdir(devDataDir, { recursive: true })
  if (e2eMode) {
    await mkdir(path.dirname(logPath), { recursive: true })
  }

  const child = spawn(backendPython, ['-m', 'relatix_backend.scripts.run_dev'], {
    cwd: backendRoot,
    env: {
      ...process.env,
      RELATIX_TOKEN: config.token,
      RELATIX_PORT: String(config.port),
      RELATIX_DB_PATH: dbPath,
      RELATIX_LOG_PATH: logPath,
      PYTHONUNBUFFERED: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: process.platform !== 'win32',
    windowsHide: true,
  })

  backendProcess = child
  child.stdout?.on('data', (chunk) => recordOutput('backend', chunk))
  child.stderr?.on('data', (chunk) => recordOutput('backend', chunk))
  await writeLock()
  return child
}

async function requestJson(url, token) {
  const response = await fetch(url, {
    headers: { 'X-Relatix-Token': token },
    signal: AbortSignal.timeout(3_000),
  })
  if (!response.ok) {
    const body = (await response.text()).slice(0, 200)
    throw new Error(`Backend request failed with HTTP ${response.status}. ${body}`.trim())
  }
  return response.json()
}

async function waitForBackend(config) {
  const baseUrl = `http://127.0.0.1:${config.port}`
  const deadline = Date.now() + 20_000
  let lastFailure = 'no response'

  while (Date.now() < deadline) {
    if (backendProcess && backendProcess.exitCode !== null) {
      throw new Error(`Backend exited before it became ready with code ${backendProcess.exitCode}.`)
    }
    try {
      const payload = await requestJson(`${baseUrl}/api/v1/health`, config.token)
      if (payload && payload.status === 'ok') {
        return baseUrl
      }
      lastFailure = 'unexpected health payload'
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : 'unknown error'
    }
    await delay(250)
  }

  throw new Error(`Backend did not become ready within 20 seconds (${lastFailure}).`)
}

async function verifyProjectsEndpoint(baseUrl, config) {
  const projects = await requestJson(`${baseUrl}/api/v1/projects`, config.token)
  if (!Array.isArray(projects)) {
    throw new Error('Backend projects endpoint returned an unexpected response.')
  }
}

async function startFrontend(baseUrl, config) {
  const env = { ...process.env }
  delete env.RELATIX_TOKEN
  delete env.RELATIX_PORT
  env.RELATIX_DEV_BACKEND_URL = baseUrl
  env.RELATIX_DEV_BACKEND_TOKEN = config.token
  if (e2eMode) {
    env.RELATIX_E2E = '1'
    env.RELATIX_E2E_EXPORT_DIR = e2eExportDir
    env.RELATIX_E2E_USER_DATA = e2eUserDataDir
  }

  const args = [electronViteCli, 'dev']
  if (e2eMode) {
    args.push('--remoteDebuggingPort', String(e2eCdpPort))
  }
  const child = spawn(process.execPath, args, {
    cwd: root,
    env,
    stdio: ['inherit', 'pipe', 'pipe'],
    detached: process.platform !== 'win32',
    windowsHide: true,
  })

  frontendProcess = child
  lastFrontendProcess = child
  child.stdout?.on('data', (chunk) => recordOutput('frontend', chunk))
  child.stderr?.on('data', (chunk) => recordOutput('frontend', chunk))
  const exitPromise = new Promise((resolve) => {
    child.once('exit', (code, signal) => {
      if (frontendProcess === child) {
        frontendProcess = null
      }
      resolve(code ?? (signal ? 1 : 0))
    })
  })
  await writeLock()
  if (e2eMode) {
    await waitForCdpReady(child)
    await writeE2eReady(child.pid ?? 0, baseUrl)
  }
  return { exitPromise }
}

async function runE2eFrontend(baseUrl, config, backend) {
  while (!shuttingDown) {
    const frontend = await startFrontend(baseUrl, config)
    const result = await Promise.race([
      frontend.exitPromise.then((code) => ({ source: 'frontend', code })),
      once(backend, 'exit').then(([code, signal]) => ({
        source: 'backend',
        code: code ?? (signal ? 1 : 0),
      })),
    ])
    if (result.source === 'backend') {
      await stopProcessTree(lastFrontendProcess)
      throw new Error(`Backend exited unexpectedly with code ${result.code}.`)
    }
    if (existsSync(e2eRestartPath)) {
      await rm(e2eRestartPath, { force: true })
      log('Restarting Electron for the next E2E scenario.')
      continue
    }
    return result.code
  }
  return 0
}

async function shutdown() {
  if (shuttingDown) {
    return
  }
  shuttingDown = true
  await stopProcessTree(frontendProcess)
  await stopProcessTree(backendProcess)
  if (e2eMode) {
    await rm(e2eReadyPath, { force: true })
    await rm(e2eRestartPath, { force: true })
  }
  await releaseLock()
}

async function main() {
  let exitCode = 0
  try {
    validateE2eConfig()
    await prepareE2eFiles()
    if (e2eMode && !(await canBindPort(e2eCdpPort))) {
      throw new Error(`E2E debugging port ${e2eCdpPort} is already in use.`)
    }
    await acquireLock()
    await ensureBackendRuntime()
    const config = await loadDevConfig()
    await ensurePortAvailable(config)
    const child = await startBackend(config)
    const baseUrl = await waitForBackend(config)
    await verifyProjectsEndpoint(baseUrl, config)

    if (smokeMode) {
      log(`Backend smoke check passed at ${baseUrl}.`)
    } else if (e2eMode) {
      log(`E2E backend ready at ${baseUrl}; starting Electron with CDP on ${e2eCdpPort}.`)
      exitCode = await runE2eFrontend(baseUrl, config, child)
      if (exitCode !== 0) {
        console.error(`[relatix] Frontend exited with code ${exitCode}.`)
      }
    } else {
      log(`Backend ready at ${baseUrl}; starting Electron and Vite.`)
      const frontend = await startFrontend(baseUrl, config)
      const result = await Promise.race([
        frontend.exitPromise.then((code) => ({ source: 'frontend', code })),
        once(child, 'exit').then(([code, signal]) => ({
          source: 'backend',
          code: code ?? (signal ? 1 : 0),
        })),
      ])

      if (result.source === 'backend') {
        console.error(`[relatix] Backend exited unexpectedly with code ${result.code}.`)
        exitCode = 1
        await stopProcessTree(frontendProcess)
      } else {
        exitCode = result.code
        if (exitCode !== 0) {
          console.error(`[relatix] Frontend exited with code ${exitCode}.`)
        }
      }
    }
  } catch (error) {
    const message = sanitizeOutput(error instanceof Error ? error.message : String(error))
    console.error(`[relatix] ${message}`)
    appendE2eLog(`[relatix] ERROR ${message}\n`)
    const details = recentOutputText()
    if (details) {
      console.error(details)
      appendE2eLog(`[relatix] ERROR_CONTEXT ${details}\n`)
    }
    exitCode = 1
  } finally {
    await shutdown()
  }
  process.exit(exitCode)
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    void shutdown().then(() => process.exit(signal === 'SIGINT' ? 130 : 143))
  })
}

process.on('uncaughtException', (error) => {
  console.error(
    `[relatix] ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
  )
  void shutdown().then(() => process.exit(1))
})

process.on('unhandledRejection', (error) => {
  console.error(
    `[relatix] ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
  )
  void shutdown().then(() => process.exit(1))
})

void main()
