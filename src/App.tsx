import React, { useState } from 'react'
import { Header } from './components/Header'
import { ProjectConfigBar } from './components/ProjectConfigBar'
import { CartBuilder } from './components/CartBuilder'
import { DatabasePicker } from './components/DatabasePicker'
import { ProxyConfigurator } from './components/ProxyConfigurator'
import { BlueprintInspector } from './components/BlueprintInspector'
import { EnvironmentAuditor } from './components/EnvironmentAuditor'
import { ValidationBanner } from './components/ValidationBanner'
import { ChangePlanModal, ExistingProjectBanner, ExistingProjectInfo } from './components/ExistingProject'
import { ReadmeReminderModal, shouldShowReadmeReminder } from './components/ReadmeReminder'
import { InstallProgressPanel, InstallState, initialInstallState, reduceInstallEvent } from './components/InstallProgress'
import type { InstallProgressEvent } from '../electron/environment/dependencies'
import type { ScaffoldChanges } from '../electron/scaffolding/writer'
import type { ImportResult } from '../electron/project/importer'
import { ProjectSettings, CartApp, SelectedDatabase, ProxyConfig, FolderStructureConfig } from './types'
import { Layers, Database, Globe, Eye, FolderOpen, ExternalLink, Copy, Check, CheckCircle2, AlertCircle, Loader2, Wrench, Terminal, Package, Play, Square } from 'lucide-react'
import { StackPreset, instantiatePresetApps } from './data/presets'
import { joinPaths } from './utils/pathValidation'
import { getDefaultStructureConfig, normalizeStructureConfig } from './data/structurePresets'
import { getDatabaseAdminUiCommandName, getDatabaseAdminUiOption } from './data/databaseAdminUis'
import { useI18n } from './i18n'

