import type { components } from '../../../shared/api/generated'

type ApiSchemas = components['schemas']

export type SchemaDocument = ApiSchemas['SchemaDocument']
export type Entity = ApiSchemas['Entity']
export type EntityKind = ApiSchemas['EntityKind']
export type Attribute = ApiSchemas['Attribute']
export type AttributeKind = ApiSchemas['AttributeKind']
export type KeyStatus = ApiSchemas['KeyStatus']
export type DataType = ApiSchemas['DataType']
/** @deprecated Use DataType. Kept for backward compatibility during D-18 migration. */
export type SQLiteAffinity = DataType
export type Relationship = ApiSchemas['Relationship']
export type RelationshipEndpoint = ApiSchemas['RelationshipEndpoint']
export type Cardinality = ApiSchemas['Cardinality']
export type Participation = ApiSchemas['Participation']
export type LayoutDocument = ApiSchemas['LayoutDocument']
export type LayoutGroup = ApiSchemas['LayoutGroup']
export type LayoutBounds = ApiSchemas['LayoutBounds']
export type LayoutAnchor = ApiSchemas['LayoutAnchor']
export type LayoutPoint = ApiSchemas['LayoutPoint']
export type LayoutViewport = ApiSchemas['LayoutViewport']
export type ElementLayout = ApiSchemas['ElementLayout']
export type RelationshipLayout = ApiSchemas['RelationshipLayout']
export type ElementReference = ApiSchemas['ElementReference']
export type RelationshipEndpointReference = ApiSchemas['RelationshipEndpointReference']
export type ConnectorRoute = ApiSchemas['ConnectorRoute']
export type CardinalityLabelLayout = ApiSchemas['CardinalityLabelLayout']
export type ValidationIssue = ApiSchemas['ValidationIssue']
export type ValidationReport = ApiSchemas['ValidationReport']

export type CardinalitySummary = '1:1' | '1:M' | 'M:M'
export type SchemaOwnerKind = 'entity' | 'relationship'

export interface SchemaOwner {
  kind: SchemaOwnerKind
  id: string
}
