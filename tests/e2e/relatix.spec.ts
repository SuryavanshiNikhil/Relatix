import { expect, test, type Page } from '@playwright/test'
import { readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

import {
  assertCleanDiagnostics,
  capture,
  clearExports,
  connectRelatix,
  listExportFiles,
  readReady,
  restartElectron,
  runWorkflow,
  waitForExportFile,
  type RelatixConnection,
} from './harness'

test.describe.configure({ mode: 'serial' })

interface MinimalAttribute {
  keyStatus?: string
  name: string
}

interface MinimalEntity {
  attributes?: MinimalAttribute[]
  name: string
}

interface MinimalEndpoint {
  cardinality?: string
  participation?: string
}

interface MinimalRelationship {
  endpoints?: MinimalEndpoint[]
  identifying?: boolean
  name: string
}

interface MinimalExport {
  project: { name: string; revision: number } | null
  schema: {
    entities: MinimalEntity[]
    relationships: MinimalRelationship[]
  }
}

interface SchemaFacts {
  core: {
    entities: string[]
    relationship: {
      cardinalities: string[]
      name: string
      participations: string[]
    }
  }
  entities: string[]
  projectName: string | null
  relationships: string[]
  revision: number | null
}

let connection: RelatixConnection
let wizardFacts: SchemaFacts
let manualRevision = 0

async function switchView(page: Page, name: 'Manual builder' | 'Guided wizard' | 'Diagram') {
  await page.getByRole('button', { name, exact: true }).click()
}

async function openExportWorkspace(page: Page) {
  await page.locator('.app-sidebar').getByRole('button', { name: 'Export', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Export workspace' })).toBeVisible()
}

function projectControls(page: Page) {
  return page.getByRole('region', { name: 'Project controls' })
}

function wizardPanel(page: Page) {
  return page.getByRole('region', { name: 'Guided schema wizard' })
}

async function expectSaved(page: Page) {
  const saveStatus = projectControls(page).getByTestId('save-status')
  await expect(saveStatus).toHaveText(/^saved\b/i)
  await expect(saveStatus).toContainText('No unsaved changes')
}

async function addManualAttribute(
  page: Page,
  input: { name: string; kind: string; key: string; parent?: string },
) {
  await page.getByLabel('New attribute name').fill(input.name)
  await page.getByLabel('New attribute kind').selectOption(input.kind)
  await page.getByLabel('New attribute data type').selectOption('TEXT')
  await page.getByLabel('New attribute key status').selectOption(input.key)
  await page.getByLabel('New attribute parent').selectOption(input.parent ?? '')
  await page.getByRole('button', { name: 'Add attribute', exact: true }).click()
}

async function exportJson(page: Page): Promise<MinimalExport> {
  const ready = await readReady()
  await openExportWorkspace(page)
  await clearExports(ready)
  const before = await listExportFiles(ready)
  await page.getByRole('button', { name: 'Export JSON' }).click()
  await expect(page.getByTestId('export-status')).toContainText('Saved', { ignoreCase: true })
  const file = await waitForExportFile(ready, '.json', before)
  return JSON.parse(await readFile(file, 'utf8')) as MinimalExport
}

function factsFromExport(document: MinimalExport): SchemaFacts {
  const places = document.schema.relationships.find(
    (relationship) => relationship.name === 'Places',
  )
  const endpoints = places?.endpoints ?? []
  return {
    core: {
      entities: document.schema.entities
        .map((entity) => entity.name)
        .filter((name) => name === 'Customer' || name === 'Order')
        .sort(),
      relationship: {
        cardinalities: endpoints
          .map((endpoint) => endpoint.cardinality ?? '')
          .filter(Boolean)
          .sort(),
        name: places?.name ?? '',
        participations: endpoints
          .map((endpoint) => endpoint.participation ?? '')
          .filter(Boolean)
          .sort(),
      },
    },
    entities: document.schema.entities.map((entity) => entity.name).sort(),
    projectName: document.project?.name ?? null,
    relationships: document.schema.relationships.map((relationship) => relationship.name).sort(),
    revision: document.project?.revision ?? null,
  }
}

async function getEntityX(page: Page, name: string): Promise<number> {
  const group = page.locator(`g[aria-label="Move entity ${name}"]`)
  await expect(group).toBeVisible()
  const value = await group.locator('rect').first().getAttribute('x')
  if (value === null) {
    throw new Error(`Entity ${name} has no x coordinate.`)
  }
  return Number(value)
}

async function getEntityPositions(page: Page, names: string[]): Promise<string> {
  const positions = await Promise.all(
    names.map(async (name) => [name, await getEntityX(page, name)] as const),
  )
  return JSON.stringify(positions)
}

async function dragEntity(page: Page, name: string, deltaX: number, deltaY: number) {
  const box = await page.locator(`g[aria-label="Move entity ${name}"]`).boundingBox()
  if (!box) {
    throw new Error(`Entity ${name} has no bounding box.`)
  }
  const startX = box.x + box.width / 2
  const startY = box.y + box.height / 2
  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX + deltaX, startY + deltaY, { steps: 10 })
  await page.mouse.up()
}

test.beforeAll(async () => {
  connection = await connectRelatix()
})

test.afterAll(async () => {
  await assertCleanDiagnostics('final diagnostics')
  if (connection?.browser) {
    await connection.browser.close()
  }
})

test('startup and backend health through npm run dev', async () => {
  const page = connection.page
  await runWorkflow('startup-and-health', async () => {
    await expect(page.getByRole('heading', { name: 'Relatix' })).toBeVisible()
    await expect(page.locator('.status-pill')).toContainText('Connected')
    await page.getByRole('button', { name: 'Check backend' }).click()
    await expect(page.locator('.status-pill')).toContainText('Connected')
    await expect(page.locator('.status-card')).toContainText('Python')
    const screenshot = await capture(page, '01-startup-health')
    return { cdpUrl: connection.ready.cdpUrl, screenshot }
  })
  await assertCleanDiagnostics('startup-and-health')
})

test('guided wizard creates a valid canonical schema', async () => {
  const page = connection.page
  await runWorkflow('guided-wizard', async () => {
    await switchView(page, 'Guided wizard')
    await page.getByLabel('Wizard project name').fill('Relatix Wizard Project')

    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel('Wizard entity name').fill('Customer')
    await page.getByRole('button', { name: 'Add entity', exact: true }).click()
    await page.getByLabel('Wizard entity name').fill('Order')
    await page.getByRole('button', { name: 'Add entity', exact: true }).click()

    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel('Wizard attribute entity').selectOption({ label: 'Customer' })
    await page.getByLabel('Wizard attribute name').fill('CustomerID')
    await page.getByLabel('Wizard attribute key').selectOption('primary')
    await page.getByRole('button', { name: 'Add attribute', exact: true }).click()
    await page.getByLabel('Wizard attribute entity').selectOption({ label: 'Order' })
    await page.getByLabel('Wizard attribute name').fill('OrderID')
    await page.getByLabel('Wizard attribute key').selectOption('primary')
    await page.getByRole('button', { name: 'Add attribute', exact: true }).click()

    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel('Wizard relationship name').fill('Places')
    await page.getByLabel('Wizard first entity').selectOption({ label: 'Customer' })
    await page.getByLabel('Wizard second entity').selectOption({ label: 'Order' })
    await page.getByLabel('Wizard cardinality').selectOption('1:M')
    await page.getByLabel('Wizard first participation').selectOption('mandatory')
    await page.getByLabel('Wizard second participation').selectOption('optional')
    await page.getByRole('button', { name: 'Add relationship', exact: true }).click()

    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByRole('button', { name: 'Validate schema' }).click()
    await expect(page.getByRole('heading', { name: 'Review schema' })).toBeVisible()
    await wizardPanel(page).getByRole('button', { name: 'Create project', exact: true }).click()
    await expectSaved(page)

    const exported = await exportJson(page)
    wizardFacts = factsFromExport(exported)
    expect(wizardFacts.projectName).toBe('Relatix Wizard Project')
    expect(wizardFacts.revision).not.toBeNull()
    expect(wizardFacts.core.entities).toEqual(['Customer', 'Order'])
    expect(wizardFacts.core.relationship).toEqual({
      cardinalities: ['1', 'M'],
      name: 'Places',
      participations: ['mandatory', 'optional'],
    })
    const screenshot = await capture(page, '02-guided-wizard')
    return { ...wizardFacts, screenshot }
  })
  await assertCleanDiagnostics('guided-wizard')
})

test('manual builder validates, creates the same schema, and guards unsaved edits', async () => {
  const page = connection.page
  await runWorkflow('manual-builder', async () => {
    await page.getByRole('button', { name: 'New project', exact: true }).click()
    await page.getByLabel('Project name').fill('Relatix Manual Project')
    await projectControls(page).getByRole('button', { name: 'Create project', exact: true }).click()
    await expect(page.getByText(/Project was not created because validation found/)).toBeVisible()

    await switchView(page, 'Manual builder')
    await page.getByLabel('New entity name').fill('Customer')
    await page.getByRole('button', { name: 'Add entity', exact: true }).click()
    await page.getByRole('button', { name: /^Customer \(strong\)/ }).click()
    await addManualAttribute(page, { name: 'CustomerID', kind: 'simple', key: 'primary' })
    await addManualAttribute(page, { name: 'Address', kind: 'composite', key: 'none' })
    await addManualAttribute(page, {
      name: 'City',
      kind: 'simple',
      key: 'none',
      parent: 'Address',
    })
    await addManualAttribute(page, { name: 'Phone', kind: 'multivalued', key: 'none' })
    await addManualAttribute(page, { name: 'Discount', kind: 'derived', key: 'none' })

    await page.getByLabel('New entity name').fill('Order')
    await page.getByRole('button', { name: 'Add entity', exact: true }).click()
    await page.getByRole('button', { name: /^Order \(strong\)/ }).click()
    await addManualAttribute(page, { name: 'OrderID', kind: 'simple', key: 'primary' })

    await page.getByLabel('Weak entity name').fill('Employee')
    await page.getByLabel('Identifying relationship name').fill('Employs')
    await page.getByLabel('Partial key name').fill('EmployeeNo')
    await page.getByRole('button', { name: 'Add weak entity' }).click()

    await page.getByLabel('New relationship name').fill('Places')
    await page.getByLabel('Relationship first entity').selectOption({ label: 'Customer' })
    await page.getByLabel('Relationship second entity').selectOption({ label: 'Order' })
    await page.getByLabel('New relationship cardinality').selectOption('1:M')
    await page.getByLabel('First endpoint participation').selectOption('mandatory')
    await page.getByLabel('Second endpoint participation').selectOption('optional')
    await page.getByRole('button', { name: 'Add relationship', exact: true }).click()
    await page.getByRole('button', { name: /^Places ·/ }).click()
    await page.getByLabel('New relationship attribute name').fill('PlacedAt')
    await page.getByRole('button', { name: 'Add relationship attribute' }).click()

    await projectControls(page).getByRole('button', { name: 'Create project', exact: true }).click()
    await expectSaved(page)

    const exported = await exportJson(page)
    const manualFacts = factsFromExport(exported)
    expect(manualFacts.projectName).toBe('Relatix Manual Project')
    expect(manualFacts.revision).not.toBeNull()
    manualRevision = manualFacts.revision ?? -1
    expect(manualFacts.core).toEqual(wizardFacts.core)
    expect(manualFacts.entities).toEqual(['Customer', 'Employee', 'Order'])
    expect(manualFacts.relationships).toEqual(['Employs', 'Places'])

    await switchView(page, 'Manual builder')
    await page.getByLabel('New attribute name').fill('Temporary')
    await page.getByRole('button', { name: 'Add attribute', exact: true }).click()
    await page.getByRole('button', { name: 'New project', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Unsaved changes' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save and continue' })).toBeVisible()
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(page.getByLabel('Project name')).toHaveValue('Relatix Manual Project')

    await page.getByRole('button', { name: 'New project', exact: true }).click()
    await page.getByRole('button', { name: 'Discard changes' }).click()
    await expect(page.getByLabel('Project name')).toHaveValue('Untitled project')
    await page.getByLabel('Open project').selectOption({ label: 'Relatix Manual Project' })
    await expect(page.getByLabel('Project name')).toHaveValue('Relatix Manual Project')

    const screenshot = await capture(page, '03-manual-builder')
    return { ...manualFacts, screenshot }
  })
  await assertCleanDiagnostics('manual-builder')
})

test('live Chen diagram supports editing, layout, and notation', async () => {
  const page = connection.page
  await runWorkflow('live-diagram', async () => {
    await switchView(page, 'Diagram')
    const diagram = page.getByTestId('chen-diagram')
    await expect(diagram).toBeVisible()

    const workspaceLayout = await page.evaluate(() => {
      const shell = document.querySelector('.app-shell--diagram')
      const tools = document.querySelector('.diagram-workspace__tools')
      const canvas = document.querySelector('.diagram-workspace__canvas')
      const properties = document.querySelector('.diagram-workspace__inspector')
      if (!shell || !tools || !canvas || !properties) {
        throw new Error('Diagram workspace surfaces are missing.')
      }
      const bounds = (element: Element) => {
        const rect = element.getBoundingClientRect()
        return { left: rect.left, right: rect.right, width: rect.width }
      }
      return {
        bodyClientWidth: document.body.clientWidth,
        bodyScrollWidth: document.body.scrollWidth,
        canvas: bounds(canvas),
        properties: bounds(properties),
        shellClientWidth: shell.clientWidth,
        shellScrollWidth: shell.scrollWidth,
        tools: bounds(tools),
      }
    })
    expect(workspaceLayout.shellScrollWidth).toBeLessThanOrEqual(
      workspaceLayout.shellClientWidth + 1,
    )
    expect(workspaceLayout.bodyScrollWidth).toBeLessThanOrEqual(workspaceLayout.bodyClientWidth + 1)
    expect(workspaceLayout.canvas.left).toBeGreaterThanOrEqual(workspaceLayout.tools.right - 1)
    expect(workspaceLayout.properties.left).toBeGreaterThanOrEqual(workspaceLayout.canvas.right - 1)
    expect(workspaceLayout.canvas.width).toBeGreaterThan(300)
    expect(workspaceLayout.properties.width).toBeGreaterThan(200)

    const beforeX = await getEntityX(page, 'Customer')
    await dragEntity(page, 'Customer', 90, 45)
    await expect.poll(() => getEntityX(page, 'Customer')).not.toBe(beforeX)
    const draggedX = await getEntityX(page, 'Customer')

    await switchView(page, 'Manual builder')
    await page.getByLabel('Rename Customer').fill('CustomerRenamed')
    await page.getByLabel('Rename Customer').press('Tab')
    await switchView(page, 'Diagram')
    await expect(page.locator('g[aria-label="Move entity CustomerRenamed"]')).toBeVisible()
    expect(await getEntityX(page, 'CustomerRenamed')).toBe(draggedX)

    const names = ['CustomerRenamed', 'Order', 'Employee']
    const manualPositions = await getEntityPositions(page, names)
    await page.getByRole('button', { name: 'Auto Layout' }).click()
    await expect(page.getByRole('status', { name: 'Calculating a new layout…' })).toHaveCount(0)
    await expect.poll(() => getEntityPositions(page, names)).not.toBe(manualPositions)
    const autoPositions = await getEntityPositions(page, names)

    await page.getByRole('button', { name: 'Undo layout' }).click()
    await expect.poll(() => getEntityPositions(page, names)).toBe(manualPositions)
    await page.getByRole('button', { name: 'Redo layout' }).click()
    await expect.poll(() => getEntityPositions(page, names)).toBe(autoPositions)

    const transformBefore = await diagram.locator(':scope > g').getAttribute('transform')
    const box = await diagram.boundingBox()
    if (!box) {
      throw new Error('Diagram has no bounding box.')
    }
    const viewport = await page.evaluate(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
    }))
    const minX = Math.max(box.x + 1, 0)
    const maxX = Math.min(box.x + box.width - 1, viewport.width - 1)
    const minY = Math.max(box.y + 1, 0)
    const maxY = Math.min(box.y + box.height - 1, viewport.height - 1)
    if (minX > maxX || minY > maxY) {
      throw new Error('Diagram has no visible area for cursor-centered zoom.')
    }
    await page.mouse.move(
      Math.min(Math.max(box.x + box.width / 2, minX), maxX),
      Math.min(Math.max(box.y + box.height / 2, minY), maxY),
    )
    await page.mouse.wheel(0, -400)
    await expect
      .poll(() => diagram.locator(':scope > g').getAttribute('transform'))
      .not.toBe(transformBefore)
    await page.getByRole('button', { name: 'Fit to screen' }).click()

    const entityRect = page.locator('g[aria-label="Move entity CustomerRenamed"] rect').first()
    expect(await entityRect.getAttribute('rx')).toBeNull()

    const weakEntity = page.locator('g[aria-label="Move entity Employee"]')
    await expect(weakEntity.locator('rect')).toHaveCount(2)

    const identifyingRelationship = page.locator('g[aria-label="Move relationship Employs"]')
    await expect(identifyingRelationship.locator('polygon')).toHaveCount(2)

    const multivalued = page.locator('g.chen-attribute').filter({ hasText: /^Phone$/ })
    await expect(multivalued.locator('ellipse')).toHaveCount(2)

    const derived = page.locator('g.chen-attribute').filter({ hasText: /^Discount$/ })
    expect(await derived.locator('ellipse').first().getAttribute('stroke-dasharray')).toBe('6 4')

    const primaryKey = page.locator('g.chen-attribute').filter({ hasText: /^CustomerID$/ })
    expect(await primaryKey.locator('line').first().getAttribute('stroke-dasharray')).toBeNull()

    const partialKey = page.locator('g.chen-attribute').filter({ hasText: /^EmployeeNo$/ })
    expect(await partialKey.locator('line').first().getAttribute('stroke-dasharray')).toBe('6 4')

    const cardinalityLabels = page.locator('[data-testid^="cardinality-label-"]')
    expect(await cardinalityLabels.count()).toBeGreaterThanOrEqual(4)
    const connectorGroups = page.locator('[data-testid^="diagram-connector-"]')
    expect(await connectorGroups.count()).toBeGreaterThan(0)
    expect(
      await page.locator('[data-testid^="diagram-connector-"] polyline').count(),
    ).toBeGreaterThan(await connectorGroups.count())

    const screenshot = await capture(page, '04-live-diagram')
    return {
      screenshot,
      connectorCount: await connectorGroups.count(),
      entityCount: names.length,
      positions: autoPositions,
    }
  })
  await assertCleanDiagnostics('live-diagram')
})

