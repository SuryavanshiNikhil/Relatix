import type { ExportOrientation, ExportPageSize } from '../../preload/types'
import { isPngScale, type PngScale } from '../domain/export/pngRasterizer'

export type ThemePreference = 'dark' | 'light'
export type AccentPreference = 'purple' | 'blue' | 'green' | 'cyan'

export interface PreferencesState {
  theme: ThemePreference
  accent: AccentPreference
  showGrid: boolean
  snapToGrid: boolean
  pngScale: PngScale
  pdfPageSize: ExportPageSize
  pdfOrientation: ExportOrientation
  exportIncludeAttributes: boolean
  exportIncludeCardinality: boolean
  exportIncludeDataTypes: boolean
  exportIncludeKeys: boolean
}

type PreferenceKey = keyof PreferencesState
type Listener = (state: PreferencesState) => void

const STORAGE_KEY = 'relatix.preferences.v1'

export const DEFAULT_PREFERENCES: PreferencesState = {
  theme: 'dark',
  accent: 'purple',
  showGrid: true,
  snapToGrid: false,
  pngScale: 2,
  pdfPageSize: 'A4',
  pdfOrientation: 'landscape',
  exportIncludeAttributes: true,
  exportIncludeCardinality: true,
  exportIncludeDataTypes: false,
  exportIncludeKeys: true,
}

const THEMES: ThemePreference[] = ['dark', 'light']
const ACCENTS: AccentPreference[] = ['purple', 'blue', 'green', 'cyan']
const PAGE_SIZES: ExportPageSize[] = ['A4', 'Letter']
const ORIENTATIONS: ExportOrientation[] = ['portrait', 'landscape']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readStoredPreferences(): PreferencesState {
  if (typeof localStorage === 'undefined') {
    return DEFAULT_PREFERENCES
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return DEFAULT_PREFERENCES
    }
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) {
      return DEFAULT_PREFERENCES
    }
    return {
      theme: THEMES.includes(parsed.theme as ThemePreference)
        ? (parsed.theme as ThemePreference)
        : DEFAULT_PREFERENCES.theme,
      accent: ACCENTS.includes(parsed.accent as AccentPreference)
        ? (parsed.accent as AccentPreference)
        : DEFAULT_PREFERENCES.accent,
      showGrid:
        typeof parsed.showGrid === 'boolean' ? parsed.showGrid : DEFAULT_PREFERENCES.showGrid,
      snapToGrid:
        typeof parsed.snapToGrid === 'boolean' ? parsed.snapToGrid : DEFAULT_PREFERENCES.snapToGrid,
      pngScale: isPngScale(parsed.pngScale) ? parsed.pngScale : DEFAULT_PREFERENCES.pngScale,
      pdfPageSize: PAGE_SIZES.includes(parsed.pdfPageSize as ExportPageSize)
        ? (parsed.pdfPageSize as ExportPageSize)
        : DEFAULT_PREFERENCES.pdfPageSize,
      pdfOrientation: ORIENTATIONS.includes(parsed.pdfOrientation as ExportOrientation)
        ? (parsed.pdfOrientation as ExportOrientation)
        : DEFAULT_PREFERENCES.pdfOrientation,
      exportIncludeAttributes:
        typeof parsed.exportIncludeAttributes === 'boolean'
          ? parsed.exportIncludeAttributes
          : DEFAULT_PREFERENCES.exportIncludeAttributes,
      exportIncludeCardinality:
        typeof parsed.exportIncludeCardinality === 'boolean'
          ? parsed.exportIncludeCardinality
          : DEFAULT_PREFERENCES.exportIncludeCardinality,
      exportIncludeDataTypes:
        typeof parsed.exportIncludeDataTypes === 'boolean'
          ? parsed.exportIncludeDataTypes
          : DEFAULT_PREFERENCES.exportIncludeDataTypes,
      exportIncludeKeys:
        typeof parsed.exportIncludeKeys === 'boolean'
          ? parsed.exportIncludeKeys
          : DEFAULT_PREFERENCES.exportIncludeKeys,
    }
  } catch {
    return DEFAULT_PREFERENCES
  }
}

function persist(state: PreferencesState): void {
  if (typeof localStorage === 'undefined') {
    return
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Preferences are a convenience; the app must still work in private sessions.
  }
}

function applyToDocument(state: PreferencesState): void {
  if (typeof document === 'undefined') {
    return
  }
  document.documentElement.dataset.theme = state.theme
  document.documentElement.dataset.accent = state.accent
}

class PreferencesStore {
  private state: PreferencesState = readStoredPreferences()
  private readonly listeners = new Set<Listener>()

  constructor() {
    applyToDocument(this.state)
  }

  getState = (): PreferencesState => this.state

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  set = <K extends PreferenceKey>(key: K, value: PreferencesState[K]): void => {
    if (this.state[key] === value) {
      return
    }
    this.state = { ...this.state, [key]: value }
    persist(this.state)
    applyToDocument(this.state)
    for (const listener of this.listeners) {
      listener(this.state)
    }
  }

  update = (patch: Partial<PreferencesState>): void => {
    const next: PreferencesState = { ...this.state, ...patch }
    if (
      next.theme === this.state.theme &&
      next.accent === this.state.accent &&
      next.showGrid === this.state.showGrid &&
      next.snapToGrid === this.state.snapToGrid &&
      next.pngScale === this.state.pngScale &&
      next.pdfPageSize === this.state.pdfPageSize &&
      next.pdfOrientation === this.state.pdfOrientation &&
      next.exportIncludeAttributes === this.state.exportIncludeAttributes &&
      next.exportIncludeCardinality === this.state.exportIncludeCardinality &&
      next.exportIncludeDataTypes === this.state.exportIncludeDataTypes &&
      next.exportIncludeKeys === this.state.exportIncludeKeys
    ) {
      return
    }
    this.state = next
    persist(this.state)
    applyToDocument(this.state)
    for (const listener of this.listeners) {
      listener(this.state)
    }
  }

  reset = (): void => {
    this.state = { ...DEFAULT_PREFERENCES }
    persist(this.state)
    applyToDocument(this.state)
    for (const listener of this.listeners) {
      listener(this.state)
    }
  }
}

export const preferencesStore = new PreferencesStore()
