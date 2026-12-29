import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, ExternalLink, Loader2, Play } from 'lucide-react'
import type { ScaffoldChanges } from '../electron/scaffolding/writer'
import type { ScaffoldResult } from '../electron/scaffolding/generator'
import type { EditorChoice } from '../electron/project/actions'
import type { ProjectSettings } from './types'
import { CartBuilder } from './components/CartBuilder'
import { ChangePlanModal, ExistingProjectBanner, ExistingProjectInfo } from './components/ExistingProject'
import { Command, CommandPalette } from './components/CommandPalette'
import { DatabasePicker } from './components/DatabasePicker'
import { EnvironmentAuditor } from './components/EnvironmentAuditor'
import { HostingPlanner } from './components/HostingPlanner'
import { ProxyConfigurator } from './components/ProxyConfigurator'
import { ReadmeReminderModal, shouldShowReadmeReminder } from './components/ReadmeReminder'
import { ScaffoldExtrasPanel } from './components/ScaffoldExtrasPanel'
import { Sidebar } from './components/Sidebar'
import { StructureCustomizer } from './components/StructureCustomizer'
import { MenuAction, TopBar } from './components/TopBar'
import { ValidationBanner } from './components/ValidationBanner'
import { CopyButton, Dialog, Notice, Page } from './components/ui'
import { DATABASE_CATALOG } from './data/databases'
import { TECH_CATALOG } from './data/frameworks'
import { STACK_PRESETS, StackPreset, instantiatePresetApps } from './data/presets'
import { useI18n, useTr } from './i18n'
import { PAGES, PageId } from './navigation'
import { DiagramScreen, FilesScreen, PortsScreen } from './screens/ReviewScreens'
import { ReadyScreen } from './screens/ReadyScreen'
import { RunScreen } from './screens/RunScreen'
import { StartScreen } from './screens/StartScreen'
import { CanvasScreen } from './screens/CanvasScreen'
import { useLibrary } from './state/library'
import { load, save } from './state/storage'
import { emptyStack, toStack, useStack } from './state/useStack'
import { createApps, createDatabase } from './utils/addToStack'
import { importProject, openFolder, pickFolder, projectAction, scaffold } from './utils/host'
import { encodeStack } from './utils/shareCode'
import { withoutVariableValues } from './utils/appVariables'
import { findStackProblems } from './utils/stackProblems'

type Theme = 'dark' | 'light'

/** Where a page scrolls on its own, and where a text field's own undo must win over the app's. */
const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || (target instanceof HTMLInputElement && !['checkbox', 'radio', 'button'].includes(target.type)) || target instanceof HTMLTextAreaElement)

