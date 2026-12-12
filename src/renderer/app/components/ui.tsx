import type { ButtonHTMLAttributes, JSX, ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
type ButtonSize = 'sm' | 'md' | 'lg'

export interface AppButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: IconName
  size?: ButtonSize
  variant?: ButtonVariant
}

export function AppButton({
  children,
  className = '',
  icon,
  size = 'md',
  type = 'button',
  variant = 'secondary',
  ...props
}: AppButtonProps): JSX.Element {
  return (
    <button
      className={`ui-button ui-button--${variant} ui-button--${size} ${className}`.trim()}
      type={type}
      {...props}
    >
      {icon ? <Icon name={icon} size={size === 'sm' ? 14 : 16} /> : null}
      {children}
    </button>
  )
}

export function Panel({
  actions,
  children,
  className = '',
  description,
  title,
}: {
  actions?: ReactNode
  children: ReactNode
  className?: string
  description?: ReactNode
  title?: ReactNode
}): JSX.Element {
  return (
    <section className={`ui-panel ${className}`.trim()}>
      {title || actions ? (
        <header className="ui-panel__header">
          <div className="ui-panel__heading">
            {title ? <h2>{title}</h2> : null}
            {description ? <p>{description}</p> : null}
          </div>
          {actions ? <div className="ui-panel__actions">{actions}</div> : null}
        </header>
      ) : null}
      <div className="ui-panel__body">{children}</div>
    </section>
  )
}

export function StatusChip({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'success' | 'warning' | 'error' | 'accent'
}): JSX.Element {
  return <span className={`ui-chip ui-chip--${tone}`}>{children}</span>
}

export function EmptyState({
  actions,
  description,
  icon = 'info',
  title,
}: {
  actions?: ReactNode
  description: ReactNode
  icon?: IconName
  title: string
}): JSX.Element {
  return (
    <div className="ui-empty-state">
      <span className="ui-empty-state__icon">
        <Icon name={icon} size={24} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {actions ? <div className="ui-empty-state__actions">{actions}</div> : null}
    </div>
  )
}
