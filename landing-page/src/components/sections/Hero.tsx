import type { JSX } from 'react'
import { ChenDiagram } from '../diagram/ChenDiagram'
import { Container } from '../layout/Container'
import { ArrowRight } from '../ui/ArrowRight'

export function Hero(): JSX.Element {
  return (
    <section aria-labelledby="hero-title" className="hero">
      <div aria-hidden="true" className="hero__atmosphere" />
      <Container className="hero__inner">
        <div className="hero__copy">
          <p className="eyebrow hero__eyebrow">
            <span className="eyebrow__index">00</span>
            Offline Windows application · Deterministic rules
          </p>
          <h1 id="hero-title">
            Your schema, drawn.{' '}
            <span className="hero__em">Your diagram, still yours.</span>
          </h1>
          <p className="hero__lede">
            Relatix turns structured input into an editable Chen ER diagram, a validated
            schema, and deterministic SQLite DDL. Every shape is real SVG. Every edit updates
            the same source of truth.
          </p>
          <div className="hero__actions">
            <a className="button button--primary" href="#notation">
              Explore the notation
              <ArrowRight className="button__icon" />
            </a>
            <a className="button button--ghost" href="#workflow">
              See the workflow
            </a>
          </div>
          <dl className="hero__specs">
            <div>
              <dt>Platform</dt>
              <dd>Windows 10/11 x64</dd>
            </div>
            <div>
              <dt>Exports</dt>
              <dd>SVG · PNG · PDF · JSON · SQL</dd>
            </div>
            <div>
              <dt>Network</dt>
              <dd>Not required</dd>
            </div>
          </dl>
        </div>

        <figure className="board">
          <div className="board__bar">
            <span className="board__label">CHEN · 1:M</span>
            <span className="board__sub">Editable SVG</span>
          </div>
          <div
            aria-label="Illustrative Chen diagram"
            className="board__canvas"
            role="region"
            tabIndex={0}
          >
            <ChenDiagram />
          </div>
          <figcaption className="board__foot">
            <span>Illustrative model</span>
            <span>Not a product screenshot</span>
          </figcaption>
        </figure>
      </Container>
    </section>
  )
}
