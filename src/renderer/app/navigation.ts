import type { IconName } from './components/Icon'

export type WorkspaceView =
  'home' | 'new' | 'projects' | 'manual' | 'wizard' | 'diagram' | 'sql' | 'export' | 'settings'

export interface NavigationItem {
  label: string
  view: WorkspaceView
  icon: IconName
  group: 'workspace' | 'build' | 'system'
  ariaLabel?: string
}

export const NAVIGATION_ITEMS: NavigationItem[] = [
  { label: 'Home', view: 'home', icon: 'home', group: 'workspace' },
  {
    label: 'New project',
    view: 'new',
    icon: 'plus',
    group: 'workspace',
    ariaLabel: 'Start a new project',
  },
  { label: 'Projects', view: 'projects', icon: 'folder', group: 'workspace' },
  { label: 'Manual builder', view: 'manual', icon: 'attributes', group: 'build' },
  { label: 'Guided wizard', view: 'wizard', icon: 'wizard', group: 'build' },
  { label: 'Diagram', view: 'diagram', icon: 'diagram', group: 'build' },
  { label: 'SQL & schema', view: 'sql', icon: 'database', group: 'build' },
  { label: 'Export', view: 'export', icon: 'download', group: 'build' },
  { label: 'Settings', view: 'settings', icon: 'settings', group: 'system' },
]
