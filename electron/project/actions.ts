import path from 'path'
import fs from 'fs-extra'
import { spawn, spawnSync, ChildProcess } from 'child_process'
import { ensureUserPathsInEnv } from '../environment/auditor'
import { findComposeFile, runStack } from '../environment/stack'
import { upgradeProject, UpgradeResult } from './upgrade'

/**
 * What the Run screen can do with a project folder. Electron (`project-action`) and the Vite dev
 * server (`/api/project`) both call `runProjectAction`, so the two cannot drift apart.
 */
export type ProjectActionRequest =
  | { action: 'status' | 'start' | 'stop' | 'dev-start' | 'dev-stop' | 'git-init' | 'open-terminal'; dir: string }
  | { action: 'logs'; dir: string; service?: string }
  | { action: 'upgrade'; dir: string; dryRun: boolean }
  | { action: 'editors' }
  | { action: 'open-editor'; dir: string; editor: string }
  | { action: 'open-url'; url: string }

export interface ServiceStatus {
  service: string
  /** Docker's own word: running, exited, restarting, created… */
  state: string
  health?: string
  exitCode?: number
  ports: number[]
}

export interface ProjectStatus {
  hasCompose: boolean
  composeFile?: string
  services: ServiceStatus[]
  hasDevScript: boolean
  devRunning: boolean
  isGitRepo: boolean
  /** LazyStack version recorded in lazystack.json. */
  generator?: string
  /** Why `docker compose ps` could not answer. */
  dockerError?: string
}

export interface EditorChoice { id: string; name: string }

export interface ProjectActionResult {
  success: boolean
  error?: string
  output?: string
  status?: ProjectStatus
  editors?: EditorChoice[]
  upgrade?: UpgradeResult
}

const EDITORS: Array<EditorChoice & { command: string }> = [
  { id: 'vscode', name: 'VS Code', command: 'code' },
  { id: 'cursor', name: 'Cursor', command: 'cursor' },
  { id: 'windsurf', name: 'Windsurf', command: 'windsurf' },
  { id: 'vscodium', name: 'VSCodium', command: 'codium' },
  { id: 'zed', name: 'Zed', command: 'zed' },
  { id: 'zeditor', name: 'Zed', command: 'zeditor' },
  { id: 'sublime', name: 'Sublime Text', command: 'subl' },
  { id: 'idea', name: 'IntelliJ IDEA', command: 'idea' },
  { id: 'webstorm', name: 'WebStorm', command: 'webstorm' }
]

const windows = process.platform === 'win32'
const LOG_LIMIT = 200_000

/** Absolute path of `command` on PATH, or undefined. Looks the file up itself, so nothing is executed. */
function onPath(command: string): string | undefined {
  const names = windows ? ['.exe', '.cmd', '.bat'].map(extension => command + extension) : [command]
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    if (!dir) continue
    for (const name of names) {
      const candidate = path.join(dir, name)
      try { if (fs.statSync(candidate).isFile()) return candidate } catch { /* not in this folder */ }
    }
  }
  return undefined
}

/** Runs a command without a shell and collects its output. */
function run(command: string, args: string[], cwd: string, timeoutMs = 20_000): Promise<{ code: number | null; stdout: string; stderr: string; missing: boolean }> {
  return new Promise(resolve => {
    let stdout = ''
    let stderr = ''
    const child = spawn(command, args, { cwd, env: process.env, windowsHide: true, timeout: timeoutMs })
    child.stdout.on('data', chunk => { stdout = (stdout + chunk).slice(-LOG_LIMIT) })
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-LOG_LIMIT) })
    child.on('error', error => resolve({ code: null, stdout, stderr: error.message, missing: (error as NodeJS.ErrnoException).code === 'ENOENT' }))
    child.on('close', code => resolve({ code, stdout, stderr, missing: false }))
  })
}

/** Starts a program that outlives this call. The folder is passed as its working directory or as one argument, never through a shell on Linux and macOS. */
function launch(command: string, args: string[], cwd: string): Promise<ProjectActionResult> {
  return new Promise(resolve => {
    const child = spawn(command, args, { cwd, env: process.env, detached: true, stdio: 'ignore' })
    child.on('error', error => resolve({ success: false, error: error.message }))
    child.on('spawn', () => { child.unref(); resolve({ success: true }) })
  })
}

