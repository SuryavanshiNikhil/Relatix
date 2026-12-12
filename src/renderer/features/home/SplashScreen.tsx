import type { JSX } from 'react'
import splashDark from '../../assets/branding/relatix-splash-dark.png'
import splashLight from '../../assets/branding/relatix-splash-light.png'
import type { ThemePreference } from '../../store/preferencesStore'
import { Icon } from '../../app/components/Icon'

type StepState = 'complete' | 'active' | 'pending'

function SplashStep({ label, state }: { label: string; state: StepState }): JSX.Element {
  return (
    <li className={`splash__step splash__step--${state}`}>
      <span className="splash__step-icon" aria-hidden="true">
        {state === 'complete' ? <Icon name="check" size={13} /> : <span className="splash__dot" />}
      </span>
      <span>{label}</span>
    </li>
  )
}

export function SplashScreen({
  backendState,
  projectState,
  theme,
}: {
  backendState: 'checking' | 'connected' | 'error'
  projectState: 'idle' | 'loading' | 'ready' | 'error'
  theme: ThemePreference
}): JSX.Element {
  const backendStep: StepState =
    backendState === 'connected' ? 'complete' : backendState === 'checking' ? 'active' : 'complete'
  const projectStep: StepState =
    projectState === 'ready' || projectState === 'error'
      ? 'complete'
      : projectState === 'loading'
        ? 'active'
        : 'pending'
  const workspaceStep: StepState =
    backendStep === 'complete' && projectStep === 'complete' ? 'active' : 'pending'
  const splashSrc = theme === 'dark' ? splashDark : splashLight

  return (
    <div
      aria-label="Starting Relatix"
      className={`splash splash--${theme}`}
      data-shortcut-transparent="true"
      data-theme={theme}
      role="dialog"
    >
      <img
        alt="Relatix ER Diagram Generator splash screen"
        className="splash__image"
        draggable={false}
        src={splashSrc}
      />
      <div className="splash__overlay">
        <div className="splash__status" aria-live="polite">
          <ul className="splash__steps" aria-label="Startup progress">
            <SplashStep
              label={backendState === 'error' ? 'Backend unavailable' : 'Starting secure backend'}
              state={backendStep}
            />
            <SplashStep
              label={
                projectState === 'error' ? 'Project library unavailable' : 'Loading project library'
              }
              state={projectStep}
            />
            <SplashStep label="Preparing workspace" state={workspaceStep} />
          </ul>
        </div>
      </div>
    </div>
  )
}
