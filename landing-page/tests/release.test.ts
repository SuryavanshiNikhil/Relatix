import { describe, expect, it } from 'vitest'
import {
  formatFileSize,
  formatReleaseDate,
  parseLatestRelease,
  releaseConfig,
} from '../src/config/release'

const SHA256 = 'a'.repeat(64)

function releasePayload(overrides: Record<string, unknown> = {}) {
  return {
    tag_name: 'v0.1.0',
    html_url: 'https://github.com/example/relatix/releases/tag/v0.1.0',
    published_at: '2026-12-12T10:00:00Z',
    assets: [
      {
        name: 'Relatix Setup 0.1.0.exe',
        size: 143_968_680,
        browser_download_url:
          'https://github.com/example/relatix/releases/download/v0.1.0/Relatix%20Setup%200.1.0.exe',
        digest: `sha256:${SHA256.toUpperCase()}`,
      },
    ],
    ...overrides,
  }
}

describe('releaseConfig', () => {
  it('defaults to the public Relatix repository coordinates', () => {
    expect(releaseConfig.configured).toBe(true)
    expect(releaseConfig.latestReleaseApiUrl).toBe(
      'https://api.github.com/repos/SuryavanshiNikhil/Relatix/releases/latest',
    )
    expect(releaseConfig.releasesUrl).toBe(
      'https://github.com/SuryavanshiNikhil/Relatix/releases',
    )
  })
})

describe('parseLatestRelease', () => {
  it('extracts version, date, size, download URL, and SHA-256 digest', () => {
    const release = parseLatestRelease(releasePayload())

    expect(release).toEqual({
      version: 'v0.1.0',
      publishedAt: '2026-12-12T10:00:00Z',
      notesUrl: 'https://github.com/example/relatix/releases/tag/v0.1.0',
      fileName: 'Relatix Setup 0.1.0.exe',
      sizeBytes: 143_968_680,
      downloadUrl:
        'https://github.com/example/relatix/releases/download/v0.1.0/Relatix%20Setup%200.1.0.exe',
      sha256: SHA256,
    })
  })

  it('prefers the Setup installer when several .exe assets exist', () => {
    const release = parseLatestRelease(
      releasePayload({
        assets: [
          {
            name: 'portable.exe',
            size: 100,
            browser_download_url: 'https://example.com/portable.exe',
          },
          {
            name: 'Relatix Setup 0.1.0.exe',
            size: 200,
            browser_download_url: 'https://example.com/setup.exe',
          },
        ],
      }),
    )

    expect(release?.fileName).toBe('Relatix Setup 0.1.0.exe')
    expect(release?.sha256).toBeNull()
  })

  it('returns null when the release has no Windows installer asset', () => {
    expect(parseLatestRelease(releasePayload({ assets: [] }))).toBeNull()
    expect(
      parseLatestRelease(
        releasePayload({
          assets: [
            {
              name: 'source.zip',
              size: 10,
              browser_download_url: 'https://example.com/source.zip',
            },
          ],
        }),
      ),
    ).toBeNull()
  })

  it('returns null for malformed payloads', () => {
    expect(parseLatestRelease(null)).toBeNull()
    expect(parseLatestRelease('nope')).toBeNull()
    expect(parseLatestRelease({ tag_name: 'v1' })).toBeNull()
    expect(
      parseLatestRelease(releasePayload({ published_at: 'not-a-date' })),
    ).toBeNull()
  })

  it('omits the checksum when the asset digest is not a SHA-256', () => {
    const release = parseLatestRelease(
      releasePayload({
        assets: [
          {
            name: 'Relatix Setup 0.1.0.exe',
            size: 10,
            browser_download_url: 'https://example.com/setup.exe',
            digest: 'md5:abc',
          },
        ],
      }),
    )

    expect(release?.sha256).toBeNull()
  })
})

describe('formatting helpers', () => {
  it('formats file sizes', () => {
    expect(formatFileSize(512)).toBe('512 B')
    expect(formatFileSize(1024)).toBe('1.0 KB')
    expect(formatFileSize(143_968_680)).toBe('137.3 MB')
  })

  it('formats release dates in UTC', () => {
    expect(formatReleaseDate('2026-12-12T10:00:00Z')).toBe('12 Dec 2026')
    expect(formatReleaseDate('2026-01-03T23:30:00Z')).toBe('3 Jan 2026')
  })
})
