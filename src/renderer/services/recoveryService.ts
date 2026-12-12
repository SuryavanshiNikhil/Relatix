import type {
  ApiResponse,
  RecoveryInspection,
  RecoverySummary,
  RecoverySnapshot,
  RecoveryWriteInput,
} from '../../preload/types'

function unavailable<T>(code: string, message: string): ApiResponse<T> {
  return { ok: false, status: 501, error: { code, message } }
}

export class RecoveryService {
  write(input: RecoveryWriteInput): Promise<ApiResponse<RecoverySnapshot>> {
    return (
      this.bridge()?.write(input) ??
      Promise.resolve(
        unavailable('RECOVERY_UNAVAILABLE', 'Recovery is unavailable in this session.'),
      )
    )
  }

  list(): Promise<ApiResponse<RecoverySummary[]>> {
    return (
      this.bridge()?.list() ??
      Promise.resolve(
        unavailable('RECOVERY_UNAVAILABLE', 'Recovery is unavailable in this session.'),
      )
    )
  }

  read(projectId: string): Promise<ApiResponse<RecoverySnapshot>> {
    return (
      this.bridge()?.read(projectId) ??
      Promise.resolve(
        unavailable('RECOVERY_UNAVAILABLE', 'Recovery is unavailable in this session.'),
      )
    )
  }

  inspect(projectId: string): Promise<ApiResponse<RecoveryInspection>> {
    return (
      this.bridge()?.inspect(projectId) ??
      Promise.resolve(
        unavailable('RECOVERY_UNAVAILABLE', 'Recovery is unavailable in this session.'),
      )
    )
  }

  discard(projectId: string): Promise<ApiResponse<{ discarded: boolean }>> {
    return (
      this.bridge()?.discard(projectId) ??
      Promise.resolve(
        unavailable('RECOVERY_UNAVAILABLE', 'Recovery is unavailable in this session.'),
      )
    )
  }

  private bridge() {
    return window.relatix?.recovery
  }
}
