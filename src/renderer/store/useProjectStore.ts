import { useSyncExternalStore } from 'react'
import { projectStore } from './projectStore'
import type { ProjectStoreState } from './projectStore'

const subscribe = (listener: () => void): (() => void) => projectStore.subscribe(listener)
const getSnapshot = (): ProjectStoreState => projectStore.getState()

export function useProjectStoreState(): ProjectStoreState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
