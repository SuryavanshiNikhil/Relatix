import type { RelatixApi } from '../preload/types'

declare global {
  interface Window {
    relatix: RelatixApi
  }
}

export {}
