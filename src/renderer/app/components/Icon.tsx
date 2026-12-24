import type { JSX } from 'react'

export type IconName =
  | 'home'
  | 'plus'
  | 'folder'
  | 'diagram'
  | 'database'
  | 'download'
  | 'upload'
  | 'settings'
  | 'wizard'
  | 'check'
  | 'warning'
  | 'info'
  | 'chevron-right'
  | 'chevron-left'
  | 'grid'
  | 'magnet'
  | 'zoom-in'
  | 'zoom-out'
  | 'fit'
  | 'undo'
  | 'redo'
  | 'save'
  | 'refresh'
  | 'trash'
  | 'sun'
  | 'moon'
  | 'search'
  | 'close'
  | 'attributes'
  | 'cardinality'
  | 'cursor'
  | 'hand'
  | 'entity'
  | 'relationship'
  | 'weak-entity'
  | 'composite'
  | 'multivalued'
  | 'derived'
  | 'connector'
  | 'note'
  | 'keyboard'

const PATHS: Record<IconName, JSX.Element> = {
  home: <path d="M3 10.5 12 3l9 7.5M5.5 9.5V21h13V9.5M9.5 21v-6h5v6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  folder: <path d="M3 6.5h6l2 2h10v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  diagram: (
    <>
      <rect x="2.5" y="9" width="6" height="6" />
      <path d="m12 4 4 8-4 8-4-8z" />
      <rect x="18" y="9" width="4" height="6" />
      <path d="M8.5 12h3.5M16.5 12h1.5" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="6" rx="8" ry="3" />
      <path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
    </>
  ),
  download: <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />,
  upload: <path d="M12 15V3m0 0 4 4m-4-4L8 7M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9 7 7m10 10 2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" />
    </>
  ),
  wizard: (
    <>
      <path d="m5 19 9-9 4 4-9 9z" />
      <path d="m14 10 1.5-4.5L20 4l-1.5 4.5zM4 4l.8 2.2L7 7l-2.2.8L4 10l-.8-2.2L1 7l2.2-.8z" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  warning: <path d="M12 3 2.5 20h19zM12 9v5m0 3h.01" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6m0-9h.01" />
    </>
  ),
  'chevron-right': <path d="m9 5 7 7-7 7" />,
  'chevron-left': <path d="m15 5-7 7 7 7" />,
  grid: (
    <>
      <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
    </>
  ),
  magnet: <path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4m4 0h4" />,
  'zoom-in': (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5M10.5 7.5v6m-3-3h6" />
    </>
  ),
  'zoom-out': (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5m-10-8h6" />
    </>
  ),
  fit: <path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5" />,
  undo: <path d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 0 12" />,
  redo: <path d="m15 7 5 5-5 5m5-5H10a6 6 0 0 0 0 12" />,
  save: <path d="M4 3h13l3 3v15H4zM8 3v6h8V3M8 21v-7h8v7" />,
  refresh: <path d="M20 7v5h-5M4 17v-5h5M19 12a7 7 0 0 0-12-4L4 11m1 1a7 7 0 0 0 12 4l3-3" />,
  trash: <path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v6m4-6v6" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
    </>
  ),
  moon: <path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5z" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </>
  ),
  close: <path d="m5 5 14 14M19 5 5 19" />,
  attributes: (
    <>
      <ellipse cx="8" cy="12" rx="5" ry="3.5" />
      <ellipse cx="17" cy="12" rx="5" ry="3.5" />
    </>
  ),
  cardinality: <path d="M4 6v12M9 9h6M9 15h6M20 6v12" />,
  cursor: <path d="m5 3 14 8-6.2 1.4L9.6 19z" />,
  hand: (
    <path d="M8 12V6a2 2 0 0 1 4 0v5m0-3a2 2 0 0 1 4 0v3m0-2a2 2 0 0 1 4 0v5a6 6 0 0 1-6 6h-2a6 6 0 0 1-5.2-3L4 14.5a2 2 0 0 1 3.4-2.1z" />
  ),
  entity: <rect x="3.5" y="6" width="17" height="12" />,
  relationship: <path d="m12 3 9 9-9 9-9-9z" />,
  'weak-entity': (
    <>
      <rect x="2.5" y="5" width="19" height="14" />
      <rect x="5.5" y="8" width="13" height="8" />
    </>
  ),
  composite: (
    <>
      <ellipse cx="8" cy="12" rx="5" ry="3.5" />
      <ellipse cx="17" cy="7" rx="3.5" ry="2.5" />
      <ellipse cx="17" cy="17" rx="3.5" ry="2.5" />
      <path d="m12.5 10.8 1.5-2m-1.5 4.4 1.5 2" />
    </>
  ),
  multivalued: (
    <>
      <ellipse cx="12" cy="12" rx="8.5" ry="6" />
      <ellipse cx="12" cy="12" rx="5.5" ry="3.5" />
    </>
  ),
  derived: <ellipse cx="12" cy="12" rx="8.5" ry="6" strokeDasharray="3 2" />,
  connector: (
    <>
      <circle cx="5" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
      <path d="M7 12h10" />
    </>
  ),
  note: <path d="M6 3h8l4 4v14H6zM14 3v5h4M9 13h6M9 17h5" />,
  keyboard: (
    <>
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <path d="M6 9.5h.01M9 9.5h.01M12 9.5h.01M15 9.5h.01M18 9.5h.01M6 12.5h.01M9 12.5h.01M12 12.5h.01M15 12.5h.01M18 12.5h.01M8 15.5h8" />
    </>
  ),
}

export function Icon({
  name,
  size = 18,
  className,
}: {
  name: IconName
  size?: number
  className?: string
}): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      className={className ? `ui-icon ${className}` : 'ui-icon'}
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
      viewBox="0 0 24 24"
      width={size}
    >
      {PATHS[name]}
    </svg>
  )
}
