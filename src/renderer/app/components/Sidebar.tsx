import type { JSX } from 'react'
import { NAVIGATION_ITEMS, type WorkspaceView } from '../navigation'
import { Icon } from './Icon'
import { LogoMark } from './LogoMark'

const GROUP_LABELS: Record<'workspace' | 'build' | 'system', string> = {
  workspace: 'Workspace',
  build: 'Build',
  system: 'System',
}

export function Sidebar({
  activeView,
  availableViews,
  onNavigate,
}: {
  activeView: WorkspaceView
  availableViews: WorkspaceView[]
  onNavigate: (view: WorkspaceView) => void
}): JSX.Element {
  const groups = ['workspace', 'build', 'system'] as const

  return (
    <aside className="app-sidebar" aria-label="Application navigation">
      <div className="app-sidebar__scroll">
        {groups.map((group) => {
          const items = NAVIGATION_ITEMS.filter(
            (item) => item.group === group && availableViews.includes(item.view),
          )
          if (items.length === 0) {
            return null
          }
          return (
            <div className="app-sidebar__group" key={group}>
              <p className="app-sidebar__group-label">{GROUP_LABELS[group]}</p>
              <nav aria-label={GROUP_LABELS[group]} className="app-sidebar__nav">
                {items.map((item) => (
                  <button
                    aria-current={activeView === item.view ? 'page' : undefined}
                    aria-label={item.ariaLabel ?? item.label}
                    aria-pressed={activeView === item.view}
                    className="app-sidebar__item"
                    key={item.view}
                    onClick={() => onNavigate(item.view)}
                    type="button"
                  >
                    <Icon name={item.icon} size={17} />
                    <span>{item.label}</span>
                    {activeView === item.view ? <span className="app-sidebar__active-dot" /> : null}
                  </button>
                ))}
              </nav>
            </div>
          )
        })}
      </div>

      <div className="app-sidebar__footer">
        <LogoMark size={24} variant="symbol" />
        <div>
          <strong>Relatix offline</strong>
          <span>Local rules · Local data</span>
        </div>
      </div>
    </aside>
  )
}
