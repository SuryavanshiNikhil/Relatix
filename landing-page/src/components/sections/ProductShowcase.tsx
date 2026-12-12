import type { JSX } from 'react'
import { Section } from '../layout/Section'
import { Reveal } from '../ui/Reveal'

interface Screenshot {
  src: string
  alt: string
  label: string
  title: string
  caption: string
}

const FEATURED_SCREENSHOT: Screenshot = {
  src: '/images/diagram-editor.png',
  alt: 'Screenshot of the Relatix diagram workspace with a Customer, Order, and weak Employee entity, attributes, and Places and Employs relationships',
  label: 'Diagram editor',
  title: 'The live Chen editor',
  caption:
    'Entities, attributes, relationships, cardinality labels, and key underlines — edited as real SVG shapes driven by the same canonical schema.',
}

const SCREENSHOTS: Screenshot[] = [
  {
    src: '/images/guided-wizard.png',
    alt: 'Screenshot of the Relatix guided wizard on the Relationships step, with Customer and Order set to a 1:M relationship',
    label: 'Guided wizard',
    title: 'Guided schema creation',
    caption:
      'Answer project, entity, attribute, and relationship questions step by step; the wizard builds the same canonical schema as the manual builder.',
  },
  {
    src: '/images/manual-builder.png',
    alt: 'Screenshot of the Relatix manual builder listing Customer, Order, and Employee entities with Employs and Places relationships and a PlacedAt relationship attribute',
    label: 'Manual builder',
    title: 'Direct form building',
    caption:
      'Add strong and weak entities, composite, multivalued, and derived attributes, and relationship attributes from explicit forms.',
  },
  {
    src: '/images/sql-schema.png',
    alt: 'Screenshot of the Relatix SQL and schema view showing generated SQLite CREATE TABLE statements with zero validation errors',
    label: 'SQL & schema',
    title: 'Deterministic SQLite output',
    caption:
      'Generate quoted SQLite DDL from the validated schema — the summary shows entity and relationship counts with 0 validation errors.',
  },
  {
    src: '/images/export-options.png',
    alt: 'Screenshot of the Relatix export workspace with diagram content toggles and Export SVG, PNG, and PDF buttons',
    label: 'Export',
    title: 'SVG-first exports',
    caption:
      'Choose which diagram details to draw, then export editable SVG, PNG, PDF, project JSON, or validated SQLite DDL.',
  },
]

function ScreenshotFigure({ screenshot }: { screenshot: Screenshot }): JSX.Element {
  return (
    <figure className="shot">
      <div className="shot__frame">
        <img
          alt={screenshot.alt}
          decoding="async"
          height={923}
          loading="lazy"
          src={screenshot.src}
          width={1483}
        />
      </div>
      <figcaption className="shot__caption">
        <p className="shot__label">{screenshot.label}</p>
        <h3>{screenshot.title}</h3>
        <p>{screenshot.caption}</p>
      </figcaption>
    </figure>
  )
}

export function ProductShowcase(): JSX.Element {
  return (
    <Section
      className="section--showcase"
      eyebrow="Product screenshots"
      id="product"
      index="04"
      intro="Captured from the desktop application itself — the same workspace, wizard, builder, SQL view, and export studio described above, running on a sample Northwind Traders schema."
      title="See the real workspace."
    >
      <div className="showcase">
        <Reveal>
          <figure className="shot shot--featured">
            <div className="shot__bar">
              <span>Screenshot · {FEATURED_SCREENSHOT.label}</span>
              <span className="shot__tag">Actual application</span>
            </div>
            <div className="shot__frame">
              <img
                alt={FEATURED_SCREENSHOT.alt}
                decoding="async"
                height={923}
                loading="lazy"
                src={FEATURED_SCREENSHOT.src}
                width={1483}
              />
            </div>
            <figcaption className="shot__caption shot__caption--featured">
              <div>
                <p className="shot__label">{FEATURED_SCREENSHOT.label}</p>
                <h3>{FEATURED_SCREENSHOT.title}</h3>
              </div>
              <p>{FEATURED_SCREENSHOT.caption}</p>
            </figcaption>
          </figure>
        </Reveal>

        <Reveal stagger>
          <ul className="showcase-grid">
            {SCREENSHOTS.map((screenshot) => (
              <li key={screenshot.src}>
                <ScreenshotFigure screenshot={screenshot} />
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </Section>
  )
}
