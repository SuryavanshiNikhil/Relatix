import { app } from 'electron'
import path from 'node:path'

export interface AppPaths {
  userData: string
  dbPath: string
  logPath: string
  recoveryDir: string
}

export function getAppPaths(): AppPaths {
  const userData = app.getPath('userData')
  return {
    userData,
    dbPath: path.join(userData, 'relatix.db'),
    logPath: path.join(userData, 'logs', 'backend.log'),
    recoveryDir: path.join(userData, 'recovery'),
  }
}
