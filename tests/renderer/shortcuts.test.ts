import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  dispatchShortcut,
  formatCombo,
  formatShortcut,
  hasBlockingDialog,
  isEditableTarget,
  SHORTCUTS,
  type ShortcutEventLike,
} from '../../src/renderer/app/shortcuts'

function keyEvent(overrides: Partial<ShortcutEventLike> = {}): ShortcutEventLike {
  return {
    key: '',
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    repeat: false,
    target: document.body,
    preventDefault: vi.fn(),
    ...overrides,
  }
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('central shortcut map', () => {
  it('resolves undo and redo without mixing the shifted variant', () => {
    const undo = vi.fn()
    const redo = vi.fn()

    expect(dispatchShortcut(keyEvent({ key: 'z', ctrlKey: true }), 'global', { undo, redo })).toBe(
      'undo',
    )
    expect(undo).toHaveBeenCalledTimes(1)

    expect(
      dispatchShortcut(keyEvent({ key: 'Z', ctrlKey: true, shiftKey: true }), 'global', {
        undo,
        redo,
      }),
    ).toBe('redo')
    expect(redo).toHaveBeenCalledTimes(1)
    expect(undo).toHaveBeenCalledTimes(1)

    expect(dispatchShortcut(keyEvent({ key: 'y', ctrlKey: true }), 'global', { undo, redo })).toBe(
      'redo',
    )
    expect(redo).toHaveBeenCalledTimes(2)
  })

  it('supports meta as the command modifier', () => {
    const undo = vi.fn()
    expect(dispatchShortcut(keyEvent({ key: 'z', metaKey: true }), 'global', { undo })).toBe('undo')
    expect(undo).toHaveBeenCalled()
  })

  it('keeps save available inside form fields but not diagram mutations', () => {
    const save = vi.fn()
    const undo = vi.fn()
    const input = document.createElement('input')
    document.body.append(input)

    expect(isEditableTarget(input)).toBe(true)
    expect(
      dispatchShortcut(keyEvent({ key: 's', ctrlKey: true, target: input }), 'global', { save }),
    ).toBe('save')
    expect(save).toHaveBeenCalledTimes(1)

    expect(
      dispatchShortcut(keyEvent({ key: 'z', ctrlKey: true, target: input }), 'global', { undo }),
    ).toBeNull()
    expect(undo).not.toHaveBeenCalled()
  })

  it('scopes diagram shortcuts away from the global handler', () => {
    const selectAll = vi.fn()
    const copy = vi.fn()

    expect(
      dispatchShortcut(keyEvent({ key: 'a', ctrlKey: true }), 'global', { selectAll }),
    ).toBeNull()
    expect(dispatchShortcut(keyEvent({ key: 'a', ctrlKey: true }), 'diagram', { selectAll })).toBe(
      'selectAll',
    )
    expect(selectAll).toHaveBeenCalledTimes(1)

    expect(dispatchShortcut(keyEvent({ key: 'c', ctrlKey: true }), 'diagram', { copy })).toBe(
      'copy',
    )
    expect(copy).toHaveBeenCalledTimes(1)
  })

  it('resolves zoom, pan, and fit keys in the diagram scope', () => {
    const zoomIn = vi.fn()
    const zoomOut = vi.fn()
    const resetZoom = vi.fn()
    const fitToScreen = vi.fn()
    const panLeft = vi.fn()

    expect(dispatchShortcut(keyEvent({ key: '+' }), 'diagram', { zoomIn })).toBe('zoomIn')
    expect(dispatchShortcut(keyEvent({ key: '=' }), 'diagram', { zoomIn })).toBe('zoomIn')
    expect(dispatchShortcut(keyEvent({ key: '-' }), 'diagram', { zoomOut })).toBe('zoomOut')
    expect(dispatchShortcut(keyEvent({ key: '0' }), 'diagram', { resetZoom })).toBe('resetZoom')
    expect(dispatchShortcut(keyEvent({ key: 'f' }), 'diagram', { fitToScreen })).toBe('fitToScreen')
    expect(
      dispatchShortcut(keyEvent({ key: 'ArrowLeft', ctrlKey: true }), 'diagram', { panLeft }),
    ).toBe('panLeft')
    expect(dispatchShortcut(keyEvent({ key: 'ArrowLeft' }), 'diagram', { panLeft })).toBeNull()
  })

  it('blocks shortcuts while a modal dialog is open but not over the splash', () => {
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    document.body.append(dialog)
    expect(hasBlockingDialog()).toBe(true)

    const save = vi.fn()
    expect(dispatchShortcut(keyEvent({ key: 's', ctrlKey: true }), 'global', { save })).toBeNull()
    expect(save).not.toHaveBeenCalled()

    dialog.setAttribute('data-shortcut-transparent', 'true')
    expect(hasBlockingDialog()).toBe(false)
    expect(dispatchShortcut(keyEvent({ key: 's', ctrlKey: true }), 'global', { save })).toBe('save')
  })

  it('does not repeat non-repeatable actions and leaves unhandled keys alone', () => {
    const copy = vi.fn()
    const undo = vi.fn()
    expect(
      dispatchShortcut(keyEvent({ key: 'c', ctrlKey: true, repeat: true }), 'diagram', { copy }),
    ).toBeNull()
    expect(copy).not.toHaveBeenCalled()

    expect(
      dispatchShortcut(keyEvent({ key: 'z', ctrlKey: true, repeat: true }), 'global', { undo }),
    ).toBe('undo')
    expect(undo).toHaveBeenCalled()

    const event = keyEvent({ key: 'q' })
    expect(dispatchShortcut(event, 'global', { save: vi.fn() })).toBeNull()
    expect(event.preventDefault).not.toHaveBeenCalled()
  })

  it('does not prevent default when an action reports it could not handle the key', () => {
    const event = keyEvent({ key: 'Delete' })
    expect(
      dispatchShortcut(event, 'diagram', {
        deleteSelection: () => false,
      }),
    ).toBeNull()
    expect(event.preventDefault).not.toHaveBeenCalled()
  })

  it('opens help with F1 or question mark while not typing', () => {
    const toggleShortcutHelp = vi.fn()
    expect(dispatchShortcut(keyEvent({ key: 'F1' }), 'global', { toggleShortcutHelp })).toBe(
      'toggleShortcutHelp',
    )
    expect(
      dispatchShortcut(keyEvent({ key: '?', shiftKey: true }), 'global', { toggleShortcutHelp }),
    ).toBe('toggleShortcutHelp')
    expect(toggleShortcutHelp).toHaveBeenCalledTimes(2)

    const input = document.createElement('textarea')
    document.body.append(input)
    expect(
      dispatchShortcut(keyEvent({ key: '?', shiftKey: true, target: input }), 'global', {
        toggleShortcutHelp: () => undefined,
      }),
    ).toBeNull()
  })

  it('describes every documented shortcut for help', () => {
    expect(SHORTCUTS.some((shortcut) => shortcut.id === 'save')).toBe(true)
    const undo = SHORTCUTS.find((shortcut) => shortcut.id === 'undo')
    expect(undo).toBeDefined()
    if (!undo) {
      return
    }
    expect(formatShortcut(undo)).toEqual([formatCombo({ key: 'z', ctrl: true, shift: false })])
    expect(formatCombo({ key: 'ArrowLeft', ctrl: true })).toContain('←')
  })
})
