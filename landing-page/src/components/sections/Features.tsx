import type { JSX } from 'react'
import { FEATURES } from '../../data/features'
import { Section } from '../layout/Section'
import { Reveal } from '../ui/Reveal'

export function Features(): JSX.Element {
  return (
    <Section
      className="section--capabilities"
      eyebrow="Capabilities"
      id="capabilities"
      index="03"
      intro="A complete local toolchain for building, editing, validating, and exporting a data model. Every capability below is part of the application."
      title="Built like a tool, not a demo."
    >
      <Reveal stagger>
        <ul className="feature-grid">
          {FEATURES.map((feature, position) => (
            <li className="feature" key={feature.title}>
              <div className="feature__top">
                <span aria-hidden="true" className="feature__index">
                  {String(position + 1).padStart(2, '0')}
                </span>
                <span className="feature__meta">{feature.meta}</span>
              </div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </li>
          ))}
        </ul>
      </Reveal>
    </Section>
  )
}
