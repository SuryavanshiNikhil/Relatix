import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SplashScreen } from '../../src/renderer/features/home/SplashScreen'

const baseProps = {
  backendState: 'checking' as const,
  projectState: 'loading' as const,
  theme: 'dark' as const,
}

describe('SplashScreen', () => {
  it('uses the dark reference image and no progress bar in dark theme', () => {
    const { container } = render(<SplashScreen {...baseProps} />)

    const image = screen.getByAltText('Relatix ER Diagram Generator splash screen')
    expect(image.getAttribute('src')).toContain('relatix-splash-dark')
    expect(container.querySelector('.splash__progress')).toBeNull()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Starting Relatix' })).toHaveAttribute(
      'data-theme',
      'dark',
    )
  })

  it('uses the light reference image in light theme', () => {
    render(<SplashScreen {...baseProps} theme="light" />)

    const image = screen.getByAltText('Relatix ER Diagram Generator splash screen')
    expect(image.getAttribute('src')).toContain('relatix-splash-light')
    expect(screen.getByRole('dialog', { name: 'Starting Relatix' })).toHaveAttribute(
      'data-theme',
      'light',
    )
  })

  it('reflects live backend and project state in the status list', () => {
    render(<SplashScreen {...baseProps} backendState="error" projectState="ready" theme="dark" />)

    expect(screen.getByText('Backend unavailable')).toBeInTheDocument()
    expect(screen.getByText('Loading project library')).toBeInTheDocument()
    expect(screen.getByText('Preparing workspace')).toBeInTheDocument()
  })

  it('does not render a manual skip action', () => {
    render(<SplashScreen {...baseProps} />)

    expect(screen.queryByRole('button', { name: 'Skip intro' })).not.toBeInTheDocument()
  })
})
