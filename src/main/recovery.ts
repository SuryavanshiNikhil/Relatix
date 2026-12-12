import { ipcMain } from 'electron'
import type { RecoveryWriteInput } from '../preload/types'
import { getAppPaths } from './paths'
import { RecoveryJournal } from './recoveryJournal'

export function registerRecoveryIpc(): void {
  const journal = new RecoveryJournal(getAppPaths().recoveryDir)

  ipcMain.handle('recovery:write', async (_event, input: RecoveryWriteInput) =>
    journal.write(input),
  )
  ipcMain.handle('recovery:list', async () => journal.list())
  ipcMain.handle('recovery:read', async (_event, projectId: string) => journal.read(projectId))
  ipcMain.handle('recovery:inspect', async (_event, projectId: string) =>
    journal.inspect(projectId),
  )
  ipcMain.handle('recovery:discard', async (_event, projectId: string) =>
    journal.discard(projectId),
  )
}
