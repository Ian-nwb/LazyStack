import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ExternalLink, FolderOpen, Loader2, Package, Play, RefreshCw, Square, Terminal } from 'lucide-react'
import type { EditorChoice, ProjectStatus } from '../../electron/project/actions'
import type { UpgradeResult } from '../../electron/project/upgrade'
import type { InstallProgressEvent } from '../../electron/environment/dependencies'
import { GENERATOR_VERSION } from '../utils/blueprintMeta'
import { openFolder, projectAction } from '../utils/host'
import { InstallProgressPanel, InstallState, initialInstallState, reduceInstallEvent } from '../components/InstallProgress'
import { load, save } from '../state/storage'
import { Dialog, Notice, Page } from '../components/ui'
import { useI18n, useTr } from '../i18n'
import { Select } from '../components/Select'

const STATUS_MS = 4000
const LOGS_MS = 2500

async function installPackages(dir: string, onEvent: (event: InstallProgressEvent) => void) {
  if (window.electronAPI) {
    const unsubscribe = window.electronAPI.onInstallProgress(onEvent)
    try { onEvent({ type: 'done', result: await window.electronAPI.installDependencies(dir) }) } finally { unsubscribe() }
    return
  }
  // Browser dev mode: the Vite middleware streams newline-delimited JSON progress events.
  const response = await fetch('/api/install-deps', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ targetPath: dir }) })
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''
    for (const line of lines) if (line.trim()) onEvent(JSON.parse(line))
  }
}

const STATE_COLOR: Record<string, string> = { running: 'bg-emerald-400', restarting: 'bg-amber-400', created: 'bg-amber-400', exited: 'bg-zinc-500', dead: 'bg-rose-400' }

export const RunScreen: React.FC<{ dir: string | null; onOpen: () => void }> = ({ dir, onOpen }) => {
  const tr = useTr()
  const { t } = useI18n()
  if (!dir) return (
    <Page title={tr('Run')} lead={tr('Start and stop a project, watch its logs and open its pages.')}>
      <p className="text-sm text-zinc-400 mb-4">{tr('Generate a project, or open one that is already on this computer.')}</p>
      <button type="button" className="btn btn-primary" onClick={onOpen}><FolderOpen className="w-4 h-4" /> {t.openExisting}</button>
    </Page>
  )
  return <Runner key={dir} dir={dir} />
}

