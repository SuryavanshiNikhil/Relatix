export type SchemaOperationErrorCode =
  | 'INVALID_NAME'
  | 'DUPLICATE_NAME'
  | 'DUPLICATE_ID'
  | 'NOT_FOUND'
  | 'INVALID_OWNER'
  | 'INVALID_KEY'
  | 'INVALID_ATTRIBUTE'
  | 'INVALID_PARENT'
  | 'INVALID_RELATIONSHIP'
  | 'INVALID_ENDPOINT'
  | 'INVALID_CARDINALITY'
  | 'MISSING_OWNER_RELATIONSHIP'
  | 'ID_GENERATION_UNAVAILABLE'

export class SchemaOperationError extends Error {
  readonly code: SchemaOperationErrorCode

  constructor(code: SchemaOperationErrorCode, message: string) {
    super(message)
    this.name = 'SchemaOperationError'
    this.code = code
  }
}

export function isSchemaOperationError(value: unknown): value is SchemaOperationError {
  return value instanceof SchemaOperationError
}
