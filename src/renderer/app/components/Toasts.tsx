import type { JSX } from 'react'
import { toastStore } from '../../store/toastStore'
import { useToasts } from '../../store/useToasts'
import { Icon } from './Icon'

/**
 * Compact transient feedback for save/delete/export outcomes and API errors.
 * Validation errors stay in the validation panel and next to their fields.
 */
export function Toasts(): JSX.Element | null {
  const toasts = useToasts()

  if (toasts.length === 0) {
    return null
  }

  return (
    <div className="app-toasts" aria-live="polite">
      {toasts.map((toast) => (
        <div
          className={`app-toast app-toast--${toast.tone}`}
          key={toast.id}
          role={toast.tone === 'error' || toast.tone === 'warning' ? 'alert' : 'status'}
        >
          <div className="app-toast__copy">
            <strong>{toast.title}</strong>
            {toast.message ? <p>{toast.message}</p> : null}
          </div>
          <button
            aria-label="Dismiss notification"
            className="app-toast__dismiss"
            onClick={() => toastStore.dismiss(toast.id)}
            type="button"
          >
            <Icon name="close" size={12} />
          </button>
        </div>
      ))}
    </div>
  )
}
