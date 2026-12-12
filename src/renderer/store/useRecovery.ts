import { useSyncExternalStore } from 'react'
import { recoveryStore, type RecoveryState } from './recoveryStore'

export function useRecoveryState(): RecoveryState {
  return useSyncExternalStore(
    recoveryStore.subscribe,
    recoveryStore.getState,
    recoveryStore.getState,
  )
}
