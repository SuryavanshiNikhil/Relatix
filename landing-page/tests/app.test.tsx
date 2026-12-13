import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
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

  it('shows an honest unavailable state when the release lookup fails', async () => {
    render(<App />)

    expect((await screen.findAllByText('Release unavailable')).length).toBeGreaterThan(0)
    expect(screen.queryByRole('link', { name: /download for windows/i })).toBeNull()

    const releasesLink = screen.getByRole('link', { name: /view releases on github/i })
    expect(releasesLink.getAttribute('href')).toBe(
      'https://github.com/SuryavanshiNikhil/Relatix/releases',
    )
    expect(releasesLink.getAttribute('rel')).toContain('noopener')
    expect(releasesLink.getAttribute('target')).toBe('_blank')
  })

  it('resolves the published release and links the real installer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          tag_name: 'v0.1.0',
          html_url: 'https://github.com/SuryavanshiNikhil/Relatix/releases/tag/v0.1.0',
          published_at: '2026-12-12T14:37:16Z',
          assets: [
            {
              name: 'Relatix.Setup.0.1.0.exe',
              size: 143_968_680,
              browser_download_url:
                'https://github.com/SuryavanshiNikhil/Relatix/releases/download/v0.1.0/Relatix.Setup.0.1.0.exe',
              digest:
                'sha256:70fadb2a17342034787708296e466396e56336ce2c6f8ddc176baf6efd464696',
            },
          ],
        }),
      }),
    )

    render(<App />)

    const download = await screen.findByRole('link', { name: /download for windows/i })
    expect(download.getAttribute('href')).toBe(
      'https://github.com/SuryavanshiNikhil/Relatix/releases/download/v0.1.0/Relatix.Setup.0.1.0.exe',
    )
    expect((await screen.findAllByText(/v0\.1\.0 is available/)).length).toBeGreaterThan(0)
    expect(screen.getByText(/137\.3 MB/)).toBeInTheDocument()
    expect(screen.getByText(/Published 12 Dec 2026/)).toBeInTheDocument()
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
