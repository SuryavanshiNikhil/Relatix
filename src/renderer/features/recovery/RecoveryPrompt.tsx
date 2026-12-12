import { useRef, type JSX } from 'react'
import { Modal } from '../../app/components/Modal'
import { recoveryAvailabilityMessage } from '../../domain/recovery'
import { recoveryStore } from '../../store/recoveryStore'
import { useRecoveryState } from '../../store/useRecovery'

export function RecoveryPrompt(): JSX.Element | null {
  const recovery = useRecoveryState()
  const closeRef = useRef<HTMLButtonElement>(null)
  const laterRef = useRef<HTMLButtonElement>(null)

  if (recovery.active) {
    return (
      <Modal
        actions={
          <button ref={closeRef} type="button" onClick={() => recoveryStore.later()}>
            Close
          </button>
        }
        ariaLabel="Recovery review"
        description={
          recovery.readOnly
            ? recoveryAvailabilityMessage(recovery.active)
            : `Recovered edits for ${recovery.active.projectName} are open as unsaved changes. Save them explicitly to keep them.`
        }
        initialFocusRef={closeRef}
        onClose={() => recoveryStore.later()}
        open
        title={recovery.readOnly ? 'Recovery data (read-only)' : 'Recovery restored'}
      >
        {recovery.readOnly && recovery.snapshot ? (
          <details>
            <summary>View recovery data</summary>
            <pre className="recovery-data">{JSON.stringify(recovery.snapshot, null, 2)}</pre>
          </details>
        ) : null}
      </Modal>
    )
  }

  if (!recovery.promptVisible) {
    return null
  }

  return (
    <Modal
      actions={
        <button ref={laterRef} type="button" onClick={() => recoveryStore.later()}>
          Later
        </button>
      }
      ariaLabel="Crash recovery"
      description="Choose what to do with the recovery entries found on this device."
      error={recovery.error?.message}
      initialFocusRef={laterRef}
      onClose={() => recoveryStore.later()}
      open
      title="Unsaved work was recovered"
    >
      <ul className="recovery-list">
        {recovery.entries.map((entry) => (
          <li key={entry.projectId}>
            <strong>{entry.projectName}</strong>
            <span>{recoveryAvailabilityMessage(entry)}</span>
            <div className="recovery-actions">
              <button
                type="button"
                disabled={!entry.canReview || recovery.status === 'reviewing'}
                onClick={() => void recoveryStore.review(entry.projectId)}
              >
                Review recovered edits
              </button>
              <button type="button" onClick={() => void recoveryStore.inspect(entry.projectId)}>
                View recovery data
              </button>
              <button
                type="button"
                disabled={!entry.canOpenSaved || recovery.status === 'reviewing'}
                onClick={() => void recoveryStore.openSaved(entry.projectId)}
              >
                Continue with saved project
              </button>
              <button type="button" onClick={() => void recoveryStore.discard(entry.projectId)}>
                Discard recovery data
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
