import { chromium, expect, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve(process.cwd())
const artifactRoot = path.join(root, 'e2e-artifacts')
const screenshotDir = path.join(artifactRoot, 'screenshots')
const workflowResultsPath = path.join(artifactRoot, 'workflow-results.json')
const restartRequestPath = path.join(root, 'backend', 'dev-data', 'e2e-restart.json')

export interface ReadyInfo {
  cdpUrl: string
  cdpPort: number
  backendUrl: string
  frontendPid: number
  launchId: number
  logPath: string
  exportDir: string
}

export interface RelatixConnection {
  browser: Browser
  context: BrowserContext
  page: Page
  ready: ReadyInfo
}

export interface Diagnostics {
  consoleErrors: string[]
  pageErrors: string[]
  failedRequests: string[]
  httpErrors: string[]
  requests: string[]
}

export const diagnostics: Diagnostics = {
  consoleErrors: [],
  pageErrors: [],
  failedRequests: [],
  httpErrors: [],
  requests: [],
}

function delay(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

export async function readReady(): Promise<ReadyInfo> {
  const readyPath = path.join(root, 'backend', 'dev-data', 'e2e-ready.json')
  let lastError = 'ready file was not written'
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const contents = await readFile(readyPath, 'utf8')
      return JSON.parse(contents) as ReadyInfo
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
      await delay(250)
    }
  }
  throw new Error(`Relatix E2E app did not become ready: ${lastError}`)
}

async function findRendererPage(context: BrowserContext): Promise<Page> {
  let rendererPage: Page | undefined
  await expect
    .poll(
      async () => {
        rendererPage = context.pages().find((page) => {
          const url = page.url()
          return !url.startsWith('devtools://') && url !== 'about:blank'
        })
        return rendererPage ? await rendererPage.locator('h1').count() : 0
      },
      { timeout: 30_000, message: 'Relatix renderer page did not load' },
    )
    .toBeGreaterThan(0)
  if (!rendererPage) {
    throw new Error('Relatix renderer page was not found.')
  }
  await rendererPage.bringToFront()
  return rendererPage
}

export function resetDiagnostics(): void {
  diagnostics.consoleErrors = []
  diagnostics.pageErrors = []
  diagnostics.failedRequests = []
  diagnostics.httpErrors = []
  diagnostics.requests = []
}

export function attachDiagnostics(page: Page): void {
  resetDiagnostics()
  page.on('console', (message) => {
    if (message.type() === 'error') {
      diagnostics.consoleErrors.push(message.text())
    }
  })
  page.on('pageerror', (error) => diagnostics.pageErrors.push(error.message))
  page.on('request', (request) => diagnostics.requests.push(request.url()))
  page.on('requestfailed', (request) => {
    diagnostics.failedRequests.push(`${request.url()}: ${request.failure()?.errorText ?? 'failed'}`)
  })
  page.on('response', (response) => {
    if (response.status() >= 400 && !response.url().includes('favicon.ico')) {
      diagnostics.httpErrors.push(`${response.status()} ${response.url()}`)
    }
  })
}

export async function connectRelatix(): Promise<RelatixConnection> {
  const ready = await readReady()
  const browser = await chromium.connectOverCDP(ready.cdpUrl)
  const context = browser.contexts()[0] ?? (await browser.newContext())
  const page = await findRendererPage(context)
  attachDiagnostics(page)
  return { browser, context, page, ready }
}

export async function capture(page: Page, name: string): Promise<string> {
  await mkdir(screenshotDir, { recursive: true })
  const filePath = path.join(screenshotDir, `${name}.png`)
  await page.screenshot({ path: filePath, fullPage: true })
  return filePath
}

export async function runWorkflow(
  name: string,
  workflow: () => Promise<Record<string, unknown> | undefined>,
): Promise<void> {
  await mkdir(artifactRoot, { recursive: true })
  try {
    const details = await workflow()
    await recordWorkflow(name, 'PASS', details ?? {})
  } catch (error) {
    await recordWorkflow(name, 'FAIL', {
      error: error instanceof Error ? (error.stack ?? error.message) : String(error),
    })
    throw error
  }
}