const Runner: React.FC<{ dir: string }> = ({ dir }) => {
  const tr = useTr()
  const [status, setStatus] = useState<ProjectStatus | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [source, setSource] = useState('')
  const [logs, setLogs] = useState('')
  const [logError, setLogError] = useState<string | null>(null)
  const [editors, setEditors] = useState<EditorChoice[]>([])
  const [editor, setEditor] = useState<string>(() => load('editor', ''))
  const [install, setInstall] = useState<InstallState | null>(null)
  const [upgrade, setUpgrade] = useState<UpgradeResult | null>(null)
  const logBox = useRef<HTMLPreElement>(null)
  const follow = useRef(true)

  const refresh = useCallback(async () => {
    const result = await projectAction({ action: 'status', dir })
    if (result.status) setStatus(result.status)
    else setError(result.error || null)
  }, [dir])

  // Each poll starts after the previous answer, so a slow Docker never piles up requests.
  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const loop = async () => { if (!document.hidden) await refresh(); if (!stopped) timer = setTimeout(loop, STATUS_MS) }
    void loop()
    void projectAction({ action: 'editors' }).then(result => setEditors(result.editors || []))
    return () => { stopped = true; clearTimeout(timer) }
  }, [refresh])

  const services = status?.services || []
  const showLogs = source === 'dev' || services.length > 0
  useEffect(() => {
    if (!showLogs) { setLogs(''); return }
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const loop = async () => {
      if (!document.hidden) {
        const result = await projectAction({ action: 'logs', dir, service: source || undefined })
        if (stopped) return
        if (result.success) setLogs(result.output || '')
        setLogError(result.success ? null : result.error || null)
      }
      if (!stopped) timer = setTimeout(loop, LOGS_MS)
    }
    void loop()
    return () => { stopped = true; clearTimeout(timer) }
  }, [dir, source, showLogs])
  useEffect(() => { if (follow.current && logBox.current) logBox.current.scrollTop = logBox.current.scrollHeight }, [logs])

  const act = async (name: string, request: Parameters<typeof projectAction>[0]) => {
    setBusy(name)
    setError(null)
    const result = await projectAction(request)
    if (!result.success) setError(result.error || tr('That did not work.'))
    await refresh()
    setBusy(null)
    return result
  }

  const runInstall = async () => {
    setBusy('install')
    setInstall(initialInstallState())
    const apply = (event: InstallProgressEvent) => setInstall(state => reduceInstallEvent(state || initialInstallState(), event))
    try { await installPackages(dir, apply) } catch (cause) { apply({ type: 'done', result: { success: false, steps: [], output: '', error: (cause as Error).message } }) }
    setBusy(null)
  }

  const checkUpgrade = async () => {
    const result = await act('upgrade', { action: 'upgrade', dir, dryRun: true })
    if (result.upgrade?.success) setUpgrade(result.upgrade)
  }

  const running = services.filter(service => service.state === 'running').length
  const chosenEditor = editors.find(item => item.id === editor) || editors[0]
  const spinner = <Loader2 className="w-4 h-4 animate-spin" />
  const upgradable = Boolean(status?.generator && status.generator !== GENERATOR_VERSION)

  return (
    <Page fill title={tr('Run')} lead={<span className="font-mono text-[13px] break-all">{dir}</span>}
      actions={
        <>
          {chosenEditor && (
            <div className="flex">
              <button type="button" className={`btn ${editors.length > 1 ? 'rounded-r-none' : ''}`} onClick={() => act('editor', { action: 'open-editor', dir, editor: chosenEditor.id })}><ExternalLink className="w-4 h-4" /> {tr('Open in')} {chosenEditor.name}</button>
              {editors.length > 1 && (
                <Select
                  chevronOnly
                  align="end"
                  aria-label={tr('Editor')}
                  value={chosenEditor.id}
                  onChange={value => { setEditor(value); save('editor', value) }}
                  className="field rounded-l-none border-l-0 w-7 px-1"
                  options={editors.map(item => ({ value: item.id, label: item.name }))}
                />
              )}
            </div>
          )}
          <button type="button" className="btn" onClick={() => act('terminal', { action: 'open-terminal', dir })}><Terminal className="w-4 h-4" /> {tr('Terminal')}</button>
          <button type="button" className="btn" onClick={() => void openFolder(dir)}><FolderOpen className="w-4 h-4" /> {tr('Folder')}</button>
        </>
      }>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {status?.hasCompose && (running > 0
          ? <button type="button" className="btn" disabled={Boolean(busy)} onClick={() => act('stop', { action: 'stop', dir })}>{busy === 'stop' ? spinner : <Square className="w-4 h-4" />} {tr('Stop containers')}</button>
          : <button type="button" className="btn btn-primary" disabled={Boolean(busy)} onClick={() => act('start', { action: 'start', dir })}>{busy === 'start' ? spinner : <Play className="w-4 h-4" />} {busy === 'start' ? tr('Starting…') : tr('Start in Docker')}</button>)}
        {status?.hasDevScript && (status.devRunning
          ? <button type="button" className="btn" disabled={Boolean(busy)} onClick={() => act('dev', { action: 'dev-stop', dir })}><Square className="w-4 h-4" /> {tr('Stop dev mode')}</button>
          : <button type="button" className="btn" disabled={Boolean(busy)} onClick={async () => { if ((await act('dev', { action: 'dev-start', dir })).success) setSource('dev') }}><Play className="w-4 h-4" /> {tr('Start in dev mode')}</button>)}
        <button type="button" className="btn" disabled={Boolean(busy)} onClick={runInstall}>{busy === 'install' ? spinner : <Package className="w-4 h-4" />} {tr('Install packages')}</button>
        {status && !status.isGitRepo && <button type="button" className="btn" disabled={Boolean(busy)} onClick={() => act('git', { action: 'git-init', dir })}>{tr('Start a Git repository')}</button>}
        {upgradable && <button type="button" className="btn" disabled={Boolean(busy)} onClick={checkUpgrade}>{busy === 'upgrade' ? spinner : <RefreshCw className="w-4 h-4" />} {busy === 'upgrade' ? tr('Comparing versions…') : tr(`Update from ${status!.generator} to ${GENERATOR_VERSION}`)}</button>}
      </div>

      {error && <div className="mb-4"><Notice tone="error" onDismiss={() => setError(null)}>{tr(error)}</Notice></div>}
      {status?.dockerError && !error && <div className="mb-4"><Notice>{tr(status.dockerError)}</Notice></div>}
      {install && <div className="mb-4"><InstallProgressPanel state={install} onDismiss={() => setInstall(null)} /></div>}

      <div className="flex-1 min-h-0 grid grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)] rounded-lg border border-surface-700 overflow-hidden">
        <div className="overflow-y-auto border-r border-surface-700 bg-surface-900">
          <button type="button" aria-pressed={source === ''} onClick={() => setSource('')} className={`w-full px-4 py-2.5 text-left text-sm font-medium border-b border-surface-700 ${source === '' ? 'bg-surface-800 text-white' : 'text-zinc-300 hover:bg-surface-850'}`}>{tr('All containers')} <span className="text-zinc-500 tabular-nums">{running}/{services.length}</span></button>
          {(status?.devRunning || source === 'dev') && <button type="button" aria-pressed={source === 'dev'} onClick={() => setSource('dev')} className={`w-full px-4 py-2.5 text-left text-sm font-medium border-b border-surface-700 ${source === 'dev' ? 'bg-surface-800 text-white' : 'text-zinc-300 hover:bg-surface-850'}`}>{tr('Dev mode')}</button>}
          {services.map(service => (
            <div key={service.service} className={`border-b border-surface-700 ${source === service.service ? 'bg-surface-800' : 'hover:bg-surface-850'}`}>
              <button type="button" aria-pressed={source === service.service} onClick={() => setSource(service.service)} className="w-full px-4 pt-2.5 pb-1 text-left">
                <span className="flex items-center gap-2 text-sm font-medium text-white"><span className={`w-2 h-2 rounded-full shrink-0 ${STATE_COLOR[service.state] || 'bg-zinc-500'}`} />{service.service}</span>
                <span className="block pl-4 text-[13px] text-zinc-400">{tr(service.state)}{service.health && ` · ${tr(service.health)}`}{service.state === 'exited' && service.exitCode ? ` · ${tr('exit code')} ${service.exitCode}` : ''}</span>
              </button>
              <div className="pl-8 pr-4 pb-2.5 flex flex-wrap gap-x-3">
                {service.state === 'running' && service.ports.map(port => <button key={port} type="button" onClick={() => void projectAction({ action: 'open-url', url: `http://localhost:${port}` })} className="text-[13px] font-mono text-zinc-300 underline underline-offset-4 decoration-surface-600 hover:text-white">localhost:{port}</button>)}
              </div>
            </div>
          ))}
          {status && services.length === 0 && <p className="px-4 py-4 text-[13px] text-zinc-400">{status.hasCompose ? tr('No containers yet. Start the project to create them.') : tr('This project has no Compose file.')}</p>}
        </div>
        <div className="min-w-0 min-h-0 flex flex-col bg-surface-950">
          {logError && <p className="px-4 py-2 text-[13px] text-amber-300 border-b border-surface-700">{tr(logError)}</p>}
          <pre ref={logBox} tabIndex={0} role="log" aria-label={tr('Logs')} onScroll={event => { const box = event.currentTarget; follow.current = box.scrollHeight - box.scrollTop - box.clientHeight < 40 }} className="flex-1 overflow-auto p-4 font-mono text-[13px] leading-[1.55] text-zinc-300 whitespace-pre-wrap break-words">
            {logs || <span className="text-zinc-500 font-sans">{tr('Logs appear here once something is running.')}</span>}
          </pre>
        </div>
      </div>
      {upgrade && <UpgradeDialog dir={dir} plan={upgrade} onClose={() => { setUpgrade(null); void refresh() }} />}
    </Page>
  )
}

