import type { JSX } from 'react'
import { Section } from '../layout/Section'
import { Reveal } from '../ui/Reveal'

const PRINCIPLES = [
  {
    title: 'No model in the loop',
    body: 'Schemas, diagram elements, validation issues, and SQL are produced by deterministic rules. No LLM, no inference, no generated imagery.',
  },
  {
    title: 'One canonical schema',
    body: 'The wizard, the manual form builder, and every diagram edit mutate the same domain model. Layout is separate data and never becomes the source of truth.',
  },
  {
    title: 'Sharp corners, real SVG',
    body: 'Entities are plain rectangles. Attributes are ellipses. Relationships are polygons. Exports are vector shapes, not screenshots.',
  },
  {
    title: 'Local by default',
    body: 'Projects live in a local SQLite database under application data. No telemetry, remote assets, or external API calls are part of the pipeline.',
  },
  {
    title: 'Invalid edits stay visible',
    body: 'Error-severity issues block saves and SQL until fixed. Unsaved work remains in memory, clearly marked, and guarded before it can be discarded.',
  },
]

export function Principles(): JSX.Element {
  return (
    <Section
      className="section--principles"
      eyebrow="Principles"
      id="principles"
      index="07"
      intro="The constraints are deliberate. They keep the diagram editable, the schema authoritative, and the output reproducible."
      title="Rules before convenience."
    >
      <Reveal stagger>
        <ol className="principles">
          {PRINCIPLES.map((principle, position) => (
            <li className="principle" key={principle.title}>
              <span aria-hidden="true" className="principle__index">
                {String(position + 1).padStart(2, '0')}
              </span>
              <div>
                <h3>{principle.title}</h3>
                <p>{principle.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Reveal>
    </Section>
  )
}