test('exports, validation gates, and project reopening work from the real UI', async () => {
  const page = connection.page
  await runWorkflow('exports-and-reopen', async () => {
    const ready = await readReady()
    const finalPositions = await getEntityPositions(page, ['CustomerRenamed', 'Order', 'Employee'])
    await projectControls(page).getByRole('button', { name: 'Save project', exact: true }).click()
    await expectSaved(page)

    await openExportWorkspace(page)
    await clearExports(ready)
    await page.getByRole('button', { name: 'Export SVG' }).click()
    await expect(page.getByTestId('export-status')).toContainText('Saved', { ignoreCase: true })
    const svgFile = await waitForExportFile(ready, '.svg', [])
    const svg = await readFile(svgFile, 'utf8')
    expect(svg).toContain('<svg')
    expect(svg).toContain('<ellipse')
    expect(svg).toContain('<polygon')
    expect(svg).not.toContain('<image')
    expect(svg).not.toContain('<foreignObject')

    await clearExports(ready)
    await page.getByRole('button', { name: 'Export PNG' }).click()
    await expect(page.getByTestId('export-status')).toContainText('Saved', { ignoreCase: true })
    const pngFile = await waitForExportFile(ready, '.png', [])
    const png = await readFile(pngFile)
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')

    await clearExports(ready)
    await page.getByRole('button', { name: 'Export PDF' }).click()
    await expect(page.getByTestId('export-status')).toContainText('Saved', { ignoreCase: true })
    const pdfFile = await waitForExportFile(ready, '.pdf', [])
    const pdf = await readFile(pdfFile)
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')

    await clearExports(ready)
    await page.getByRole('button', { name: 'Export SQL' }).click()
    await expect(page.getByTestId('export-status')).toContainText('Saved', { ignoreCase: true })
    const sqlFile = await waitForExportFile(ready, '.sql', [])
    const sql = await readFile(sqlFile, 'utf8')
    expect(sql).toContain('PRAGMA foreign_keys = ON;')
    expect(sql).toContain('CREATE TABLE "CustomerRenamed"')
    expect(sql).toContain('FOREIGN KEY')

    await page.getByRole('button', { name: 'Export SQL' }).click()
    await expect(page.getByTestId('export-status')).toContainText('Saved', { ignoreCase: true })
    expect(await readFile(sqlFile, 'utf8')).toBe(sql)

    const exported = await exportJson(page)
    expect(exported.project?.name).toBe('Relatix Manual Project')
    manualRevision = exported.project?.revision ?? manualRevision

    await page.getByRole('button', { name: 'New project', exact: true }).click()
    await page.getByLabel('Open project').selectOption({ label: 'Relatix Manual Project' })
    await expect(page.getByLabel('Project name')).toHaveValue('Relatix Manual Project')
    await switchView(page, 'Diagram')
    await expect
      .poll(() => getEntityPositions(page, ['CustomerRenamed', 'Order', 'Employee']))
      .toBe(finalPositions)

    await switchView(page, 'Manual builder')
    await page.getByLabel('Key status for CustomerID').selectOption('none')
    await projectControls(page).getByRole('button', { name: 'Save project', exact: true }).click()
    await expect(page.getByText(/Project was not saved because validation found/)).toBeVisible()
    await openExportWorkspace(page)
    await clearExports(ready)
    await page.getByRole('button', { name: 'Export SQL' }).click()
    await expect(page.getByTestId('export-status')).toContainText('Fix validation errors')
    expect((await listExportFiles(ready)).filter((file) => file.endsWith('.sql'))).toEqual([])

    const screenshot = await capture(page, '05-exports-validation-reopen')
    return {
      screenshot,
      svgBytes: svg.length,
      pngBytes: png.length,
      pdfBytes: pdf.length,
      sqlBytes: sql.length,
    }
  })
  await assertCleanDiagnostics('exports-and-reopen')
})

