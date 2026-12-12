import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import openapiTS, { astToString } from 'openapi-typescript'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const backendRoot = path.join(root, 'backend')
const backendPython = path.join(backendRoot, '.venv', 'Scripts', 'python.exe')
const defaultOpenApiPath = path.join(root, 'src', 'shared', 'api', 'openapi.json')
const defaultGeneratedPath = path.join(root, 'src', 'shared', 'api', 'generated.ts')

function requireBackendPython() {
  if (!existsSync(backendPython)) {
    throw new Error(
      'Backend virtual environment is missing. Create backend\\.venv and install requirements.lock first.',
    )
  }
}

function exportOpenApi(openapiPath) {
  const result = spawnSync(
    backendPython,
    ['-m', 'relatix_backend.scripts.export_openapi', '--out', openapiPath],
    {
      cwd: backendRoot,
      env: { ...process.env, PYTHONUTF8: '1' },
      stdio: 'inherit',
    },
  )

  if (result.status !== 0) {
    throw new Error(`OpenAPI export failed with exit code ${result.status ?? 'unknown'}.`)
  }
}

export async function generateTypes({
  openapiPath = defaultOpenApiPath,
  generatedPath = defaultGeneratedPath,
} = {}) {
  requireBackendPython()
  await mkdir(path.dirname(openapiPath), { recursive: true })
  await mkdir(path.dirname(generatedPath), { recursive: true })

  exportOpenApi(openapiPath)
  const ast = await openapiTS(pathToFileURL(openapiPath), {
    defaultNonNullable: false,
  })
  await writeFile(generatedPath, astToString(ast), 'utf-8')
}

const invokedDirectly =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url

if (invokedDirectly) {
  generateTypes().catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
