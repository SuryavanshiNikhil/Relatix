import type { ReactNode } from 'react'
import { useInView } from '../../hooks/useInView'

interface RevealProps {
  children: ReactNode
  className?: string
  stagger?: boolean
}

export function Reveal({ children, className, stagger = false }: RevealProps): ReactNode {
  const { ref, visible } = useInView<HTMLDivElement>()
  const classes = [
    'reveal',
    stagger ? 'reveal--stagger' : '',
    visible ? 'is-visible' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes} ref={ref}>
      {children}
    </div>
  )
}
