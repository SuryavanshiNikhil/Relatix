import { contextBridge, ipcRenderer } from 'electron'
import type { ApiRequest, RelatixApi } from './types'

const relatixApi: RelatixApi = {
  api: {
    request: (request: ApiRequest) => ipcRenderer.invoke('api:request', request),
  },
}

contextBridge.exposeInMainWorld('relatix', relatixApi)
