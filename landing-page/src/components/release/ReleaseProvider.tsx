import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import {
  parseLatestRelease,
  releaseConfig,
  type ReleaseInfo,
} from '../../config/release'

export type ReleaseState =
  | { status: 'unconfigured' }
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'ready'; release: ReleaseInfo }

const ReleaseContext = createContext<ReleaseState>({ status: 'unconfigured' })

export function useRelease(): ReleaseState {
  return useContext(ReleaseContext)
}

export function ReleaseProvider({ children }: { children: ReactNode }): ReactNode {
  const [state, setState] = useState<ReleaseState>(() =>
    releaseConfig.configured ? { status: 'loading' } : { status: 'unconfigured' },
  )

  useEffect(() => {
    const apiUrl = releaseConfig.latestReleaseApiUrl
    if (!releaseConfig.configured || !apiUrl) {
      return
    }

    const controller = new AbortController()

    void (async () => {
      try {
        const response = await fetch(apiUrl, {
          headers: { Accept: 'application/vnd.github+json' },
          signal: controller.signal,
        })
        if (!response.ok) {
          setState({ status: 'unavailable' })
          return
        }
        const payload: unknown = await response.json()
        const release = parseLatestRelease(payload)
        setState(release ? { status: 'ready', release } : { status: 'unavailable' })
      } catch {
        if (!controller.signal.aborted) {
          setState({ status: 'unavailable' })
        }
      }
    })()

    return () => controller.abort()
  }, [])

  return <ReleaseContext.Provider value={state}>{children}</ReleaseContext.Provider>
}