export const App: React.FC = () => {
  const { t } = useI18n()
  const tr = useTr()
  const stack = useStack()
  const library = useLibrary()
  const { settings } = stack
  const [page, setPage] = useState<PageId>(() => stack.stack.apps.length ? 'apps' : 'start')
  const [theme, setTheme] = useState<Theme>(() => load<Theme>('theme', 'dark', value => value === 'dark' || value === 'light'))
  const [picking, setPicking] = useState(false)
  const [searching, setSearching] = useState(false)
  const [existing, setExisting] = useState<ExistingProjectInfo | null>(null)
  const [openError, setOpenError] = useState<string | null>(null)
  const [changePlan, setChangePlan] = useState<ScaffoldChanges | null>(null)
  const [applying, setApplying] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [result, setResult] = useState<ScaffoldResult | null>(null)
  const [reminder, setReminder] = useState<string | null>(null)
  const [runDir, setRunDir] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [includePlanInCode, setIncludePlanInCode] = useState(true)
  const blueprintInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    document.body.classList.toggle('light-mode', theme === 'light')
    save('theme', theme)
  }, [theme])

  const { setDefaultParentDir } = stack
  useEffect(() => {
    const ask = window.electronAPI ? window.electronAPI.getDefaultPath() : fetch('/api/get-default-path').then(response => response.json()).then(data => data?.defaultPath)
    ask.then(dir => { if (dir) setDefaultParentDir(dir) }).catch(() => {})
  }, [setDefaultParentDir])

  /** Presets, saved stacks and codes start a new project in the current folder. They are one undo step. */
  const loadNew = (next: Partial<ProjectSettings>) => {
    setExisting(null)
    stack.replace({ ...toStack({ structureConfig: undefined, useUnifiedWorkspace: true, ...next }, emptyStack()), parentDir: next.parentDir || stack.stack.parentDir })
    setPage('apps')
  }
  const loadPreset = (preset: StackPreset) => loadNew({
    projectName: preset.id, databases: preset.databases, proxy: preset.proxy,
    apps: instantiatePresetApps(preset, () => `app_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`)
  })

  const openProject = async (known?: string) => {
    setOpenError(null)
    try {
      const dir = known || await pickFolder(stack.stack.parentDir || undefined)
      if (!dir) return
      const imported = await importProject(dir)
      if (!imported.success || !imported.settings) {
        setOpenError(imported.error || 'The folder could not be imported.')
        setPage('start')
        return
      }
      stack.replace(toStack(imported.settings))
      setExisting({ dir: imported.settings.targetDir, source: imported.source || 'detected', detected: imported.detected || [], unrecognized: imported.unrecognized || [], warnings: imported.warnings || [] })
      setRunDir(imported.settings.targetDir)
      library.addRecent(imported.settings.targetDir, imported.settings.projectName)
      setPage('run')
    } catch (error) {
      setOpenError((error as Error).message)
      setPage('start')
    }
  }

  const closeProject = () => {
    setExisting(null)
    setChangePlan(null)
    stack.replace({ ...emptyStack(), parentDir: stack.stack.parentDir })
    setPage('start')
  }

  const finish = (outcome: ScaffoldResult) => {
    setResult(outcome)
    if (!outcome.success) return
    setRunDir(outcome.targetDir)
    library.addRecent(outcome.targetDir, settings.projectName)
  }
  const failed = (error: unknown): ScaffoldResult => ({ success: false, targetDir: settings.targetDir, filesCreated: 0, error: (error as Error).message })

  const canGenerate = settings.apps.length > 0 && findStackProblems(settings).errors.length === 0
  const generate = async () => {
    if (!canGenerate || generating) return
    if (existing) {
      // Existing project: compute a dry-run plan first and let the user review it.
      try {
        const preview = await scaffold(settings, { mode: 'augment', dryRun: true })
        if (preview.success && preview.changes) setChangePlan(preview.changes)
        else setResult(preview)
      } catch (error) { setResult(failed(error)) }
      return
    }
    setGenerating(true)
    try { finish(await scaffold(settings)) } catch (error) { setResult(failed(error)) }
    setGenerating(false)
  }

  const applyPlan = async () => {
    setApplying(true)
    try {
      const outcome = await scaffold(settings, { mode: 'augment' })
      if (outcome.success) setExisting(project => project && { ...project, source: 'blueprint' })
      finish(outcome)
    } catch (error) { setResult(failed(error)) }
    setChangePlan(null)
    setApplying(false)
  }

  const exportBlueprint = () => {
    const { parentDir: _parent, targetDir: _target, ...portable } = withoutVariableValues(settings)
    const url = URL.createObjectURL(new Blob([JSON.stringify(portable, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${settings.projectName || 'lazystack'}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const importBlueprint = async (file: File | undefined) => {
    if (!file) return
    try {
      const json = JSON.parse(await file.text())
      if (!Array.isArray(json?.apps)) throw new Error('no apps')
      loadNew(json)
    } catch {
      setNotice(tr('That file is not a LazyStack blueprint.'))
    }
  }
  const clearAll = () => stack.replace({ ...emptyStack(), projectName: stack.stack.projectName, parentDir: stack.stack.parentDir, proxy: { type: 'none', httpPort: 80 } })
  const copy = async (text: Promise<string>, done: string) => {
    try { await navigator.clipboard.writeText(await text); setNotice(tr(done)) } catch { setNotice(tr('Could not copy')) }
  }
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  const hasStack = settings.apps.length > 0 || settings.databases.some(db => db.enabled)
  const actions: MenuAction[] = [
    { label: 'Open a project…', onSelect: () => void openProject() },
    { label: 'Import blueprint…', onSelect: () => blueprintInput.current?.click() },
    { label: 'Export blueprint', onSelect: exportBlueprint, disabled: !hasStack },
    { label: 'Save to My stacks', onSelect: () => { library.saveStack(settings.projectName || 'stack', settings); setNotice(tr('Saved to My stacks.')) }, disabled: !hasStack, separated: true },
    { label: includePlanInCode ? 'Share code includes plan: On' : 'Share code includes plan: Off', onSelect: () => { setIncludePlanInCode(v => !v); setNotice(tr(includePlanInCode ? 'Share codes will omit the plan.' : 'Share codes will include the plan.')) }, disabled: !hasStack },
    { label: 'Copy stack code', onSelect: () => void copy(encodeStack(settings, { includePlan: includePlanInCode }), 'Stack code copied.'), disabled: !hasStack },
    { label: 'Copy CLI command', onSelect: () => void copy(encodeStack(settings, { includePlan: includePlanInCode }).then(code => `npx lazystack scaffold --code ${code}`), 'Command copied.'), disabled: !hasStack },
    { label: 'Clear stack', onSelect: () => { clearAll(); setNotice(tr('Stack cleared. Undo brings it back.')) }, disabled: !hasStack, separated: true }
  ]

  const commands = useMemo<Command[]>(() => !searching ? [] : [
    ...PAGES.map(item => ({ id: `page-${item.id}`, group: 'Go to', label: tr(item.label), keywords: item.label, run: () => setPage(item.id) })),
    { id: 'add-app', group: 'Action', label: tr('Add an app'), keywords: 'add framework', run: () => { setPage('apps'); setPicking(true) } },
    ...(canGenerate ? [{ id: 'generate', group: 'Action', label: existing ? t.reviewAndApply : t.scaffoldMonorepo, keywords: 'generate scaffold', run: () => void generate() }] : []),
    ...actions.filter(action => !action.disabled).map(action => ({ id: action.label, group: 'Action', label: tr(action.label), keywords: action.label, run: action.onSelect })),
    { id: 'theme', group: 'Action', label: theme === 'dark' ? t.switchToLight : t.switchToDark, keywords: 'theme dark light', run: () => setTheme(theme === 'dark' ? 'light' : 'dark') },
    ...TECH_CATALOG.map(tech => ({ id: `tech-${tech.id}`, group: 'Add app', label: tech.name, detail: tech.language, keywords: tech.id, run: () => { stack.setApps(current => [...current, ...createApps([tech], current, settings.databases, 'typescript')]); setPage('apps') } })),
    ...DATABASE_CATALOG.map(db => ({ id: `db-${db.id}`, group: 'Add database', label: db.name, detail: tr(db.category), keywords: db.id, run: () => { stack.setDatabases(current => [...current, createDatabase(db.id, settings.apps, current)]); setPage('databases') } })),
    ...STACK_PRESETS.map(preset => ({ id: `preset-${preset.id}`, group: 'Preset', label: preset.name, detail: preset.tagline, run: () => loadPreset(preset) })),
    ...library.stacks.map(item => ({ id: item.id, group: 'My stack', label: item.name, run: () => loadNew(item.settings) })),
    ...library.recent.map(item => ({ id: item.dir, group: 'Recent project', label: item.name, detail: item.dir, run: () => void openProject(item.dir) }))
    // Rebuilt each time the palette opens; its commands act on the state of that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [searching])

  const keys = useRef<(event: KeyboardEvent) => void>(() => {})
  keys.current = event => {
    const command = event.ctrlKey || event.metaKey
    const key = event.key.toLowerCase()
    if (command && key === 'k') { event.preventDefault(); if (!document.querySelector('dialog[open]')) setSearching(true); return }
    if (document.querySelector('dialog[open]')) return
    if (command && key === 'enter') { event.preventDefault(); void generate() }
    else if (command && (key === 'z' || key === 'y') && !isTyping(event.target)) { event.preventDefault(); if (key === 'y' || event.shiftKey) stack.redo(); else stack.undo() }
    else if (event.altKey && !command && /^[0-9]$/.test(event.key)) { const target = PAGES[(Number(event.key) + 9) % 10]; if (target) { event.preventDefault(); setPage(target.id) } }
  }
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keys.current(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  const applySettings = useCallback((next: ProjectSettings) => stack.replace(toStack(next)), [stack.replace])
  const enabledDatabases = settings.databases.filter(db => db.enabled).length

  return (
    <div className="h-dvh flex flex-col bg-surface-950 overflow-hidden font-sans">
      <TopBar
        projectName={stack.stack.projectName} setProjectName={stack.setProjectName}
        parentDir={stack.stack.parentDir} setParentDir={stack.setParentDir} targetDir={settings.targetDir} locked={Boolean(existing)}
        canUndo={stack.canUndo} canRedo={stack.canRedo} onUndo={stack.undo} onRedo={stack.redo}
        onSearch={() => setSearching(true)} actions={actions} theme={theme} onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      />
      <input ref={blueprintInput} type="file" accept=".json,application/json" className="hidden" onChange={event => { void importBlueprint(event.target.files?.[0]); event.target.value = '' }} />
      <div className="flex-1 min-h-0 flex">
        <Sidebar page={page} onNavigate={setPage} badges={{ apps: settings.apps.length || undefined, databases: enabledDatabases || undefined, gateway: settings.proxy.type === 'none' ? tr('off') : settings.proxy.type }} />
        <main className="flex-1 min-w-0 min-h-0 flex flex-col">
          {existing && page !== 'run' && page !== 'start' && <ExistingProjectBanner info={existing} onClose={closeProject} />}
          {page === 'start' && <StartScreen settings={settings} library={library} openError={openError} onDismissError={() => setOpenError(null)} onPreset={loadPreset} onLoad={loadNew} onOpen={dir => void openProject(dir)} />}
          {page === 'apps' && <CartBuilder apps={settings.apps} setApps={stack.setApps} databases={settings.databases} structureConfig={settings.structureConfig} library={library} isAddModalOpen={picking} setIsAddModalOpen={setPicking} />}
          {page === 'databases' && <DatabasePicker databases={settings.databases} setDatabases={stack.setDatabases} apps={settings.apps} />}
          {page === 'gateway' && <ProxyConfigurator proxy={settings.proxy} setProxy={stack.setProxy} apps={settings.apps} setApps={stack.setApps} />}
          {page === 'structure' && (
            <Page title={tr('Structure')} lead={tr('Which folders the project has, and where each app goes.')}>
              <label className="flex items-start gap-3 mb-6 max-w-3xl cursor-pointer">
                <input type="checkbox" role="switch" checked={settings.useUnifiedWorkspace !== false} onChange={event => stack.setUseUnifiedWorkspace(event.target.checked)} className="mt-1 w-4 h-4 accent-zinc-100" />
                <span><span className="block text-sm font-semibold">{t.unifiedWorkspace}</span><span className="block text-[13px] text-zinc-400">{settings.useUnifiedWorkspace !== false ? t.unifiedOnDesc : t.unifiedOffDesc}</span></span>
              </label>
              <ScaffoldExtrasPanel extras={settings.extras} onChange={stack.setExtras} />
              <StructureCustomizer settings={settings} onUpdateStructure={stack.setStructureConfig} />
            </Page>
          )}
          {page === 'canvas' && <CanvasScreen settings={settings} onChange={applySettings} onNotice={setNotice} />}
          {page === 'files' && <FilesScreen settings={settings} onChangeExtras={stack.setExtras} />}
          {page === 'diagram' && <DiagramScreen settings={settings} />}
          {page === 'ports' && <PortsScreen settings={settings} />}
          {page === 'hosting' && <Page title={tr('Hosting')}><HostingPlanner settings={settings} onUpdateApp={(id, updates) => stack.setApps(current => current.map(app => app.id === id ? { ...app, ...updates } : app))} /></Page>}
          {page === 'ready' && <ReadyScreen settings={settings} onChange={applySettings} onNavigate={setPage} />}
          {page === 'run' && <RunScreen dir={runDir} onOpen={() => void openProject()} />}
          {page === 'tools' && <EnvironmentAuditor />}
        </main>
      </div>
      <ValidationBanner settings={settings} onGenerate={generate} generateLabel={existing ? t.reviewAndApply : undefined} onReadyCheck={() => setPage('ready')} onApplyPortFixes={applySettings} />

      {notice && <div role="status" className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 rounded-lg border border-surface-650 bg-surface-800 px-4 py-2.5 text-sm shadow-[0_16px_40px_-12px_rgb(0_0_0/0.6)]">{notice}</div>}
      {searching && <CommandPalette commands={commands} onClose={() => setSearching(false)} />}
      {changePlan && <ChangePlanModal plan={changePlan} applying={applying} onConfirm={applyPlan} onCancel={() => setChangePlan(null)} />}
      {generating && <Dialog title={tr('Generating your project')} busy onClose={() => {}}><p className="flex items-center gap-3 text-sm text-zinc-300"><Loader2 className="w-4 h-4 animate-spin" /> {tr('Writing files…')}</p></Dialog>}
      {result && (
        <ResultDialog
          result={result} updated={Boolean(existing)}
          onClose={() => { if (result.success && shouldShowReadmeReminder(settings)) setReminder(result.targetDir); setResult(null) }}
          onRun={() => setPage('run')}
        />
      )}
      {reminder && <ReadmeReminderModal settings={settings} targetDir={reminder} onClose={() => setReminder(null)} />}
    </div>
  )
}

const ResultDialog: React.FC<{ result: ScaffoldResult; updated: boolean; onClose: () => void; onRun: () => void }> = ({ result, updated, onClose, onRun }) => {
  const tr = useTr()
  const [editors, setEditors] = useState<EditorChoice[]>([])
  const [hasGit, setHasGit] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const dir = result.targetDir
  useEffect(() => {
    if (!result.success) return
    void projectAction({ action: 'editors' }).then(answer => setEditors(answer.editors || []))
    void projectAction({ action: 'status', dir }).then(answer => { if (answer.status) setHasGit(answer.status.isGitRepo) })
  }, [result.success, dir])

  if (!result.success) return (
    <Dialog title={tr('The project was not generated')} onClose={onClose} footer={<button type="button" className="btn btn-primary" onClick={onClose}>{tr('Close')}</button>}>
      <p className="flex items-start gap-3 text-sm"><AlertCircle className="w-4 h-4 mt-0.5 text-rose-400 shrink-0" /> {tr(result.error || 'An unexpected error occurred.')}</p>
    </Dialog>
  )
  const editor = editors.find(item => item.id === load('editor', '')) || editors[0]
  const changes = result.changes
  const open = async () => { const answer = await projectAction({ action: 'open-editor', dir, editor: editor.id }); setError(answer.success ? null : answer.error || null) }
  return (
    <Dialog
      title={updated ? tr('Changes applied') : tr('Your project is ready')}
      description={updated && changes ? tr(`${changes.created.length} new, ${changes.updated.length} regenerated, ${changes.merged.length} merged.`) : tr(`${result.filesCreated} files written.`)}
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>{tr('Done')}</button><button type="button" className="btn btn-primary" onClick={() => { onClose(); onRun() }}><Play className="w-4 h-4" /> {tr('Run it')}</button></>}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-lg border border-surface-700 bg-surface-950 px-4 py-3">
          <span className="min-w-0 flex-1 font-mono text-[13px] break-all">{dir}</span>
          <CopyButton text={dir} label={tr('Copy')} className="btn btn-quiet" />
        </div>
        {changes?.backupDir && <p className="text-[13px] text-zinc-400">{tr('Originals are in')} <span className="font-mono">{changes.backupDir}</span></p>}
        <div className="flex flex-wrap gap-2">
          {editor && <button type="button" className="btn" onClick={open}><ExternalLink className="w-4 h-4" /> {tr('Open in')} {editor.name}</button>}
          <button type="button" className="btn" onClick={() => void openFolder(dir)}>{tr('Open folder')}</button>
          {!hasGit && <button type="button" className="btn" onClick={async () => { const answer = await projectAction({ action: 'git-init', dir }); setHasGit(answer.success); setError(answer.success ? null : answer.error || null) }}>{tr('Start a Git repository')}</button>}
        </div>
        {error && <Notice tone="error">{tr(error)}</Notice>}
      </div>
    </Dialog>
  )
}

export default App
