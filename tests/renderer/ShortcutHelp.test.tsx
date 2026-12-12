import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ShortcutHelp } from '../../src/renderer/app/ShortcutHelp'

describe('ShortcutHelp', () => {
  it('lists shortcuts by category and focuses the close button', () => {
    render(<ShortcutHelp onClose={vi.fn()} />)

    expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument()
    expect(screen.getByText('Save project')).toBeInTheDocument()
    expect(screen.getByText('Undo')).toBeInTheDocument()
    expect(screen.getByText('Zoom in')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close keyboard shortcuts' })).toHaveFocus()
  })

  it('closes through the close button', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(<ShortcutHelp onClose={onClose} />)

    await user.click(screen.getByRole('button', { name: 'Close keyboard shortcuts' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes with Escape, F1, or the question mark', () => {
    const onClose = vi.fn()
    render(<ShortcutHelp onClose={onClose} />)

    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.keyDown(document, { key: 'F1' })
    fireEvent.keyDown(document, { key: '?', shiftKey: true })

    expect(onClose).toHaveBeenCalledTimes(3)
  })

  it('restores focus to the previous element on close', () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    const { unmount } = render(<ShortcutHelp onClose={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Close keyboard shortcuts' })).toHaveFocus()
    unmount()
    expect(opener).toHaveFocus()
    opener.remove()
  })
})