const UPGRADE_GROUPS: Array<{ action: string; label: string }> = [
  { action: 'conflict', label: 'You and LazyStack changed the same lines: conflict markers will be added' },
  { action: 'merged', label: 'Merged with your changes' },
  { action: 'updated', label: 'Updated' },
  { action: 'created', label: 'New files' },
  { action: 'env-merged', label: 'New .env keys' }
]

const UpgradeDialog: React.FC<{ dir: string; plan: UpgradeResult; onClose: () => void }> = ({ dir, plan, onClose }) => {
  const tr = useTr()
  const [applying, setApplying] = useState(false)
  const [done, setDone] = useState<UpgradeResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const result = done || plan
  const changed = result.files.filter(file => UPGRADE_GROUPS.some(group => group.action === file.action))
  const apply = async () => {
    setApplying(true)
    const response = await projectAction({ action: 'upgrade', dir, dryRun: false })
    if (response.success && response.upgrade) setDone(response.upgrade)
    else setError(response.error || tr('That did not work.'))
    setApplying(false)
  }
  return (
    <Dialog title={done ? tr('Project updated') : tr(`Update from ${plan.from} to ${plan.to}`)} busy={applying} onClose={onClose}
      description={done ? (done.backupDir ? `${tr('Originals are in')} ${done.backupDir}` : undefined) : changed.length ? tr('Your own edits are kept. Every file that changes is backed up first.') : tr('Nothing to change: the project already matches this version.')}
      footer={done || !changed.length ? <button type="button" className="btn btn-primary" onClick={onClose}>{tr('Done')}</button> : <><button type="button" className="btn" disabled={applying} onClick={onClose}>{tr('Cancel')}</button><button type="button" className="btn btn-primary" disabled={applying} onClick={apply}>{applying && <Loader2 className="w-4 h-4 animate-spin" />} {tr('Update project')}</button></>}>
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      <div className="space-y-5">
        {UPGRADE_GROUPS.map(group => {
          const files = result.files.filter(file => file.action === group.action)
          return files.length > 0 && <section key={group.action}><h3 className={`text-sm font-semibold ${group.action === 'conflict' ? 'text-amber-300' : 'text-white'}`}>{tr(group.label)} ({files.length})</h3><ul className="mt-1.5 font-mono text-[13px] text-zinc-400 space-y-0.5">{files.map(file => <li key={file.path} className="break-all">{file.path}</li>)}</ul></section>
        })}
      </div>
    </Dialog>
  )
}
