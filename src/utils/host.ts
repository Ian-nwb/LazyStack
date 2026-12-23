import type { ProjectActionRequest, ProjectActionResult } from '../../electron/project/actions'
import type { ScaffoldOptions, ScaffoldResult } from '../../electron/scaffolding/generator'
import type { ImportResult } from '../../electron/project/importer'
import type { ProjectSettings } from '../types'

/** Calls to the computer LazyStack runs on: Electron IPC in the app, the Vite dev server in a browser. */
async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  return response.json()
}

export async function projectAction(request: ProjectActionRequest): Promise<ProjectActionResult> {
  try {
    if (window.electronAPI) return await window.electronAPI.projectAction(request)
    if (request.action === 'open-url') { window.open(request.url, '_blank', 'noopener'); return { success: true } }
    return await post('/api/project', request)
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export const scaffold = (settings: ProjectSettings, options?: ScaffoldOptions): Promise<ScaffoldResult> =>
  window.electronAPI ? window.electronAPI.scaffoldProject(settings, options) : post('/api/scaffold', options ? { settings, options } : settings)

export const importProject = (dir: string): Promise<ImportResult> =>
  window.electronAPI ? window.electronAPI.importProject(dir) : post('/api/import', { projectDir: dir })

export async function pickFolder(startAt?: string): Promise<string | null> {
  if (window.electronAPI) return window.electronAPI.selectDirectory(startAt)
  return (await post<{ selected: string | null }>('/api/select-directory', { defaultPath: startAt || '' })).selected
}

export async function openFolder(dir: string): Promise<void> {
  if (window.electronAPI) await window.electronAPI.openFolder(dir)
  else await post('/api/open-folder', { targetPath: dir })
}

export interface ToolAudit { id: string; binary: string; name?: string; installed: boolean; version?: string }
let audit: Promise<ToolAudit[]> | undefined
/** Host tools take seconds to probe, so pages share one result until something is installed. */
export function auditTools(refresh = false): Promise<ToolAudit[]> {
  if (!audit || refresh) {
    audit = window.electronAPI ? window.electronAPI.auditEnvironment() as Promise<any> : fetch('/api/audit').then(response => response.json())
    audit.catch(() => { audit = undefined })
  }
  return audit
}

export const checkPorts = (ports: number[]): Promise<Array<{ port: number; inUse: boolean; process?: string }>> =>
  window.electronAPI ? window.electronAPI.checkPorts(ports) : post('/api/ports', ports)
