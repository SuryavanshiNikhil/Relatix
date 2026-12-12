import type { JSX } from 'react'
import { OUTPUTS } from '../../data/outputs'
import { Section } from '../layout/Section'
import { Reveal } from '../ui/Reveal'

export function Outputs(): JSX.Element {
  return (
    <Section
      className="section--outputs"
      eyebrow="Outputs"
      id="outputs"
      index="05"
      intro="The validated schema feeds every output. SVG stays the primary diagram export; SQL is generated only when the model has zero errors."
      title="One schema. Five outputs."
    >
      <div className="outputs">
        <Reveal>
          <ul className="output-list">
            {OUTPUTS.map((output) => (
              <li className="output" key={output.name}>
                <span className="output__note">{output.note}</span>
                <div>
                  <h3>{output.name}</h3>
                  <p>{output.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal>
          <figure className="specimen">
            <div className="specimen__bar">
              <span>SPECIMEN · SQLITE DDL</span>
              <span className="specimen__tag">Illustrative</span>
            </div>
            <pre className="code">
              <code>
                <span className="code__comment">
                  {'-- generated from the validated schema\n'}
                </span>
                <span className="code__keyword">CREATE TABLE</span> &quot;customer&quot; (
                {'\n  '}&quot;customer_id&quot; INTEGER <span className="code__keyword">NOT NULL</span>,
                {'\n  '}&quot;name&quot; TEXT <span className="code__keyword">NOT NULL</span>,
                {'\n  '}&quot;email&quot; TEXT <span className="code__keyword">NOT NULL</span>,
                {'\n  '}<span className="code__keyword">PRIMARY KEY</span> (&quot;customer_id&quot;),
                {'\n  '}<span className="code__keyword">UNIQUE</span> (&quot;email&quot;)
                {'\n);\n\n'}
                <span className="code__keyword">CREATE TABLE</span> &quot;orders&quot; (
                {'\n  '}&quot;order_id&quot; INTEGER <span className="code__keyword">NOT NULL</span>,
                {'\n  '}&quot;customer_id&quot; INTEGER <span className="code__keyword">NOT NULL</span>,
                {'\n  '}&quot;placed_at&quot; TEXT <span className="code__keyword">NOT NULL</span>,
                {'\n  '}<span className="code__keyword">PRIMARY KEY</span> (&quot;order_id&quot;),
                {'\n  '}<span className="code__keyword">FOREIGN KEY</span> (&quot;customer_id&quot;)
                {'\n    '}<span className="code__keyword">REFERENCES</span> &quot;customer&quot;
                (&quot;customer_id&quot;)
                {'\n);'}
              </code>
            </pre>
            <figcaption className="specimen__foot">
              <span>Illustrative output shape</span>
              <span>Quoted identifiers · deterministic order</span>
            </figcaption>
          </figure>
        </Reveal>
      </div>
    </Section>
  )
}
