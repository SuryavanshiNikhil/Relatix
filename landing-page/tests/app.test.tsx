import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from '../src/App'

describe('landing page', () => {
  it('renders the product message and primary navigation', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /your schema, drawn\. your diagram, still yours\./i,
      }),
    ).toBeInTheDocument()

    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'The notation is the interface.' }))
      .toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'From description to DDL.' }))
      .toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Built like a tool, not a demo.' }))
      .toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'One schema. Five outputs.' }))
      .toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Invalid schemas never reach SQL.' }))
      .toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Rules before convenience.' }))
      .toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 2, name: 'Available when it is actually available.' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Questions, answered plainly.' }))
      .toBeInTheDocument()
  })

  it('uses the official Relatix logo in the header and footer', () => {
    render(<App />)

    const logos = screen.getAllByRole('img', { name: 'Relatix' })
    expect(logos).toHaveLength(2)

    for (const logo of logos) {
      expect(logo.getAttribute('src')).toMatch(/relatix-logo-dark/)
    }

    const brandLinks = screen.getAllByRole('link', { name: /relatix home/i })
    expect(brandLinks).toHaveLength(2)
    expect(brandLinks[0]).toHaveAccessibleName('Relatix home Windows')
    expect(brandLinks[1]).toHaveAccessibleName('Relatix home')
  })

  it('shows genuine product screenshots in a dedicated showcase section', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { level: 2, name: 'See the real workspace.' }),
    ).toBeInTheDocument()

    const screenshots = screen.getAllByRole('img', {
      name: /^screenshot of the relatix/i,
    })
    expect(screenshots).toHaveLength(5)

    for (const screenshot of screenshots) {
      expect(screenshot.getAttribute('src')).toMatch(/^\/images\/[a-z-]+\.png$/)
    }
  })

  it('does not present a fabricated download or external release link', () => {
    render(<App />)

    const links = screen.getAllByRole('link')
    expect(links.some((link) => link.hasAttribute('download'))).toBe(false)
    expect(
      links.some((link) => /^https?:/i.test(link.getAttribute('href') ?? '')),
    ).toBe(false)
    expect(screen.getAllByText(/not yet published/i).length).toBeGreaterThan(0)
    expect(screen.getByText('No release link is configured.')).toBeInTheDocument()
    expect(
      screen.getByText('What must happen before downloads are enabled:'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /download for windows/i })).toBeNull()
  })

  it('marks the hero diagram as illustrative rather than a screenshot', () => {
    render(<App />)

    expect(screen.getByText('Illustrative model')).toBeInTheDocument()
    expect(screen.getByText('Not a product screenshot')).toBeInTheDocument()
  })

  it('renders all five export formats and the validation gate', () => {
    render(<App />)

    for (const format of ['Editable SVG', 'PNG', 'PDF', 'Project JSON', 'SQLite DDL']) {
      expect(
        screen.getAllByRole('heading', { level: 3, name: format }).length,
      ).toBeGreaterThan(0)
    }

    expect(screen.getByText('Blocks save and SQL generation.')).toBeInTheDocument()
    expect(screen.getByText('Allowed, and surfaced in the output.')).toBeInTheDocument()
  })
})
