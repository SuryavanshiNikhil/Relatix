import { useEffect, useRef, type JSX } from 'react'
import { Icon } from './components/Icon'
import {
  formatShortcut,
  SHORTCUT_CATEGORY_ORDER,
  SHORTCUTS,
  type ShortcutCategory,
  type ShortcutDefinition,
} from './shortcuts'

export function ShortcutHelp({ onClose }: { onClose: () => void }): JSX.Element {
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    closeRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'F1' || event.key === '?') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      previouslyFocused?.focus?.()
    }
  }, [onClose])

  const groups = SHORTCUT_CATEGORY_ORDER.map((category) => ({
    category,
    entries: SHORTCUTS.filter((shortcut) => shortcut.category === category),
  })).filter((group) => group.entries.length > 0)

  return (
    <div className="shortcut-help" role="presentation">
      <div
        aria-label="Keyboard shortcuts"
        aria-modal="true"
        className="shortcut-help__dialog"
        ref={dialogRef}
        role="dialog"
      >
        <header className="shortcut-help__header">
          <div>
            <p className="shortcut-help__eyebrow">Reference</p>
            <h2>Keyboard shortcuts</h2>
            <p className="shortcut-help__intro">
              Typing in a form field keeps native text-editing keys. Shortcuts that change the
              diagram only run when no dialog is open.
            </p>
          </div>
          <button
            aria-label="Close keyboard shortcuts"
            className="shortcut-help__close"
            onClick={onClose}
            ref={closeRef}
            type="button"
          >
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="shortcut-help__groups">
          {groups.map((group) => (
            <ShortcutGroup category={group.category} entries={group.entries} key={group.category} />
          ))}
        </div>
      </div>
    </div>
  )
}

function ShortcutGroup({
  category,
  entries,
}: {
  category: ShortcutCategory
  entries: ShortcutDefinition[]
}): JSX.Element {
  return (
    <section className="shortcut-help__group" aria-label={`${category} shortcuts`}>
      <h3>{category}</h3>
      <dl>
        {entries.map((entry) => (
          <div className="shortcut-help__row" key={entry.id}>
            <dt>
              <span className="shortcut-help__label">{entry.label}</span>
              <span className="shortcut-help__description">{entry.description}</span>
            </dt>
            <dd>
              {formatShortcut(entry).map((keys) => (
                <kbd className="shortcut-help__keys" key={keys}>
                  {keys}
                </kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
