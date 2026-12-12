import type { JSX } from 'react'
import logoDark from '../../assets/branding/relatix-logo-dark.png'

export function LogoMark({ className }: { className?: string }): JSX.Element {
  return (
    <img
      alt="Relatix"
      className={className ? `brand__logo ${className}` : 'brand__logo'}
      decoding="async"
      draggable={false}
      height={160}
      src={logoDark}
      width={480}
    />
  )
}
