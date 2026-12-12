export type ShortcutScope = 'global' | 'diagram'

export type ShortcutCategory = 'Project' | 'Editing' | 'Selection' | 'View' | 'Help'

export type ShortcutId =
  | 'save'
  | 'undo'
  | 'redo'
  | 'toggleShortcutHelp'
  | 'selectAll'
  | 'clearSelection'
  | 'deleteSelection'
  | 'copy'
  | 'cut'
  | 'paste'
  | 'duplicate'
  | 'group'
  | 'ungroup'
  | 'zoomIn'
  | 'zoomOut'
  | 'resetZoom'
  | 'fitToScreen'
  | 'panLeft'
  | 'panRight'
  | 'panUp'
  | 'panDown'
  | 'nudge'

export interface ShortcutCombo {
  key: string
  ctrl?: boolean
  shift?: boolean
  alt?: boolean
}

export interface ShortcutDefinition {
  id: ShortcutId
  label: string
  description: string
  category: ShortcutCategory
  scope: ShortcutScope
  combos: ShortcutCombo[]
  /** Save must keep working while a form field has focus. */
  allowWhileEditing?: boolean
  /** The dispatcher only consumes resolvable combos; reference-only rows stay in help. */
  resolvable?: boolean
}

/**
 * Single authoritative shortcut map. Both the application-level handler and the
 * diagram handler resolve keys through this list, so UI help and behavior cannot
 * drift apart.
 */
export const SHORTCUTS: ShortcutDefinition[] = [
  {
    id: 'save',
    label: 'Save project',
    description: 'Validate and save the current project, or create it if it is new.',
    category: 'Project',
    scope: 'global',
    combos: [{ key: 's', ctrl: true, shift: false }],
    allowWhileEditing: true,
  },
  {
    id: 'undo',
    label: 'Undo',
    description: 'Restore the previous schema and layout state.',
    category: 'Editing',
    scope: 'global',
    combos: [{ key: 'z', ctrl: true, shift: false }],
  },
  {
    id: 'redo',
    label: 'Redo',
    description: 'Reapply the next schema and layout state.',
    category: 'Editing',
    scope: 'global',
    combos: [
      { key: 'y', ctrl: true, shift: false },
      { key: 'z', ctrl: true, shift: true },
    ],
  },
  {
    id: 'selectAll',
    label: 'Select all',
    description: 'Select every element on the diagram canvas.',
    category: 'Selection',
    scope: 'diagram',
    combos: [{ key: 'a', ctrl: true, shift: false }],
  },
  {
    id: 'clearSelection',
    label: 'Clear selection',
    description: 'Cancel the active gesture or clear the current selection.',
    category: 'Selection',
    scope: 'diagram',
    combos: [{ key: 'Escape' }],
  },
  {
    id: 'deleteSelection',
    label: 'Delete selection',
    description: 'Delete the selected group after confirmation.',
    category: 'Editing',
    scope: 'diagram',
    combos: [{ key: 'Delete' }, { key: 'Backspace' }],
  },
  {
    id: 'copy',
    label: 'Copy',
    description: 'Copy the selected elements and their attributes.',
    category: 'Editing',
    scope: 'diagram',
    combos: [{ key: 'c', ctrl: true, shift: false }],
  },
  {
    id: 'cut',
    label: 'Cut',
    description: 'Copy the selection and remove it from the diagram.',
    category: 'Editing',
    scope: 'diagram',
    combos: [{ key: 'x', ctrl: true, shift: false }],
  },
  {
    id: 'paste',
    label: 'Paste',
    description: 'Paste copied elements with fresh identifiers.',
    category: 'Editing',
    scope: 'diagram',
    combos: [{ key: 'v', ctrl: true, shift: false }],
  },
  {
    id: 'duplicate',
    label: 'Duplicate',
    description: 'Duplicate the selected elements in place.',
    category: 'Editing',
    scope: 'diagram',
    combos: [{ key: 'd', ctrl: true, shift: false }],
  },
  {
    id: 'group',
    label: 'Group selection',
    description: 'Group the selected elements so they move together.',
    category: 'Editing',
    scope: 'diagram',
    combos: [{ key: 'g', ctrl: true, shift: false }],
  },
  {
    id: 'ungroup',
    label: 'Ungroup selection',
    description: 'Remove the selected elements from their groups.',
    category: 'Editing',
    scope: 'diagram',
    combos: [{ key: 'g', ctrl: true, shift: true }],
  },
  {
    id: 'zoomIn',
    label: 'Zoom in',
    description: 'Increase the diagram zoom around the canvas center.',
    category: 'View',
    scope: 'diagram',
    combos: [{ key: '+' }, { key: '=' }],
  },
  {
    id: 'zoomOut',
    label: 'Zoom out',
    description: 'Decrease the diagram zoom around the canvas center.',
    category: 'View',
    scope: 'diagram',
    combos: [{ key: '-' }],
  },
  {
    id: 'resetZoom',
    label: 'Reset zoom',
    description: 'Return the diagram zoom to 100%.',
    category: 'View',
    scope: 'diagram',
    combos: [{ key: '0' }],
  },
  {
    id: 'fitToScreen',
    label: 'Fit to screen',
    description: 'Fit the whole diagram inside the canvas.',
    category: 'View',
    scope: 'diagram',
    combos: [{ key: 'f' }],
  },
  {
    id: 'panLeft',
    label: 'Pan left',
    description: 'Move the viewport left by one step.',
    category: 'View',
    scope: 'diagram',
    combos: [{ key: 'ArrowLeft', ctrl: true }],
  },
  {
    id: 'panRight',
    label: 'Pan right',
    description: 'Move the viewport right by one step.',
    category: 'View',
    scope: 'diagram',
    combos: [{ key: 'ArrowRight', ctrl: true }],
  },
  {
    id: 'panUp',
    label: 'Pan up',
    description: 'Move the viewport up by one step.',
    category: 'View',
    scope: 'diagram',
    combos: [{ key: 'ArrowUp', ctrl: true }],
  },
  {
    id: 'panDown',
    label: 'Pan down',
    description: 'Move the viewport down by one step.',
    category: 'View',
    scope: 'diagram',
    combos: [{ key: 'ArrowDown', ctrl: true }],
  },
  {
    id: 'nudge',
    label: 'Nudge selection',
    description: 'Move the focused element by one grid step when it has focus.',
    category: 'Editing',
    scope: 'diagram',
    combos: [{ key: 'ArrowUp' }, { key: 'ArrowDown' }, { key: 'ArrowLeft' }, { key: 'ArrowRight' }],
    resolvable: false,
  },
  {
    id: 'toggleShortcutHelp',
    label: 'Keyboard shortcuts',
    description: 'Open or close this shortcut reference.',
    category: 'Help',
    scope: 'global',
    combos: [{ key: 'F1' }, { key: '?' }],
  },
]

