import type { JSX } from 'react'
import { WORKFLOW } from '../../data/workflow'
import { Section } from '../layout/Section'
import { Reveal } from '../ui/Reveal'

export function Workflow(): JSX.Element {
  return (
    <Section
      className="section--workflow"
      eyebrow="Workflow"
      id="workflow"
      index="02"
      intro="Five stages, one canonical model. The wizard, the manual form builder, and the diagram editor all write to the same schema."
      title="From description to DDL."
    >
      <Reveal stagger>
        <ol className="workflow">
          {WORKFLOW.map((step, position) => (
            <li className="workflow__step" key={step.title}>
              <span aria-hidden="true" className="workflow__index">
                {String(position + 1).padStart(2, '0')}
              </span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
              <p className="workflow__output">
                <span>Produces</span>
                {step.output}
              </p>
            </li>
          ))}
        </ol>
      </Reveal>
    </Section>
  )
}
