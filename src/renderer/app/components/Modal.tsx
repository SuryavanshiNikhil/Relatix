import { useEffect, useId, useRef, type JSX, type ReactNode, type RefObject } from 'react'

export type ModalRole = 'dialog' | 'alertdialog'

export interface ModalProps {
  /** Whether the dialog should be visible. */
  open: boolean
  /** Called on Escape or any cancel-intent close. Never discards data on its own. */
  onClose: () => void
  role?: ModalRole
  title: ReactNode
  description?: ReactNode
  error?: ReactNode
  /** Accessible name override. When set, the visible title is not used as the name. */
  ariaLabel?: string
  danger?: boolean
  /** Element focused when the dialog opens; falls back to the dialog panel. */
  initialFocusRef?: RefObject<HTMLElement | null>
  /** Extra dialog content rendered between the description and the action row. */
  children?: ReactNode
  /** Action buttons rendered in the dialog footer. */
  actions?: ReactNode
}

/**
 * Single reusable centered dialog shell. Owns the overlay, panel styling,
 * accessible naming, Escape handling, initial focus, and focus restoration so
 * every confirmation behaves the same way in both themes.
 */
export function Modal({
  actions,
  ariaLabel,
  children,
  danger = false,
  description,
  error,
  initialFocusRef,
  onClose,
  open,
  role = 'dialog',
  title,
}: ModalProps): JSX.Element | null {
  const titleId = useId()
  const descriptionId = useId()
  const panelRef = useRef<HTMLElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) {
      return
    }
    restoreFocusRef.current = document.activeElement as HTMLElement | null
    const focusTarget = initialFocusRef?.current ?? panelRef.current
    focusTarget?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return
      }
      event.preventDefault()
      onCloseRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      restoreFocusRef.current?.focus?.()
    }
  }, [initialFocusRef, open])

  if (!open) {
    return null
  }

  return (
    <div className="app-modal-overlay">
      <section
        aria-describedby={description ? descriptionId : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabel ? undefined : titleId}
        aria-modal="true"
        className={`app-modal${danger ? ' app-modal--danger' : ''}`}
        ref={panelRef}
        role={role}
        tabIndex={-1}
      >
        <h2 id={ariaLabel ? undefined : titleId}>{title}</h2>
        {description ? <p id={descriptionId}>{description}</p> : null}
        {error ? (
          <p className="app-modal__error" role="alert">
            {error}
          </p>
        ) : null}
        {children}
        {actions ? <div className="app-modal__actions">{actions}</div> : null}
      </section>
    </div>
  )
}
