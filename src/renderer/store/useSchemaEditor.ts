import { useSyncExternalStore } from 'react'
import { schemaEditorStore } from './schemaEditorStore'
import type { SchemaEditorState } from './schemaEditorStore'

export function useSchemaEditorState(): SchemaEditorState {
  return useSyncExternalStore(
    schemaEditorStore.subscribe,
    schemaEditorStore.getState,
    schemaEditorStore.getState,
  )
}