export const App: React.FC = () => {
  const { t } = useI18n()
  const [projectName, setProjectName] = useState('')
  const [parentDir, setParentDir] = useState('')
  const [activeTab, setActiveTab] = useState<'cart' | 'databases' | 'proxy' | 'inspector' | 'environment'>('cart')
  const [structureConfig, setStructureConfig] = useState<FolderStructureConfig>(getDefaultStructureConfig())
  const [useUnifiedWorkspace, setUseUnifiedWorkspace] = useState(true)
  
  // Scaffolding modal state
  const [scaffoldModalOpen, setScaffoldModalOpen] = useState(false)
  const [isScaffolding, setIsScaffolding] = useState(false)
  const [scaffoldResult, setScaffoldResult] = useState<{
    success: boolean
    targetDir: string
    filesCreated: number
    error?: string
    changes?: ScaffoldChanges
  } | null>(null)

  // Existing project (opened from disk) state
  const [existingProject, setExistingProject] = useState<ExistingProjectInfo | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [changePlan, setChangePlan] = useState<ScaffoldChanges | null>(null)
  const [applyingPlan, setApplyingPlan] = useState(false)
  const [installState, setInstallState] = useState<InstallState | null>(null)
  // Post-scaffold reminder to read the generated READMEs (setup steps differ per framework).
  const [readmeReminderOpen, setReadmeReminderOpen] = useState(false)
  const showReadmeReminder = (result: { success: boolean }) => {
    if (result.success && shouldShowReadmeReminder(projectSettings)) setReadmeReminderOpen(true)
  }
  const [copiedPath, setCopiedPath] = useState(false)

  // Docker Compose stack orchestrator state
  const [stackStarting, setStackStarting] = useState(false)
  const [stackRunning, setStackRunning] = useState(false)
  const [stackError, setStackError] = useState<string | null>(null)

  // Empty initial apps in Stack (pre-selected removed per user request)
  const [apps, setApps] = useState<CartApp[]>([])

  // Empty initial databases (pre-selected removed per user request)
  const [databases, setDatabases] = useState<SelectedDatabase[]>([])

  // Proxy Configuration
  const [proxy, setProxy] = useState<ProxyConfig>({
    type: 'nginx',
    httpPort: 80
  })

  // Theme state ('dark' | 'light') with warm cream light mode
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')

  React.useEffect(() => {
    if (theme === 'light') {
      document.body.classList.add('light-mode')
    } else {
      document.body.classList.remove('light-mode')
    }
  }, [theme])

  const handleToggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark')
  }

  // Clear all selections
  const handleClearAll = () => {
    setApps([])
    setDatabases([])
    setProxy({ type: 'none', httpPort: 80 })
  }

  // Quick Presets
  const handleLoadPreset = (preset: string) => {
    if (preset === 'systems') {
      setProjectName('assembly-systems-stack')
      setApps([
        {
          id: 'app_sys_1',
          folderName: 'asm-kernel',
          role: 'backend',
          techId: 'assembly-nasm',
          port: 8080,
          runMode: 'docker',
          routePrefix: '/asm'
        },
        {
          id: 'app_sys_2',
          folderName: 'drogon-gateway',
          role: 'backend',
          techId: 'cpp-drogon',
          port: 8848,
          runMode: 'docker',
          routePrefix: '/api'
        }
      ])
      setDatabases([
        { type: 'sqlite', enabled: true, port: 0, sqliteStorage: 'shared-volume' }
      ])
      setProxy({ type: 'nginx', httpPort: 80 })
    } else if (preset === 'fullstack-modern') {
      setProjectName('modern-web-stack')
      setApps([
        {
          id: 'app_mod_1',
          folderName: 'web-app',
          role: 'frontend',
          techId: 'fullstack-nextjs',
          port: 3000,
          runMode: 'docker',
          routePrefix: '/',
          flavor: 'typescript'
        },
        {
          id: 'app_mod_2',
          folderName: 'py-api',
          role: 'backend',
          techId: 'python-fastapi',
          port: 8000,
          runMode: 'docker',
          routePrefix: '/api'
        }
      ])
      setDatabases([
        { type: 'postgres', enabled: true, port: 5432 }
      ])
      setProxy({ type: 'nginx', httpPort: 80 })
    }
  }

  const projectSettings: ProjectSettings = {
    projectName,
    parentDir,
    targetDir: parentDir.trim() && projectName.trim() ? joinPaths(parentDir, projectName) : (parentDir.trim() || projectName.trim()),
    proxy,
    databases,
    apps,
    structureConfig,
    useUnifiedWorkspace
  }

  const callScaffold = async (options?: { mode: 'create' | 'augment'; dryRun?: boolean }) => {
    if (window.electronAPI?.scaffoldProject) return window.electronAPI.scaffoldProject(projectSettings, options)
    const res = await fetch('/api/scaffold', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options ? { settings: projectSettings, options } : projectSettings)
    })
    return res.json()
  }

  // Open an existing folder: restore its lazystack.json or detect its stack, then show the diagram.
  const handleOpenExisting = async () => {
    setImportError(null)
    try {
      const dir = window.electronAPI?.selectDirectory
        ? await window.electronAPI.selectDirectory(parentDir || undefined)
        : window.prompt('Path of the existing project folder')
      if (!dir) return
      const result: ImportResult = window.electronAPI?.importProject
        ? await window.electronAPI.importProject(dir)
        : await (await fetch('/api/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectDir: dir }) })).json()
      if (!result.success || !result.settings) {
        setImportError(result.error || 'The folder could not be imported.')
        return
      }
      const imported = result.settings
      setProjectName(imported.projectName)
      setParentDir(imported.parentDir)
      setApps(imported.apps)
      setDatabases(imported.databases)
      setProxy(imported.proxy)
      if (imported.structureConfig) setStructureConfig(normalizeStructureConfig(imported.structureConfig))
      setUseUnifiedWorkspace(imported.useUnifiedWorkspace !== false)
      setExistingProject({ dir: imported.targetDir, source: result.source || 'detected', detected: result.detected || [], unrecognized: result.unrecognized || [], warnings: result.warnings || [] })
      setActiveTab('inspector')
    } catch (err: any) {
      setImportError(err.message)
    }
  }

  const handleCloseExisting = () => {
    setExistingProject(null)
    setChangePlan(null)
    setApps([])
    setDatabases([])
    setProjectName('')
    setStructureConfig(getDefaultStructureConfig())
  }

  const handleApplyPlan = async () => {
    setApplyingPlan(true)
    try {
      const result = await callScaffold({ mode: 'augment' })
      setChangePlan(null)
      setScaffoldResult(result)
      setScaffoldModalOpen(true)
      showReadmeReminder(result)
      if (result.success) setExistingProject(project => project && { ...project, source: 'blueprint' })
    } catch (err: any) {
      setChangePlan(null)
      setScaffoldResult({ success: false, targetDir: projectSettings.targetDir, filesCreated: 0, error: err.message })
      setScaffoldModalOpen(true)
    } finally {
      setApplyingPlan(false)
    }
  }

  // Trigger real scaffolding engine
  const handleGenerate = async () => {
    if (existingProject) {
      // Existing project: compute a dry-run plan first and let the user review it.
      try {
        const preview = await callScaffold({ mode: 'augment', dryRun: true })
        if (!preview.success || !preview.changes) {
          setScaffoldResult(preview)
          setScaffoldModalOpen(true)
          return
        }
        setChangePlan(preview.changes)
      } catch (err: any) {
        setScaffoldResult({ success: false, targetDir: projectSettings.targetDir, filesCreated: 0, error: err.message })
        setScaffoldModalOpen(true)
      }
      return
    }

    setScaffoldModalOpen(true)
    setIsScaffolding(true)
    setScaffoldResult(null)
    setDepsInstalled(false)
    setInstallState(null)

    try {
      const result = await callScaffold()
      setScaffoldResult(result)
      showReadmeReminder(result)
    } catch (err: any) {
      setScaffoldResult({
        success: false,
        targetDir: projectSettings.targetDir,
        filesCreated: 0,
        error: err.message
      })
    } finally {
      setIsScaffolding(false)
    }
  }

  const handleCopyPath = () => {
    if (scaffoldResult?.targetDir) {
      navigator.clipboard.writeText(scaffoldResult.targetDir)
      setCopiedPath(true)
      setTimeout(() => setCopiedPath(false), 2000)
    }
  }

  const handleOpenFolder = () => {
    if (scaffoldResult?.targetDir) {
      if (window.electronAPI?.openFolder) {
        window.electronAPI.openFolder(scaffoldResult.targetDir)
      } else {
        fetch('/api/open-folder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetPath: scaffoldResult.targetDir })
        }).catch(console.error)
      }
    }
  }

  const handleOpenVSCode = () => {
    if (scaffoldResult?.targetDir) {
      if (window.electronAPI?.openVSCode) {
        window.electronAPI.openVSCode(scaffoldResult.targetDir)
      } else {
        fetch('/api/open-vscode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetPath: scaffoldResult.targetDir })
        }).catch(console.error)
      }
    }
  }

  const [installingDeps, setInstallingDeps] = useState(false)
  const [depsInstalled, setDepsInstalled] = useState(false)


  const handleOpenTerminal = () => {
    if (scaffoldResult?.targetDir && window.electronAPI?.openTerminal) {
      window.electronAPI.openTerminal(scaffoldResult.targetDir)
    }
  }

  const handleInstallDependencies = async () => {
    if (!scaffoldResult?.targetDir || installingDeps) return
    setInstallingDeps(true)
    setDepsInstalled(false)
    setInstallState(initialInstallState())
    const apply = (event: InstallProgressEvent) => setInstallState(state => reduceInstallEvent(state || initialInstallState(), event))
    try {
      if (window.electronAPI?.installDependencies) {
        const unsubscribe = window.electronAPI.onInstallProgress?.(apply)
        try {
          const result = await window.electronAPI.installDependencies(scaffoldResult.targetDir)
          apply({ type: 'done', result })
          setDepsInstalled(result.success && result.steps.every(step => step.status === 'ok'))
        } finally {
          unsubscribe?.()
        }
      } else {
        // Browser dev mode: the Vite middleware streams newline-delimited JSON progress events.
        const response = await fetch('/api/install-deps', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetPath: scaffoldResult.targetDir })
        })
        const reader = response.body!.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''
          for (const line of lines) {
            if (!line.trim()) continue
            const event = JSON.parse(line) as InstallProgressEvent
            apply(event)
            if (event.type === 'done') setDepsInstalled(event.result.success && event.result.steps.every(step => step.status === 'ok'))
          }
        }
      }
    } catch (e: any) {
      apply({ type: 'done', result: { success: false, steps: [], output: '', error: e.message || 'Package installation failed' } })
    } finally {
      setInstallingDeps(false)
    }
  }

  const handleApplyPreset = (preset: StackPreset) => {
    setProjectName(preset.id)
    setApps(instantiatePresetApps(preset, () => `app_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`))
    setDatabases(preset.databases)
    setProxy(preset.proxy)
  }

  const handleImportBlueprint = (imported: Partial<ProjectSettings>) => {
    if (imported.projectName) setProjectName(imported.projectName)
    if (imported.parentDir) setParentDir(imported.parentDir)
    if (Array.isArray(imported.apps)) setApps(imported.apps)
    if (Array.isArray(imported.databases)) setDatabases(imported.databases)
    if (imported.proxy) setProxy(imported.proxy)
    if (imported.structureConfig) setStructureConfig(normalizeStructureConfig(imported.structureConfig))
    if (typeof imported.useUnifiedWorkspace === 'boolean') setUseUnifiedWorkspace(imported.useUnifiedWorkspace)
  }

  const handleStartStack = async () => {
    if (!scaffoldResult?.targetDir || stackStarting) return
    setStackStarting(true)
    setStackError(null)
    try {
      let res: any
      if (window.electronAPI?.startStack) {
        res = await window.electronAPI.startStack(scaffoldResult.targetDir)
      } else {
        const response = await fetch('/api/start-stack', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetPath: scaffoldResult.targetDir })
        })
        res = await response.json()
      }
      if (res?.success) {
        setStackRunning(true)
      } else {
        setStackError(res?.error || 'Failed to start stack via Docker Compose.')
      }
    } catch (e: any) {
      setStackError(e.message || 'Docker Compose execution failed.')
    } finally {
      setStackStarting(false)
    }
  }

  const handleStopStack = async () => {
    if (!scaffoldResult?.targetDir || stackStarting) return
    setStackStarting(true)
    try {
      if (window.electronAPI?.stopStack) {
        await window.electronAPI.stopStack(scaffoldResult.targetDir)
      } else {
        await fetch('/api/stop-stack', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetPath: scaffoldResult.targetDir })
        })
      }
      setStackRunning(false)
    } catch (e) {
      console.error(e)
    } finally {
      setStackStarting(false)
    }
  }

  return (
    <div className="h-dvh w-full min-w-0 flex flex-col bg-surface-950 text-zinc-100 overflow-hidden font-sans">
      {/* Top Header */}
      <Header onClearAll={handleClearAll} onOpenExisting={handleOpenExisting} theme={theme} onToggleTheme={handleToggleTheme} />

      {/* Project Configuration Bar */}
      <ProjectConfigBar
        projectName={projectName}
        setProjectName={setProjectName}
        parentDir={parentDir}
        setParentDir={setParentDir}
        useUnifiedWorkspace={useUnifiedWorkspace}
        setUseUnifiedWorkspace={setUseUnifiedWorkspace}
      />

      {existingProject && <ExistingProjectBanner info={existingProject} onClose={handleCloseExisting} />}
      {importError && (
        <div className="px-3 sm:px-6 py-2 border-b border-red-800 bg-red-950/60 text-red-200 text-xs flex items-center justify-between">
          <span>{t.couldNotOpen}{importError}</span>
          <button onClick={() => setImportError(null)} className="text-red-300 hover:text-white cursor-pointer">✕</button>
        </div>
      )}

      {/* Navigation Sub-header / Tabs */}
      <div className="h-11 px-2 sm:px-6 border-b border-surface-700 bg-surface-900 flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center space-x-1 shrink-0">
          <button
            onClick={() => setActiveTab('cart')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'cart'
                ? 'bg-zinc-100 text-zinc-950 font-bold'
                : 'text-zinc-400 hover:text-white hover:bg-surface-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{t.tabCart}</span>
            <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono border ${
              activeTab === 'cart'
                ? 'bg-zinc-300/80 text-zinc-950 border-zinc-400/60 font-bold'
                : 'bg-surface-950 text-zinc-400 border-surface-700'
            }`}>
              {apps.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('databases')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'databases'
                ? 'bg-zinc-100 text-zinc-950 font-bold'
                : 'text-zinc-400 hover:text-white hover:bg-surface-800'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>{t.tabDatabases}</span>
            <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono border ${
              activeTab === 'databases'
                ? 'bg-zinc-300/80 text-zinc-950 border-zinc-400/60 font-bold'
                : 'bg-surface-950 text-zinc-400 border-surface-700'
            }`}>
              {databases.filter(d => d.enabled).length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('proxy')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'proxy'
                ? 'bg-zinc-100 text-zinc-950 font-bold'
                : 'text-zinc-400 hover:text-white hover:bg-surface-800'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{t.tabProxy}</span>
            <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono border uppercase ${
              activeTab === 'proxy'
                ? 'bg-zinc-300/80 text-zinc-950 border-zinc-400/60 font-bold'
                : 'bg-surface-950 text-zinc-400 border-surface-700'
            }`}>
              {proxy.type}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('inspector')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'inspector'
                ? 'bg-zinc-100 text-zinc-950 font-bold'
                : 'text-zinc-400 hover:text-white hover:bg-surface-800'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{t.tabInspector}</span>
          </button>

          <button
            onClick={() => setActiveTab('environment')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'environment'
                ? 'bg-zinc-100 text-zinc-950 font-bold'
                : 'text-zinc-400 hover:text-white hover:bg-surface-800'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>{t.tabEnvironment}</span>
          </button>
        </div>

        <div className="hidden lg:block text-[11px] font-mono text-zinc-500 uppercase shrink-0">
          {t.contractReady}
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden flex flex-col">
        {activeTab === 'cart' && (
          <CartBuilder
            apps={apps}
            setApps={setApps}
            databases={databases}
            structureConfig={structureConfig}
            onApplyPreset={handleApplyPreset}
          />
        )}

        {activeTab === 'databases' && (
          <DatabasePicker
            databases={databases}
            setDatabases={setDatabases}
            apps={apps}
          />
        )}

        {activeTab === 'proxy' && (
          <ProxyConfigurator
            proxy={proxy}
            setProxy={setProxy}
            apps={apps}
            setApps={setApps}
          />
        )}

        {activeTab === 'inspector' && (
          <BlueprintInspector
            settings={projectSettings}
            onImportBlueprint={handleImportBlueprint}
            onUpdateStructure={setStructureConfig}
            onUpdateApp={(id, updates) => setApps(current => current.map(app => app.id === id ? { ...app, ...updates } : app))}
          />
        )}

        {activeTab === 'environment' && (
          <EnvironmentAuditor />
        )}
      </main>

      {/* Validation and Action Footer */}
      <ValidationBanner
        settings={projectSettings}
        onGenerate={handleGenerate}
        generateLabel={existingProject ? t.reviewAndApply : undefined}
        onApplyPortFixes={next => {
          setApps(next.apps)
          setDatabases(next.databases)
          setProxy(next.proxy)
        }}
      />

      {readmeReminderOpen && scaffoldResult?.success && (
        <ReadmeReminderModal settings={projectSettings} targetDir={scaffoldResult.targetDir} onClose={() => setReadmeReminderOpen(false)} />
      )}

      {changePlan && (
        <ChangePlanModal plan={changePlan} applying={applyingPlan} onConfirm={handleApplyPlan} onCancel={() => setChangePlan(null)} />
      )}

      {/* Real Scaffolding Progress & Results Modal */}
      {scaffoldModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="bg-surface-900 border border-surface-700 w-full max-w-2xl rounded-xl p-6 shadow-2xl flex flex-col animate-in fade-in zoom-in-95">
            {isScaffolding ? (
              <div className="py-8 flex flex-col items-center justify-center text-center">
                <div className="relative mb-5">
                  <div className="w-14 h-14 rounded-2xl bg-surface-950 border border-surface-700 flex items-center justify-center">
                    <Loader2 className="w-8 h-8 text-white animate-spin" />
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-zinc-100 border-2 border-surface-900 flex items-center justify-center">
                    <span className="text-[10px]">⚡</span>
                  </div>
                </div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Scaffolding Monorepo...</h3>
                <p className="text-xs text-zinc-400 mt-1.5 max-w-md leading-relaxed">
                  Creating directory structure, Docker Compose services, proxy configs, and lifecycle scripts.
                </p>
                <div className="mt-5 w-64">
                  <div className="h-1 bg-surface-800 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-zinc-400 to-white rounded-full animate-pulse" style={{ width: '60%', animation: 'pulse 1.5s ease-in-out infinite, grow 3s ease-in-out forwards' }} />
                  </div>
                  <div className="mt-2 flex items-center justify-center gap-1.5 text-[10px] font-mono text-zinc-500">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-zinc-400 animate-pulse" />
                    Writing files to disk...
                  </div>
                </div>
              </div>
            ) : scaffoldResult?.success ? (
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-surface-950 text-white border border-surface-700 flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">{existingProject ? 'Changes Applied' : 'Monorepo Generated'}</h3>
                    <p className="text-xs text-zinc-400">
                      {existingProject && scaffoldResult.changes
                        ? `${scaffoldResult.changes.created.length} new, ${scaffoldResult.changes.updated.length} regenerated, ${scaffoldResult.changes.merged.length} merged${scaffoldResult.changes.backupDir ? ` · originals in ${scaffoldResult.changes.backupDir}` : ''}.`
                        : `Scaffolded ${scaffoldResult.filesCreated} files adhering strictly to the directory contract.`}
                    </p>
                  </div>
                </div>

                <div className="bg-surface-950 border border-surface-700 rounded-lg p-4 space-y-2 text-xs font-mono mb-5 text-zinc-300">
                  <div className="text-white font-bold truncate">
                    Destination: {scaffoldResult.targetDir}
                  </div>
                  <div className="text-zinc-500 text-[11px]">
                    Includes: .github/, .vscode/, apps/ ({apps.length}), infra/, packages/ (types, shared), scripts/ (dev.sh, dev.ps1), tests/, .env, README.md
                  </div>
                </div>

                {/* Stack Orchestrator Status and Live URLs */}
                {stackError && (
                  <div className="mb-4 p-3 bg-red-950/60 border border-red-800 text-red-200 text-xs rounded-lg flex items-center justify-between">
                    <span>{stackError}</span>
                    <button onClick={() => setStackError(null)} className="text-xs text-red-400 hover:text-white">✕</button>
                  </div>
                )}

                {stackRunning && (
                  <div className="bg-emerald-950/40 border border-emerald-600/50 rounded-lg p-3 text-xs mb-4">
                    <div className="flex items-center gap-2 text-emerald-400 font-bold mb-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse inline-block" />
                      Docker Stack Live Services:
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs">
                      {proxy.type !== 'none' && (
                        <a href={`http://localhost:${proxy.httpPort}`} target="_blank" rel="noreferrer" className="px-2.5 py-1 bg-surface-900 border border-surface-700 hover:border-emerald-500 rounded text-zinc-200 hover:text-white flex items-center gap-1 font-mono">
                          Gateway 🌐 : {proxy.httpPort}
                        </a>
                      )}
                      {databases.filter(d => d.enabled && d.adminUi).map((db, index) => {
                        const option = getDatabaseAdminUiOption(db.type, db.adminUi)
                        const port = db.adminUiPort || option?.defaultPort
                        if (!option || !port) return null
                        if (option.hostProcess) return <span key={db.id || `${db.type}-${index}`} title={`Run npm run prisma:studio:${getDatabaseAdminUiCommandName(db, databases.indexOf(db), apps)}`} className="px-2.5 py-1 bg-surface-900 border border-surface-700 rounded text-zinc-400 flex items-center gap-1 font-mono">
                          {option.name} · start with npm run · {db.customName || db.type} : {port}
                        </span>
                        return <a key={db.id || `${db.type}-${index}`} href={`http://localhost:${port}`} target="_blank" rel="noreferrer" className="px-2.5 py-1 bg-surface-900 border border-surface-700 hover:border-cyan-500 rounded text-cyan-300 hover:text-white flex items-center gap-1 font-mono">
                          {option.name} · {db.customName || db.type} : {port}
                        </a>
                      })}
                      {apps.filter(a => a.port > 0).map(a => (
                        <a key={a.id} href={`http://localhost:${a.port}`} target="_blank" rel="noreferrer" className="px-2.5 py-1 bg-surface-900 border border-surface-700 hover:border-zinc-400 rounded text-zinc-200 hover:text-white flex items-center gap-1 font-mono">
                          {a.folderName} : {a.port}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={stackRunning ? handleStopStack : handleStartStack}
                      disabled={stackStarting}
                      className={`px-3.5 py-2 text-xs font-bold rounded-lg border transition flex items-center gap-1.5 cursor-pointer shadow-sm ${
                        stackRunning
                          ? 'bg-rose-950/70 hover:bg-rose-900 border-rose-600/70 text-rose-200'
                          : 'bg-emerald-950/70 hover:bg-emerald-900 border-emerald-600/70 text-emerald-200'
                      }`}
                    >
                      {stackStarting ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Orchestrating...
                        </>
                      ) : stackRunning ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-current" /> Stop Stack
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" /> Start Stack (Docker)
                        </>
                      )}
                    </button>
                    <button
                      onClick={handleOpenVSCode}
                      className="px-3.5 py-2 bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold rounded-lg transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-zinc-950" /> VS Code
                    </button>
                    <button
                      onClick={handleOpenTerminal}
                      className="px-3.5 py-2 bg-surface-850 hover:bg-surface-800 text-zinc-200 text-xs font-semibold rounded-lg border border-surface-700 transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Terminal className="w-3.5 h-3.5 text-zinc-400" /> Terminal
                    </button>
                    <button
                      onClick={handleOpenFolder}
                      className="px-3.5 py-2 bg-surface-850 hover:bg-surface-800 text-zinc-200 text-xs font-semibold rounded-lg border border-surface-700 transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-zinc-400" /> Folder
                    </button>
                    <button
                      onClick={handleInstallDependencies}
                      disabled={installingDeps || depsInstalled}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition flex items-center gap-1.5 cursor-pointer ${
                        depsInstalled
                          ? 'bg-emerald-950/40 border-emerald-600/50 text-emerald-300'
                          : 'bg-surface-850 hover:bg-surface-800 border-surface-700 text-zinc-200'
                      }`}
                    >
                      {installingDeps ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                          {installState?.current ? `Installing ${installState.current.index + 1}/${installState.current.total}…` : 'Installing…'}
                        </>
                      ) : depsInstalled ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" /> Packages Installed
                        </>
                      ) : (
                        <>
                          <Package className="w-3.5 h-3.5 text-zinc-400" /> Install Packages
                        </>
                      )}
                    </button>
                    <button
                      onClick={handleCopyPath}
                      className="px-3 py-2 bg-surface-850 hover:bg-surface-800 text-zinc-300 text-xs rounded-lg border border-surface-700 transition flex items-center gap-1 cursor-pointer"
                    >
                      {copiedPath ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedPath ? 'Copied' : 'Copy Path'}
                    </button>
                  </div>
                  {installState && <InstallProgressPanel state={installState} onDismiss={() => setInstallState(null)} />}

                  <button
                    onClick={() => setScaffoldModalOpen(false)}
                    className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium rounded-lg transition cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-surface-950 text-zinc-400 border border-surface-700 flex items-center justify-center">
                    <AlertCircle className="w-6 h-6 text-zinc-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">Scaffolding Error</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">{scaffoldResult?.error || 'An unexpected error occurred.'}</p>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={() => setScaffoldModalOpen(false)}
                    className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium rounded-lg transition cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
export default App
