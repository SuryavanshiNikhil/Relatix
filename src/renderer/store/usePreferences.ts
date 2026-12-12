import { useSyncExternalStore } from 'react'
import { preferencesStore, type PreferencesState } from './preferencesStore'

export function usePreferences(): PreferencesState {
  return useSyncExternalStore(
    preferencesStore.subscribe,
    preferencesStore.getState,
    preferencesStore.getState,
  )
}
