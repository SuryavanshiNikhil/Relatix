import type { JSX } from 'react'
import logoDark from '../../assets/branding/relatix-logo-dark.png'
import logoLight from '../../assets/branding/relatix-logo-light.png'
import symbolDark from '../../assets/branding/relatix-symbol-dark.png'
import symbolLight from '../../assets/branding/relatix-symbol-light.png'
import { usePreferences } from '../../store/usePreferences'

type LogoVariant = 'primary' | 'symbol'

export function LogoMark({
  size = 36,
  variant = 'symbol',
}: {
  size?: number
  variant?: LogoVariant
}): JSX.Element {
  const { theme } = usePreferences()
  const src =
    variant === 'primary'
      ? theme === 'dark'
        ? logoDark
        : logoLight
      : theme === 'dark'
        ? symbolDark
        : symbolLight
  const aspect = variant === 'primary' ? 2172 / 724 : 1
  const width = variant === 'primary' ? Math.round(size * aspect) : size

  return (
    <img
      alt={variant === 'primary' ? 'Relatix' : ''}
      aria-hidden={variant === 'symbol'}
      className={`logo-mark logo-mark--${variant}`}
      draggable={false}
      height={size}
      src={src}
      style={{ height: size, width, objectFit: 'contain' }}
      width={width}
    />
  )
}