test('crash recovery preserves the last valid project and blocks invalid saves', async () => {
  const page = connection.page
  await runWorkflow('crash-recovery', async () => {
    await expect(page.getByText(/Project was not saved because validation found/)).toBeVisible()
    await page.waitForTimeout(1_500)

    connection = await restartElectron(connection)
    const recoveredPage = connection.page
    await expect(recoveredPage.getByRole('dialog', { name: 'Crash recovery' })).toBeVisible()
    await expect(recoveredPage.getByText('Unsaved work was recovered')).toBeVisible()
    await recoveredPage.getByRole('button', { name: 'Review recovered edits' }).click()
    await expect(recoveredPage.getByRole('dialog', { name: 'Recovery review' })).toBeVisible()
    await recoveredPage.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(recoveredPage.getByRole('dialog', { name: 'Recovery review' })).not.toBeVisible()

    await switchView(recoveredPage, 'Manual builder')
    await expect(recoveredPage.getByLabel('Key status for CustomerID')).toHaveValue('none')
    await projectControls(recoveredPage)
      .getByRole('button', { name: 'Save project', exact: true })
      .click()
    await expect(
      recoveredPage.getByText(/Project was not saved because validation found/),
    ).toBeVisible()

    await recoveredPage.getByRole('button', { name: 'New project', exact: true }).click()
    await recoveredPage.getByRole('button', { name: 'Discard changes' }).click()
    await recoveredPage.getByLabel('Open project').selectOption({ label: 'Relatix Manual Project' })
    await expect(recoveredPage.getByLabel('Project name')).toHaveValue('Relatix Manual Project')
    await expect(recoveredPage.getByLabel('Key status for CustomerID')).toHaveValue('primary')

    const exported = await exportJson(recoveredPage)
    const recoveredFacts = factsFromExport(exported)
    expect(recoveredFacts.projectName).toBe('Relatix Manual Project')
    expect(recoveredFacts.revision).toBe(manualRevision)
    expect(recoveredFacts.revision).not.toBeNull()

    const screenshot = await capture(recoveredPage, '06-crash-recovery')
    return { ...recoveredFacts, screenshot }
  })
  await assertCleanDiagnostics('crash-recovery')
})

