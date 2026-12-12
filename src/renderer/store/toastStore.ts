export type ToastTone = 'success' | 'error' | 'warning' | 'info'

export interface Toast {
  id: number
  tone: ToastTone
  title: string
  message?: string
}

type Listener = () => void

const AUTO_DISMISS_MS: Record<ToastTone, number> = {
  success: 4000,
  info: 4000,
  warning: 6000,
  error: 6000,
}

export const MAX_TOASTS = 4

class ToastStore {
  private state: Toast[] = []
  private nextId = 1
  private readonly listeners = new Set<Listener>()

  getState = (): Toast[] => this.state

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  push = (tone: ToastTone, title: string, message?: string): number => {
    const toast: Toast = {
      id: this.nextId,
      tone,
      title,
      ...(message ? { message } : {}),
    }
    this.nextId += 1
    this.state = [...this.state, toast].slice(-MAX_TOASTS)
    this.emit()
    setTimeout(() => {
      this.dismiss(toast.id)
    }, AUTO_DISMISS_MS[tone])
    return toast.id
  }

  dismiss = (id: number): void => {
    const next = this.state.filter((toast) => toast.id !== id)
    if (next.length === this.state.length) {
      return
    }
    this.state = next
    this.emit()
  }

  clear = (): void => {
    if (this.state.length === 0) {
      return
    }
    this.state = []
    this.emit()
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener()
    }
  }
}

export const toastStore = new ToastStore()
