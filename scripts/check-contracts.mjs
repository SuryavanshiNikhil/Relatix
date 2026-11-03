import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateTypes } from './generate-types.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const committedPath = path.join(root, 'src', 'shared', 'api', 'generated.ts')
const tempRoot = await mkdtemp(path.join(tmpdir(), 'relatix-contracts-'))

try {
  const tempOpenApiPath = path.join(tempRoot, 'openapi.json')
  const tempGeneratedPath = path.join(tempRoot, 'generated.ts')

  await generateTypes({ openapiPath: tempOpenApiPath, generatedPath: tempGeneratedPath })

  const [committed, generated] = await Promise.all([
    readFile(committedPath, 'utf-8'),
    readFile(tempGeneratedPath, 'utf-8'),
  ])

  if (committed !== generated) {
    console.error('Generated API types are stale. Run: npm run generate:types')
    process.exitCode = 1
  } else {
    console.log('Generated API types are current.')
  }
} finally {
  await rm(tempRoot, { recursive: true, force: true })
}
