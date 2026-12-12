import type { ProjectSummary, RecoverySummary } from '../../preload/types'

export type RecoveryAvailability = 'reviewable' | 'stale' | 'missing' | 'corrupt'

export interface AnnotatedRecoverySummary extends RecoverySummary {
  availability: RecoveryAvailability
  canReview: boolean
  canOpenSaved: boolean
  savedProjectName: string | null
}

export function annotateRecoverySummary(
  summary: RecoverySummary,
  saved: ProjectSummary | undefined,
): AnnotatedRecoverySummary {
  const availability: RecoveryAvailability =
    summary.integrity === 'corrupt'
      ? 'corrupt'
      : !saved
        ? summary.baseRevision === 0
          ? 'reviewable'
          : 'missing'
        : saved.revision !== summary.baseRevision
          ? 'stale'
          : 'reviewable'
  return {
    ...summary,
    availability,
    canReview: availability === 'reviewable',
    canOpenSaved: saved !== undefined,
    savedProjectName: saved?.name ?? null,
  }
}

export function recoveryAvailabilityMessage(entry: AnnotatedRecoverySummary): string {
  switch (entry.availability) {
    case 'corrupt':
      return 'Recovery data failed integrity verification and can only be viewed read-only.'
    case 'missing':
      return 'The saved project for this recovery entry no longer exists.'
    case 'stale':
      return `The saved project has advanced beyond recovery base revision ${entry.baseRevision}; automatic review is disabled.`
    case 'reviewable':
      return entry.baseRevision === 0 && !entry.savedProjectName
        ? 'Recovery data is intact for an unsaved draft and can be reviewed without changing a saved project.'
        : 'Recovery data is intact and matches the saved project revision.'
  }
}
