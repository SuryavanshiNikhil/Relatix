import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Modal } from '../../src/renderer/app/components/Modal'

function Harness({ onClose = () => undefined }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false)
  const initialRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open dialog
      </button>
      <Modal
        actions={
          <>
            <button ref={initialRef} type="button">
              Confirm
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onClose()
              }}
            >
              Cancel
            </button>
          </>
        }
        description="A short explanation."
        initialFocusRef={initialRef}
        onClose={() => {
          setOpen(false)
          onClose()
        }}
        open={open}
        title="Confirm action"
      >
        <p>Extra content</p>
      </Modal>
    </>
  )
}

describe('Modal', () => {
  it('renders an accessible modal dialog with title, description, and actions', () => {
    render(
      <Modal
        actions={<button type="button">Close</button>}
        description="A short explanation."
        onClose={() => undefined}
        open
        title="Confirm action"
      >
        <p>Extra content</p>
      </Modal>,
    )

    const dialog = screen.getByRole('dialog', { name: 'Confirm action' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleDescription('A short explanation.')
    expect(screen.getByText('Extra content')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument()
  })

  it('supports an accessible name override and alertdialog role', () => {
    render(
      <Modal
        ariaLabel="Delete item"
        onClose={() => undefined}
        open
        role="alertdialog"
        title="Visible heading"
      />,
    )

    expect(screen.getByRole('alertdialog', { name: 'Delete item' })).toBeInTheDocument()
  })

  it('renders errors as an alert inside the dialog', () => {
    render(<Modal error="Deletion failed." onClose={() => undefined} open title="Delete item" />)

    expect(screen.getByRole('alert')).toHaveTextContent('Deletion failed.')
  })

  it('focuses the requested element, closes on Escape, and restores focus', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<Harness onClose={onClose} />)

    await user.click(screen.getByRole('button', { name: 'Open dialog' }))
    const confirm = screen.getByRole('button', { name: 'Confirm' })
    expect(confirm).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open dialog' })).toHaveFocus()
  })

  it('does not render when closed', () => {
    render(<Modal onClose={() => undefined} open={false} title="Hidden" />)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
