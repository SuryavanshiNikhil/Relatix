import { readFileSync } from 'node:fs'
import path from 'node:path'
import openapiTS, { astToString } from 'openapi-typescript'
import { describe, expect, it } from 'vitest'

const openapiPath = path.resolve('src/shared/api/openapi.json')
const generatedPath = path.resolve('src/shared/api/generated.ts')
const openapi = JSON.parse(readFileSync(openapiPath, 'utf8')) as {
  components?: { schemas?: Record<string, unknown> }
  paths?: Record<string, unknown>
}
const generated = readFileSync(generatedPath, 'utf8')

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
        ProjectCreateRequest: expect.any(Object),
        ProjectUpdateRequest: expect.any(Object),
        ProjectRecord: expect.any(Object),
        ProjectSummary: expect.any(Object),
      }),
    )
    expect(Object.keys(openapi.paths ?? {})).toEqual([
      '/api/v1/health',
      '/api/v1/projects',
      '/api/v1/projects/{project_id}',
      '/api/v1/sql/generate',
      '/api/v1/validate',
    ])
  })

  it('preserves OpenAPI required and optional property semantics', () => {
    expect(generated).toMatch(/derivationDescription\?: string \| null;/)
    expect(generated).toMatch(/sourceAnchor\?: components\["schemas"\]\["LayoutAnchor"\] \| null;/)
    expect(generated).toMatch(/bounds\?: components\["schemas"\]\["LayoutBounds"\] \| null;/)
    expect(generated).toMatch(/entities\?: components\["schemas"\]\["ElementLayout"\]\[\];/)
    expect(generated).toMatch(/elementId: string;/)
  })

  it('keeps required nullable properties required', async () => {
    const schema = {
      openapi: '3.1.0',
      info: { title: 'Contract test', version: '1.0.0' },
      paths: {},
      components: {
        schemas: {
          RequiredNullable: {
            type: 'object',
            properties: {
              value: { type: ['string', 'null'] },
            },
            required: ['value'],
          },
          OptionalNullable: {
            type: 'object',
            properties: {
              value: { type: ['string', 'null'], default: null },
            },
          },
          OptionalNonNullable: {
            type: 'object',
            properties: {
              value: { type: 'string', default: 'default' },
            },
          },
          RequiredProperty: {
            type: 'object',
            properties: {
              value: { type: 'string' },
            },
            required: ['value'],
          },
        },
      },
    } as Parameters<typeof openapiTS>[0]

    const output = astToString(await openapiTS(schema, { defaultNonNullable: false }))

    expect(output).toMatch(/RequiredNullable: \{[\s\S]*?value: string \| null;/)
    expect(output).toMatch(/OptionalNullable: \{[\s\S]*?value\?: string \| null;/)
    expect(output).toMatch(/OptionalNonNullable: \{[\s\S]*?value\?: string;/)
    expect(output).toMatch(/RequiredProperty: \{[\s\S]*?value: string;/)
  })
})
