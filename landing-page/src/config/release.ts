// Public GitHub coordinates of this repository (not secrets). Build-time
// VITE_GITHUB_* variables override these defaults when present; the defaults
// keep release resolution working even when a deployment pipeline does not
// inject the variables (the previous production failure mode).
const DEFAULT_OWNER = 'SuryavanshiNikhil'
const DEFAULT_REPO = 'Relatix'

const owner = (import.meta.env.VITE_GITHUB_OWNER ?? '').trim() || DEFAULT_OWNER
const repo = (import.meta.env.VITE_GITHUB_REPO ?? '').trim() || DEFAULT_REPO

const configured = owner.length > 0 && repo.length > 0

export const releaseConfig = {
  configured,
  releasesUrl: configured ? `https://github.com/${owner}/${repo}/releases` : null,
  latestReleaseApiUrl: configured
    ? `https://api.github.com/repos/${owner}/${repo}/releases/latest`
    : null,
} as const

export interface ReleaseInfo {
  version: string
  publishedAt: string
  notesUrl: string
  fileName: string
  sizeBytes: number
  downloadUrl: string
  sha256: string | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isHttpsUrl(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('https://')
}

/**
 * Extracts the downloadable Windows installer from a GitHub "latest release"
 * API payload. Returns null when the payload has no usable .exe asset, so
 * callers can show the unavailable state instead of fabricating a link.
 */
export function parseLatestRelease(payload: unknown): ReleaseInfo | null {
  if (!isRecord(payload)) {
    return null
  }

  const version = payload['tag_name']
  const notesUrl = payload['html_url']
  const publishedAt = payload['published_at'] ?? payload['created_at']
  const assets = payload['assets']

  if (typeof version !== 'string' || version.length === 0 || !isHttpsUrl(notesUrl)) {
    return null
  }
  if (typeof publishedAt !== 'string' || Number.isNaN(Date.parse(publishedAt))) {
    return null
  }
  if (!Array.isArray(assets)) {
    return null
  }

  const installers = assets.filter(
    (asset): asset is Record<string, unknown> =>
      isRecord(asset) &&
      typeof asset['name'] === 'string' &&
      asset['name'].toLowerCase().endsWith('.exe') &&
      isHttpsUrl(asset['browser_download_url']) &&
      typeof asset['size'] === 'number' &&
      asset['size'] >= 0,
  )

  if (installers.length === 0) {
    return null
  }

  installers.sort((a, b) => {
    const aName = String(a['name']).toLowerCase()
    const bName = String(b['name']).toLowerCase()
    const aRank = aName.includes('setup') ? 0 : 1
    const bRank = bName.includes('setup') ? 0 : 1
    if (aRank !== bRank) {
      return aRank - bRank
    }
    return aName.localeCompare(bName)
  })

  const installer = installers[0]
  if (!installer) {
    return null
  }
  const digest = installer['digest']
  const sha256 =
    typeof digest === 'string' && /^sha256:([a-f0-9]{64})$/i.test(digest)
      ? digest.slice('sha256:'.length).toLowerCase()
      : null

  return {
    version,
    publishedAt,
    notesUrl,
    fileName: String(installer['name']),
    sizeBytes: Number(installer['size']),
    downloadUrl: String(installer['browser_download_url']),
    sha256,
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let unitIndex = 0
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024
    unitIndex += 1
  }
  return `${value.toFixed(1)} ${units[unitIndex]}`
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

export function formatReleaseDate(isoDate: string): string {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) {
    return isoDate
  }
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`
}
