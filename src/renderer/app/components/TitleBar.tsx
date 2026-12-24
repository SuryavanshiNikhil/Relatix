import type { JSX, ReactNode } from 'react'
import type { ThemePreference } from '../../store/preferencesStore'
import { Icon } from './Icon'
import { LogoMark } from './LogoMark'

export function TitleBar({
  dirty,
  onHome,
  onShowShortcuts,
  onToggleTheme,
  projectName,
  saveState,
  status,
  theme,
}: {
  dirty: boolean
  onHome?: () => void
  onShowShortcuts: () => void
  onToggleTheme: () => void
  projectName: string
  saveState: string
  status: ReactNode
  theme: ThemePreference
}): JSX.Element {
  const brand = (
    <>
      <LogoMark size={30} variant="primary" />
      <span className="title-bar__brand-copy">
        <h1 className="visually-hidden">Relatix</h1>
        <span className="title-bar__version">v0.1.1</span>
      </span>
    </>
  )

  return (
    <header className="title-bar">
      {onHome ? (
        <button
          aria-label="Relatix home"
          className="title-bar__brand"
          onClick={onHome}
          type="button"
        >
          {brand}
        </button>
      ) : (
        <div className="title-bar__brand">{brand}</div>
      )}

      <div className="title-bar__context" aria-label="Current project">
        <span className="title-bar__context-label">Project</span>
        <span className="title-bar__context-value">{projectName || 'Untitled project'}</span>
        <span className={dirty ? 'title-bar__dirty' : 'title-bar__clean'}>
          {dirty ? 'Unsaved changes' : saveState}
        </span>
      </div>

      <div className="title-bar__right">
        {status}
        <button
          aria-label="Keyboard shortcuts"
          className="title-bar__icon-button"
          onClick={onShowShortcuts}
          title="Keyboard shortcuts (F1)"
          type="button"
        >
          <Icon name="keyboard" size={17} />
        </button>
        <button
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="title-bar__icon-button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          type="button"
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
        </button>
      </div>
    </header>
  )
}