export async function recordWorkflow(
  name: string,
  status: 'PASS' | 'FAIL',
  details: Record<string, unknown>,
): Promise<void> {
  await mkdir(artifactRoot, { recursive: true })
  let results: unknown[] = []
  try {
    const existing = await readFile(workflowResultsPath, 'utf8')
    const parsed = JSON.parse(existing) as unknown
    if (Array.isArray(parsed)) {
      results = parsed
    }
  } catch {}
  results.push({ name, status, details, recordedAt: new Date().toISOString() })
  await writeFile(workflowResultsPath, `${JSON.stringify(results, null, 2)}\n`, 'utf8')
}

function isLocalUrl(value: string): boolean {
  if (value.startsWith('data:') || value.startsWith('blob:') || value.startsWith('about:')) {
    return true
  }
  try {
    const url = new URL(value)
    return (
      url.protocol === 'data:' ||
      url.protocol === 'blob:' ||
      url.hostname === '127.0.0.1' ||
      url.hostname === 'localhost' ||
      url.hostname === '::1'
    )
  } catch {
    return true
  }
}

export async function assertCleanDiagnostics(label: string): Promise<void> {
  const remoteRequests = diagnostics.requests.filter((value) => !isLocalUrl(value))
  expect(diagnostics.consoleErrors, `${label}: browser console errors`).toEqual([])
  expect(diagnostics.pageErrors, `${label}: renderer exceptions`).toEqual([])
  expect(diagnostics.failedRequests, `${label}: failed requests`).toEqual([])
  expect(diagnostics.httpErrors, `${label}: HTTP error responses`).toEqual([])
  expect(remoteRequests, `${label}: non-local network requests`).toEqual([])

  const ready = await readReady()
  let devLog = ''
  try {
    devLog = await readFile(ready.logPath, 'utf8')
  } catch {}
  const lines = devLog.split(/\r?\n/)
  const apiFailures = lines.filter((line) => line.includes('[relatix-api]'))
  const backendErrors = lines.filter((line) =>
    /Traceback|Unhandled exception|\bERROR\b|\bCRITICAL\b/.test(line),
  )
  expect(apiFailures, `${label}: backend API failures`).toEqual([])
  expect(backendErrors, `${label}: backend error logs`).toEqual([])
}

export async function listExportFiles(ready: ReadyInfo): Promise<string[]> {
  await mkdir(ready.exportDir, { recursive: true })
  return readdir(ready.exportDir)
}

export async function clearExports(ready: ReadyInfo): Promise<void> {
  await mkdir(ready.exportDir, { recursive: true })
  for (const file of await listExportFiles(ready)) {
    await rm(path.join(ready.exportDir, file), { force: true })
  }
}

export async function waitForExportFile(
  ready: ReadyInfo,
  extension: string,
  before: string[],
): Promise<string> {
  await expect
    .poll(
      async () => {
        const files = await listExportFiles(ready)
        return files.find((file) => file.endsWith(extension) && !before.includes(file)) ?? ''
      },
      { timeout: 30_000, message: `No exported ${extension} file was created` },
    )
    .not.toBe('')
  const files = await listExportFiles(ready)
  const file = files.find((name) => name.endsWith(extension) && !before.includes(name))
  if (!file) {
    throw new Error(`Exported ${extension} file was not found.`)
  }
  return path.join(ready.exportDir, file)
}

function terminatePidTree(pid: number): void {
  if (!Number.isInteger(pid) || pid <= 0) {
    return
  }
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], {
      windowsHide: true,
      stdio: 'ignore',
    })
  }
}

export async function restartElectron(connection: RelatixConnection): Promise<RelatixConnection> {
  const previous = connection.ready
  await mkdir(path.dirname(restartRequestPath), { recursive: true })
  await writeFile(
    restartRequestPath,
    `${JSON.stringify({ requestedAt: new Date().toISOString(), previousPid: previous.frontendPid })}\n`,
    'utf8',
  )
  await connection.browser.close()
  terminatePidTree(previous.frontendPid)

  await expect
    .poll(
      async () => {
        try {
          const ready = await readReady()
          return ready.launchId > previous.launchId ? ready : null
        } catch {
          return null
        }
      },
      { timeout: 60_000, message: 'Electron did not restart for the recovery scenario' },
    )
    .not.toBeNull()

  return connectRelatix()
}
