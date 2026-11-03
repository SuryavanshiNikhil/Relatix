import { useCallback, useEffect, useState, type JSX } from 'react'

interface HealthPayload {
  status: string
  appName: string
  appVersion: string
  backendVersion: string
  schemaVersion: number
  layoutVersion: number
  pythonVersion: string
}

type BackendViewState =
  | { kind: 'checking' }
  | { kind: 'connected'; health: HealthPayload }
  | { kind: 'error'; message: string }

export function App(): JSX.Element {
  const [state, setState] = useState<BackendViewState>({ kind: 'checking' })

  const loadHealth = useCallback(async () => {
    try {
      const response = await window.relatix.api.request<HealthPayload>({
        method: 'GET',
        path: '/api/v1/health',
      })

      if (response.ok) {
        setState({ kind: 'connected', health: response.data })
      } else {
        setState({ kind: 'error', message: response.error.message })
      }
    } catch {
      setState({
        kind: 'error',
        message: 'The secure Electron preload bridge is unavailable.',
      })
    }
  }, [])

  const checkHealth = useCallback(() => {
    setState({ kind: 'checking' })
    void loadHealth()
  }, [loadHealth])

  useEffect(() => {
    // Initial status comes from the authenticated local sidecar; state updates occur after the async request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadHealth()
  }, [loadHealth])

  return (
    <main className="app-shell">
      <section className="hero">
        <p className="eyebrow">Phase 0 foundation</p>
        <h1>Relatix</h1>
        <p className="lede">
          Offline, rule-based Chen ER diagram generation for Windows. The diagram editor is not part
          of this phase.
        </p>
      </section>

      <section className="status-card" aria-live="polite">
        <div className="status-heading">
          <h2>Backend connection</h2>
          <span className={`status-pill status-pill--${state.kind}`}>
            {state.kind === 'checking'
              ? 'Checking'
              : state.kind === 'connected'
                ? 'Connected'
                : 'Unavailable'}
          </span>
        </div>

        {state.kind === 'checking' ? (
          <p>Waiting for the authenticated local sidecar.</p>
        ) : state.kind === 'connected' ? (
          <dl className="health-grid">
            <div>
              <dt>Application</dt>
              <dd>
                {state.health.appName} {state.health.appVersion}
              </dd>
            </div>
            <div>
              <dt>Backend</dt>
              <dd>{state.health.backendVersion}</dd>
            </div>
            <div>
              <dt>Python</dt>
              <dd>{state.health.pythonVersion}</dd>
            </div>
            <div>
              <dt>Schema / layout</dt>
              <dd>
                v{state.health.schemaVersion} / v{state.health.layoutVersion}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="error-text">{state.message}</p>
        )}

        <button type="button" onClick={checkHealth} disabled={state.kind === 'checking'}>
          Check backend
        </button>

        <p className="security-note">
          The backend token is held by Electron main. It is never sent to this renderer.
        </p>
      </section>
    </main>
  )
}
