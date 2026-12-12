import type { JSX } from 'react'
import { Container } from '../layout/Container'

const FACTS = [
  { label: 'No AI', detail: 'Rules only' },
  { label: 'Offline', detail: 'No network calls' },
  { label: 'Real SVG', detail: 'Editable shapes' },
  { label: 'SQLite DDL', detail: 'Deterministic output' },
  { label: 'Windows', detail: '10/11 x64' },
]

export function ProofStrip(): JSX.Element {
  return (
    <section aria-label="Product constraints" className="proof">
      <Container>
        <ul className="proof__list">
          {FACTS.map((fact) => (
            <li className="proof__item" key={fact.label}>
              <span className="proof__label">{fact.label}</span>
              <span className="proof__detail">{fact.detail}</span>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}
