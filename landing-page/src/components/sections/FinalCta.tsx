import type { JSX } from 'react'
import { Container } from '../layout/Container'
import { ArrowRight } from '../ui/ArrowRight'

export function FinalCta(): JSX.Element {
  return (
    <section aria-labelledby="final-cta-title" className="final-cta">
      <Container>
        <div className="final-cta__inner">
          <p className="eyebrow">
            <span className="eyebrow__index">09</span>
            The source of truth
          </p>
          <h2 id="final-cta-title">
            Keep the model.{' '}
            <span>Keep the diagram.</span>
          </h2>
          <p>
            Start with the notation, follow the workflow, and see where every edit, validation
            rule, and export lands.
          </p>
          <div className="final-cta__actions">
            <a className="button button--primary" href="#notation">
              Review the notation
              <ArrowRight className="button__icon" />
            </a>
            <a className="button button--ghost" href="#availability">
              Check availability
            </a>
          </div>
        </div>
        <p className="final-cta__foot">
          No AI · No telemetry · Offline by design
        </p>
      </Container>
    </section>
  )
}
