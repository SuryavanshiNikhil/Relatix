import type { JSX } from 'react'
import { Section } from '../layout/Section'
import { Reveal } from '../ui/Reveal'

export function Validation(): JSX.Element {
  return (
    <Section
      className="section--validation"
      eyebrow="Validation"
      id="validation"
      index="06"
      intro="Validation is a gate, not a suggestion. Errors block persistence and SQL generation; warnings remain visible without stopping a valid save."
      title="Invalid schemas never reach SQL."
    >
      <Reveal>
        <div className="gate">
          <div className="gate__column gate__column--block">
            <p className="gate__label">
              <span aria-hidden="true" className="gate__dot gate__dot--error" />
              Error severity
            </p>
            <ul className="gate__list">
              <li>Relationship endpoint references a missing entity</li>
              <li>Primary key attribute belongs to another entity</li>
              <li>Two attributes share the same identifier</li>
            </ul>
            <p className="gate__result">Blocks save and SQL generation.</p>
          </div>

          <div className="gate__spine" aria-hidden="true">
            <span>Gate</span>
            <span className="gate__spine-line" />
          </div>

          <div className="gate__column gate__column--pass">
            <p className="gate__label">
              <span aria-hidden="true" className="gate__dot gate__dot--warn" />
              Warning severity
            </p>
            <ul className="gate__list">
              <li>Semantics SQLite cannot enforce</li>
              <li>Mandatory participation that needs application logic</li>
            </ul>
            <p className="gate__result">Allowed, and surfaced in the output.</p>
          </div>
        </div>
      </Reveal>

      <Reveal>
        <div className="gate__notes">
          <p>
            The diagram keeps rendering while issues exist, so an invalid connection stays
            findable instead of disappearing.
          </p>
          <p>
            Every schema change is validated again before a project write. Invalid unsaved
            edits cannot overwrite the last valid saved project.
          </p>
        </div>
      </Reveal>
    </Section>
  )
}
