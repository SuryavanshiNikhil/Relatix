import type { JSX } from 'react'
import { NOTATION } from '../../data/notation'
import { NotationGlyph } from '../diagram/NotationGlyph'
import { Section } from '../layout/Section'
import { Reveal } from '../ui/Reveal'

export function NotationShowcase(): JSX.Element {
  return (
    <Section
      eyebrow="Notation"
      id="notation"
      index="01"
      intro="Chen notation is rendered literally: sharp entity rectangles, attribute ellipses, relationship diamonds, and connectors that belong to the schema. No decorative shortcuts."
      title="The notation is the interface."
    >
      <Reveal stagger>
        <ul className="notation-grid">
          {NOTATION.map((entry, position) => (
            <li className="notation-item" key={entry.kind}>
              <span aria-hidden="true" className="notation-item__index">
                {String(position + 1).padStart(2, '0')}
              </span>
              <div className="notation-item__glyph">
                <NotationGlyph kind={entry.kind} />
              </div>
              <div className="notation-item__body">
                <h3>{entry.name}</h3>
                <p>{entry.description}</p>
              </div>
            </li>
          ))}
        </ul>
      </Reveal>
    </Section>
  )
}