async function composeArgs(dir: string): Promise<{ args: string[]; composeFile: string } | undefined> {
  const composeFile = await findComposeFile(dir)
  if (!composeFile) return undefined
  const env = await fs.pathExists(path.join(dir, '.env')) ? ['--env-file', '.env'] : []
  return { args: ['compose', ...env, '-f', composeFile], composeFile }
}

/** `docker compose ps --format json` prints an array in older releases and one object per line in newer ones. */
export function parseComposePs(output: string): ServiceStatus[] {
  const text = output.trim()
  if (!text) return []
  const rows: any[] = text.startsWith('[') ? JSON.parse(text) : text.split('\n').filter(line => line.trim().startsWith('{')).map(line => JSON.parse(line))
  return rows.map(row => ({
    service: String(row.Service || row.Name || ''),
    state: String(row.State || 'unknown').toLowerCase(),
    health: row.Health || undefined,
    exitCode: typeof row.ExitCode === 'number' ? row.ExitCode : undefined,
    ports: [...new Set<number>((row.Publishers || []).map((item: any) => Number(item.PublishedPort)).filter((port: number) => port > 0))]
  })).sort((a, b) => a.service.localeCompare(b.service))
}

/** The log pane shows plain text, so terminal colour codes are dropped. */
const plainText = (text: string) => text.replace(/\u001b\[[0-9;?]*[A-Za-z]/g, '')

const devProcesses = new Map<string, { child: ChildProcess; log: string; running: boolean }>()

async function devScript(dir: string): Promise<string | undefined> {
  let scriptsDir = 'scripts'
  try { scriptsDir = String((await fs.readJson(path.join(dir, 'lazystack.json')))?.structureConfig?.scriptsDir || 'scripts') } catch { /* not a LazyStack project */ }
  const script = path.join(dir, scriptsDir, 'dev-orchestrator.mjs')
  return await fs.pathExists(script) ? script : undefined
}

function stopDev(dir: string) {
  const entry = devProcesses.get(dir)
  if (!entry?.running || !entry.child.pid) return
  // The orchestrator stops its own children on SIGINT; Windows has no such signal, so end the tree.
  if (windows) spawnSync('taskkill', ['/pid', String(entry.child.pid), '/T', '/F'], { windowsHide: true })
  else entry.child.kill('SIGINT')
}

/** Called when the app quits, so dev servers it started do not outlive it. */
export function stopAllDevProcesses() {
  for (const dir of devProcesses.keys()) stopDev(dir)
}

async function status(dir: string): Promise<ProjectStatus> {
  const [compose, script, isGitRepo, blueprint] = await Promise.all([
    composeArgs(dir),
    devScript(dir),
    fs.pathExists(path.join(dir, '.git')),
    fs.readJson(path.join(dir, 'lazystack.json')).catch(() => null)
  ])
  const result: ProjectStatus = {
    hasCompose: Boolean(compose),
    composeFile: compose?.composeFile,
    services: [],
    hasDevScript: Boolean(script),
    devRunning: Boolean(devProcesses.get(dir)?.running),
    isGitRepo,
    generator: blueprint?.$generator
  }
  if (compose) {
    const ps = await run('docker', [...compose.args, 'ps', '--all', '--format', 'json'], dir)
    if (ps.missing) result.dockerError = 'Docker was not found. Install it from the Host tools page.'
    else if (ps.code !== 0) result.dockerError = ps.stderr.trim().split('\n').slice(-2).join('\n') || 'Docker did not answer.'
    else result.services = parseComposePs(ps.stdout)
  }
  return result
}

/** Only pages served by this machine: the Run screen links to services the project itself started. */
export function isLocalUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return (url.protocol === 'http:' || url.protocol === 'https:') && ['localhost', '127.0.0.1'].includes(url.hostname) && !url.username && !url.password
  } catch {
    return false
  }
}

async function openEditor(dir: string, id: string): Promise<ProjectActionResult> {
  const editor = EDITORS.find(item => item.id === id)
  const command = editor && onPath(editor.command)
  if (!editor || !command) return { success: false, error: `${editor?.name || 'That editor'} was not found on PATH.` }
  // Windows editors install .cmd shims, which only cmd.exe can start; open "." so the path is never part of the command.
  if (windows && /\.(cmd|bat)$/i.test(command)) return launch('cmd.exe', ['/d', '/c', editor.command, '.'], dir)
  return launch(command, [dir], dir)
}

