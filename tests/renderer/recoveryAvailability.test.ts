import { describe, expect, it } from 'vitest'
import type { ProjectSummary, RecoverySummary } from '../../src/preload/types'
import { annotateRecoverySummary } from '../../src/renderer/domain/recovery'

const summary: RecoverySummary = {
  journalSequence: 3,
  projectId: '123e4567-e89b-42d3-a456-426614174000',
  projectName: 'University',
  baseRevision: 2,
  schemaVersion: 1,
  layoutVersion: 1,
  savedAt: '2026-11-22T00:00:00.000Z',
  integrity: 'valid',
  checksumValid: true,
  validation: { isValid: false, errorCount: 1, warningCount: 0 },
}

const saved: ProjectSummary = {
  id: summary.projectId,
  name: 'University',
  description: '',
  revision: 2,
  createdAt: '2026-11-20T00:00:00.000Z',
  updatedAt: '2026-11-21T00:00:00.000Z',
}

describe('recovery availability', () => {
  it('only allows Continue with saved project when a saved project exists', () => {
    expect(annotateRecoverySummary(summary, undefined)).toMatchObject({
      availability: 'missing',
      canReview: false,
      canOpenSaved: false,
    })
    expect(annotateRecoverySummary(summary, saved)).toMatchObject({
      availability: 'reviewable',
      canReview: true,
      canOpenSaved: true,
    })
  })
})
