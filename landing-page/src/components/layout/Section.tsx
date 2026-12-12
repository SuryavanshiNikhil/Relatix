import type { JSX, ReactNode } from 'react'
import { Container } from './Container'

interface SectionProps {
  id: string
  index: string
  eyebrow: string
  title: string
  intro?: string
  children: ReactNode
  className?: string
}

export function Section({
  id,
  index,
  eyebrow,
  title,
  intro,
  children,
  className,
}: SectionProps): JSX.Element {
  const headingId = `${id}-heading`

  return (
    <section
      aria-labelledby={headingId}
      className={className ? `section ${className}` : 'section'}
      id={id}
    >
      <Container>
        <div className="section__head">
          <div className="section__heading">
            <p className="eyebrow">
              <span className="eyebrow__index">{index}</span>
              {eyebrow}
            </p>
            <h2 id={headingId}>{title}</h2>
          </div>
          {intro ? <p className="section__intro">{intro}</p> : null}
        </div>
        {children}
      </Container>
    </section>
  )
}
