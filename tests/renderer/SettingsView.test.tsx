import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { SettingsView } from '../../src/renderer/features/settings/SettingsView'
import { preferencesStore } from '../../src/renderer/store/preferencesStore'

describe('SettingsView', () => {
  beforeEach(() => {
    preferencesStore.reset()
  })

  it('changes the persisted theme and accent', async () => {
    const user = userEvent.setup()
    render(<SettingsView />)

    await user.click(screen.getByRole('button', { name: 'Light theme' }))
    await user.click(screen.getByRole('button', { name: 'Blue accent' }))

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.dataset.accent).toBe('blue')
    expect(screen.getByRole('button', { name: 'Light theme' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(preferencesStore.getState()).toMatchObject({ theme: 'light', accent: 'blue' })
  })

  it('updates diagram and export preferences with real controls', async () => {
    const user = userEvent.setup()
    render(<SettingsView />)

    await user.click(screen.getByRole('button', { name: 'Show grid' }))
    await user.click(screen.getByRole('button', { name: 'Snap to grid' }))
    await user.click(screen.getByRole('button', { name: 'Include attributes' }))
    await user.click(screen.getByRole('button', { name: 'Include data types' }))
    await user.selectOptions(screen.getByLabelText('PNG scale'), '3')
    await user.selectOptions(screen.getByLabelText('PDF page size'), 'Letter')
    await user.selectOptions(screen.getByLabelText('PDF orientation'), 'portrait')

    expect(preferencesStore.getState()).toMatchObject({
      showGrid: false,
      snapToGrid: true,
      pngScale: 3,
      pdfPageSize: 'Letter',
      pdfOrientation: 'portrait',
      exportIncludeAttributes: false,
      exportIncludeDataTypes: true,
    })
  })

  it('restores all preferences to their defaults', async () => {
    const user = userEvent.setup()
    render(<SettingsView />)

    await user.click(screen.getByRole('button', { name: 'Light theme' }))
    await user.click(screen.getByRole('button', { name: 'Restore defaults' }))

    expect(preferencesStore.getState()).toMatchObject({ theme: 'dark', accent: 'purple' })
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