const REPEATABLE = new Set<ShortcutId>([
  'undo',
  'redo',
  'zoomIn',
  'zoomOut',
  'panLeft',
  'panRight',
  'panUp',
  'panDown',
])

const EDITABLE_ALLOWED = new Set<ShortcutId>(['save'])

export const SHORTCUT_CATEGORY_ORDER: ShortcutCategory[] = [
  'Project',
  'Editing',
  'Selection',
  'View',
  'Help',
]

export interface ShortcutEventLike {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
  repeat: boolean
  target: EventTarget | null
  preventDefault(): void
}

export type ShortcutActions = Partial<Record<ShortcutId, () => boolean | void>>

function normalizeKey(key: string): string {
  return key.length === 1 ? key.toLowerCase() : key
}

function comboMatches(event: ShortcutEventLike, combo: ShortcutCombo): boolean {
  const ctrl = event.ctrlKey || event.metaKey
  if (Boolean(combo.ctrl) !== ctrl) {
    return false
  }
  if (combo.alt !== undefined && Boolean(combo.alt) !== event.altKey) {
    return false
  }
  if (combo.alt === undefined && event.altKey) {
    return false
  }
  if (combo.shift !== undefined && combo.shift !== event.shiftKey) {
    return false
  }
  const expected = normalizeKey(combo.key)
  const actual = normalizeKey(event.key)
  if (expected === '=') {
    // Shifted and unshifted plus reach the browser as different key values.
    return actual === '=' || actual === '+'
  }
  return expected === actual
}

function resolveDefinition(
  event: ShortcutEventLike,
  scope: ShortcutScope,
  editing: boolean,
): ShortcutDefinition | null {
  for (const definition of SHORTCUTS) {
    if (definition.scope !== scope || definition.resolvable === false) {
      continue
    }
    if (editing && !EDITABLE_ALLOWED.has(definition.id)) {
      continue
    }
    if (event.repeat && !REPEATABLE.has(definition.id)) {
      continue
    }
    if (definition.combos.some((combo) => comboMatches(event, combo))) {
      return definition
    }
  }
  return null
}

export function isEditableTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  if (!element) {
    return false
  }
  if (element.isContentEditable) {
    return true
  }
  const tag = element.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

export function hasBlockingDialog(): boolean {
  if (typeof document === 'undefined') {
    return false
  }
  const dialogs = document.querySelectorAll(
    '[role="dialog"], [role="alertdialog"], [aria-modal="true"]',
  )
  for (const dialog of dialogs) {
    if (dialog.getAttribute('data-shortcut-transparent') !== 'true') {
      return true
    }
  }
  return false
}

/**
 * Resolve and run a shortcut from the central map. Returns the shortcut id when
 * the action handled the key, or null when the event should continue to the
 * browser (for example native undo inside a text field).
 */
export function dispatchShortcut(
  event: ShortcutEventLike,
  scope: ShortcutScope,
  actions: ShortcutActions,
): ShortcutId | null {
  if (hasBlockingDialog()) {
    return null
  }
  const editing = isEditableTarget(event.target)
  const definition = resolveDefinition(event, scope, editing)
  if (!definition) {
    return null
  }
  const action = actions[definition.id]
  if (!action) {
    return null
  }
  const handled = action()
  if (handled === false) {
    return null
  }
  event.preventDefault()
  return definition.id
}

function macPlatform(): boolean {
  if (typeof navigator === 'undefined') {
    return false
  }
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)
}

const KEY_LABELS: Record<string, string> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Escape: 'Esc',
  Delete: 'Del',
}

export function formatCombo(combo: ShortcutCombo): string {
  const mac = macPlatform()
  const parts: string[] = []
  if (combo.ctrl) {
    parts.push(mac ? '⌘' : 'Ctrl')
  }
  if (combo.shift) {
    parts.push(mac ? '⇧' : 'Shift')
  }
  if (combo.alt) {
    parts.push(mac ? '⌥' : 'Alt')
  }
  const key =
    KEY_LABELS[combo.key] ?? (combo.key.length === 1 ? combo.key.toUpperCase() : combo.key)
  parts.push(key)
  return parts.join(mac ? '' : '+')
}

export function formatShortcut(definition: ShortcutDefinition): string[] {
  return definition.combos.map(formatCombo)
}