async function openTerminal(dir: string): Promise<ProjectActionResult> {
  if (windows) return launch('cmd.exe', ['/c', 'start', 'cmd.exe'], dir)
  if (process.platform === 'darwin') return launch('open', ['-a', 'Terminal', dir], dir)
  const candidates = ['x-terminal-emulator', 'ptyxis', 'gnome-terminal', 'konsole', 'kitty', 'alacritty', 'xterm']
  const terminal = candidates.find(name => onPath(name))
  if (!terminal) return { success: false, error: 'No terminal program was found.' }
  const args = terminal === 'ptyxis' ? ['--new-window', '--working-directory', dir] : terminal === 'gnome-terminal' ? [`--working-directory=${dir}`] : []
  return launch(terminal, args, dir)
}

export async function runProjectAction(request: ProjectActionRequest, openUrl?: (url: string) => Promise<void>): Promise<ProjectActionResult> {
  ensureUserPathsInEnv()
  if (request.action === 'editors') {
    const seen = new Set<string>()
    const editors = EDITORS.filter(item => onPath(item.command) && !seen.has(item.name) && Boolean(seen.add(item.name))).map(({ id, name }) => ({ id, name }))
    return { success: true, editors }
  }
  if (request.action === 'open-url') {
    if (!isLocalUrl(request.url)) return { success: false, error: 'Only addresses on this machine can be opened from here.' }
    await openUrl?.(request.url)
    return { success: true }
  }

  const dir = path.resolve(String(request.dir || ''))
  if (!request.dir || !path.isAbsolute(request.dir) || !(await fs.pathExists(dir)) || !(await fs.stat(dir)).isDirectory()) {
    return { success: false, error: `The folder ${request.dir || ''} does not exist.` }
  }

  switch (request.action) {
    case 'status':
      return { success: true, status: await status(dir) }
    case 'start':
    case 'stop': {
      const result = await runStack(dir, request.action === 'start' ? 'up' : 'down')
      return { success: result.success, error: result.error, output: result.output }
    }
    case 'logs': {
      if (request.service === 'dev') return { success: true, output: plainText(devProcesses.get(dir)?.log || '') }
      const compose = await composeArgs(dir)
      if (!compose) return { success: false, error: 'This project has no Compose file.' }
      if (request.service && !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(request.service)) return { success: false, error: 'Unknown service.' }
      const logs = await run('docker', [...compose.args, 'logs', '--no-color', '--tail', '300', ...(request.service ? [request.service] : [])], dir)
      return logs.code === 0 ? { success: true, output: plainText(logs.stdout + logs.stderr) } : { success: false, error: logs.stderr.trim().split('\n').slice(-2).join('\n') || 'Docker did not answer.' }
    }
    case 'dev-start': {
      if (devProcesses.get(dir)?.running) return { success: true }
      const script = await devScript(dir)
      if (!script) return { success: false, error: 'This project has no dev-orchestrator script.' }
      const child = spawn('node', [script, '--plain'], { cwd: dir, env: process.env, windowsHide: true })
      const entry = { child, log: '', running: true }
      devProcesses.set(dir, entry)
      const append = (chunk: Buffer | string) => { entry.log = (entry.log + chunk).slice(-LOG_LIMIT) }
      child.stdout.on('data', append)
      child.stderr.on('data', append)
      child.on('close', code => { entry.running = false; append(`\n[stopped${code ? `, exit code ${code}` : ''}]\n`) })
      return new Promise(resolve => {
        child.on('spawn', () => resolve({ success: true }))
        child.on('error', error => { entry.running = false; resolve({ success: false, error: (error as NodeJS.ErrnoException).code === 'ENOENT' ? 'Node.js was not found on PATH.' : error.message }) })
      })
    }
    case 'dev-stop':
      stopDev(dir)
      return { success: true }
    case 'git-init': {
      if (await fs.pathExists(path.join(dir, '.git'))) return { success: true }
      const git = await run('git', ['init', '--initial-branch=main'], dir)
      return git.code === 0 ? { success: true, output: git.stdout } : { success: false, error: git.missing ? 'git was not found on PATH.' : git.stderr.trim() }
    }
    case 'open-editor':
      return openEditor(dir, request.editor)
    case 'open-terminal':
      return openTerminal(dir)
    case 'upgrade': {
      const upgrade = await upgradeProject(dir, { dryRun: request.dryRun })
      return { success: upgrade.success, error: upgrade.error, upgrade }
    }
  }
}
