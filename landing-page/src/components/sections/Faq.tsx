import type { JSX } from 'react'
import { FAQ } from '../../data/faq'
import { Section } from '../layout/Section'
import { Reveal } from '../ui/Reveal'

export function Faq(): JSX.Element {
  return (
    <Section
      eyebrow="FAQ"
      id="faq"
      index="09"
      intro="Direct answers about the model, the files, and the constraints."
      title="Questions, answered plainly."
    >
      <Reveal>
        <div className="faq">
          {FAQ.map((entry) => (
            <details className="faq__item" key={entry.question}>
              <summary>
                <span className="faq__question">{entry.question}</span>
                <span aria-hidden="true" className="faq__mark" />
              </summary>
              <p>{entry.answer}</p>
            </details>
          ))}
        </div>
      </Reveal>
    </Section>
  )
}
