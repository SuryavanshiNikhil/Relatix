import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Toasts } from '../../src/renderer/app/components/Toasts'
import { MAX_TOASTS, toastStore } from '../../src/renderer/store/toastStore'

afterEach(() => {
  toastStore.clear()
  vi.useRealTimers()
})

describe('toastStore', () => {
  it('keeps only the newest toasts', () => {
    for (let index = 0; index < MAX_TOASTS + 2; index += 1) {
      toastStore.push('info', `Toast ${index}`)
    }

    const titles = toastStore.getState().map((toast) => toast.title)
    expect(titles).toHaveLength(MAX_TOASTS)
    expect(titles[0]).toBe('Toast 2')
  })

  it('dismisses a toast by id', () => {
    const id = toastStore.push('success', 'Saved')
    toastStore.dismiss(id)

    expect(toastStore.getState()).toHaveLength(0)
  })

  it('auto-dismisses success toasts after four seconds', () => {
    vi.useFakeTimers()
    toastStore.push('success', 'Saved')

    act(() => {
      vi.advanceTimersByTime(3999)
    })
    expect(toastStore.getState()).toHaveLength(1)

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(toastStore.getState()).toHaveLength(0)
  })
})

describe('Toasts', () => {
  it('renders status toasts and error alerts with a dismiss control', async () => {
    const user = userEvent.setup()
    render(<Toasts />)

    act(() => {
      toastStore.push('success', 'Project saved', 'Accounts')
      toastStore.push('error', 'Export failed', 'EXPORT_FAILED')
    })

    expect(screen.getByRole('status')).toHaveTextContent('Project saved')
    expect(screen.getByRole('alert')).toHaveTextContent('Export failed')

    await user.click(screen.getAllByRole('button', { name: 'Dismiss notification' })[0]!)
    expect(screen.queryByText('Project saved')).not.toBeInTheDocument()
  })
})