interface FullExportDocument {
  exportKind: string
  exportVersion: number
  project: { id: string; name: string; description: string; revision: number } | null
  schema: {
    documentId: string
    entities: Array<{ id: string; name: string }>
    relationships: unknown[]
  }
  layout: {
    schemaDocumentId: string
    viewport: { zoom: number; panX: number; panY: number }
    entities: Array<{
      elementId: string
      bounds?: { x: number; y: number; width: number; height: number }
    }>
    connectors: unknown[]
    groups?: unknown[]
    lockedElementIds?: unknown[]
  }
}

async function dismissRecoveryPrompt(page: Page): Promise<void> {
  const prompt = page.getByRole('dialog', { name: 'Crash recovery' })
  try {
    await prompt.waitFor({ state: 'visible', timeout: 3000 })
  } catch {
    return
  }
  await page.getByRole('button', { name: 'Later', exact: true }).click()
  await expect(prompt).toHaveCount(0)
}

test('import restores the exported schema and exact diagram state from a file', async () => {
  const page = connection.page
  await runWorkflow('project-import', async () => {
    await dismissRecoveryPrompt(page)
    const ready = await readReady()
    await openExportWorkspace(page)
    await clearExports(ready)
    const before = await listExportFiles(ready)
    await page.getByRole('button', { name: 'Export JSON' }).click()
    await expect(page.getByTestId('export-status')).toContainText('Saved', { ignoreCase: true })
    const exportPath = await waitForExportFile(ready, '.json', before)
    const exportedText = await readFile(exportPath, 'utf8')
    const exported = JSON.parse(exportedText) as FullExportDocument
    expect(exported.exportKind).toBe('relatix-project')
    expect(exported.project?.name).toBe('Relatix Manual Project')
    expect(exported.layout.entities.length).toBeGreaterThanOrEqual(3)
    expect(exported.layout.connectors.length).toBeGreaterThan(0)

    const importTarget = path.join(ready.exportDir, 'import-target.json')
    await writeFile(importTarget, exportedText, 'utf8')

    await page
      .locator('.app-sidebar')
      .getByRole('button', { name: 'Projects', exact: true })
      .click()
    await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible()
    await page.getByRole('button', { name: 'Import project' }).click()

    const duplicate = await page.getByRole('dialog', { name: 'Import a duplicate project?' })
    await expect(duplicate).toContainText('same exported identity')
    await expect(duplicate).toContainText('Relatix Manual Project (imported)')
    await page.getByRole('button', { name: 'Import as a new copy' }).click()

    const banner = page.locator('.projects-page__import-success')
    await expect(banner).toContainText('Imported “Relatix Manual Project (imported)”')
    await dismissRecoveryPrompt(page)
    await page
      .getByRole('button', { name: 'Open imported Relatix Manual Project (imported)' })
      .click()

    await expect(page.getByLabel('Project name')).toHaveValue('Relatix Manual Project (imported)')
    await switchView(page, 'Diagram')
    const expectedPositions = ['CustomerRenamed', 'Order', 'Employee'].map((name) => {
      const entityId = exported.schema.entities.find((entity) => entity.name === name)?.id
      const bounds = exported.layout.entities.find((entry) => entry.elementId === entityId)?.bounds
      return [name, bounds?.x] as const
    })
    expect(await getEntityPositions(page, ['CustomerRenamed', 'Order', 'Employee'])).toBe(
      JSON.stringify(expectedPositions),
    )
    const viewport = await page.getByTestId('chen-diagram').evaluate((svg) => ({
      viewBox: svg.getAttribute('viewBox'),
    }))
    expect(viewport.viewBox).toBeTruthy()

    await openExportWorkspace(page)
    await clearExports(ready)
    const beforeReexport = await listExportFiles(ready)
    await page.getByRole('button', { name: 'Export JSON' }).click()
    await expect(page.getByTestId('export-status')).toContainText('Saved', { ignoreCase: true })
    const reexportPath = await waitForExportFile(ready, '.json', beforeReexport)
    const reexported = JSON.parse(await readFile(reexportPath, 'utf8')) as FullExportDocument
    expect(reexported.project?.id).not.toBe(exported.project?.id)
    expect(reexported.project?.name).toBe('Relatix Manual Project (imported)')
    expect(reexported.layout.schemaDocumentId).toBe(exported.layout.schemaDocumentId)
    expect(reexported.schema).toEqual(exported.schema)
    expect(reexported.layout).toEqual(exported.layout)

    await writeFile(importTarget, '{invalid-json', 'utf8')
    await page
      .locator('.app-sidebar')
      .getByRole('button', { name: 'Projects', exact: true })
      .click()
    await page.getByRole('button', { name: 'Import project' }).click()
    const failed = await page.getByRole('alertdialog', { name: 'Import failed' })
    await expect(failed).toContainText('IMPORT_INVALID_JSON')
    await page.getByRole('button', { name: 'Close', exact: true }).click()
    await rm(importTarget, { force: true })

    const screenshot = await capture(page, '07-project-import')
    return {
      screenshot,
      importedSchemaDocumentId: reexported.layout.schemaDocumentId,
      restoredEntities: exported.layout.entities.length,
      restoredConnectors: exported.layout.connectors.length,
    }
  })
  await assertCleanDiagnostics('project-import')
})
