import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const openapiPath = path.resolve('src/shared/api/openapi.json')
const openapi = JSON.parse(readFileSync(openapiPath, 'utf8')) as {
  components?: { schemas?: Record<string, unknown> }
  paths?: Record<string, unknown>
}

describe('canonical schema contract', () => {
  it('contains the Pydantic domain schemas and Phase 2 API routes', () => {
    const schemas = openapi.components?.schemas ?? {}

    expect(schemas).toEqual(
      expect.objectContaining({
        Attribute: expect.any(Object),
        Entity: expect.any(Object),
        Relationship: expect.any(Object),
        RelationshipEndpoint: expect.any(Object),
        SchemaDocument: expect.any(Object),
      }),
    )
    expect(Object.keys(openapi.paths ?? {})).toEqual([
      '/api/v1/health',
      '/api/v1/sql/generate',
      '/api/v1/validate',
    ])
  })
})
