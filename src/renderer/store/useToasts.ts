import { useSyncExternalStore } from 'react'
import { toastStore, type Toast } from './toastStore'

export function useToasts(): Toast[] {
  return useSyncExternalStore(toastStore.subscribe, toastStore.getState, toastStore.getState)
}
