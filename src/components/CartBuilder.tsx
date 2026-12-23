import React, { useState, useEffect } from 'react'
import { X, Plus, Trash2, Copy, ArrowUp, ArrowDown, Server, Monitor, Check, AlertTriangle, RefreshCw, Download, CheckCircle2 } from 'lucide-react'
import { CartApp, AppRole, SelectedDatabase, FolderStructureConfig } from '../types'
import { TECH_CATALOG, isHostOnlyTech } from '../data/frameworks'
import { validateFolderName } from '../utils/pathValidation'
import { TechIcon } from './TechIcon'
import { ServiceOptionsPanel } from './ServiceOptionsPanel'
import { useI18n, useTr } from '../i18n'
import { TechPicker } from './TechPicker'
import { AppVariables } from './AppVariables'
import { nextFreePort } from '../utils/addToStack'
import type { Library } from '../state/library'

interface CartBuilderProps {
  apps: CartApp[]
  setApps: React.Dispatch<React.SetStateAction<CartApp[]>>
  databases: SelectedDatabase[]
  structureConfig?: FolderStructureConfig
  library: Library
  isAddModalOpen: boolean
  setIsAddModalOpen: (open: boolean) => void
}

export const CartBuilder: React.FC<CartBuilderProps> = ({ apps, setApps, databases, structureConfig, library, isAddModalOpen, setIsAddModalOpen }) => {
  const tr = useTr()
  const { t } = useI18n()

  // Prerequisite audit cache
  const [auditStatus, setAuditStatus] = useState<Record<string, { installed: boolean; version?: string }> | null>(null)
  const [installingBinary, setInstallingBinary] = useState<string | null>(null)
  const [installNotification, setInstallNotification] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  // Fetch host binary status
  const fetchAudit = async () => {
    try {
      let results: any[] = []
      if (window.electronAPI?.auditEnvironment) {
        results = await window.electronAPI.auditEnvironment()
      } else {
        // Query live host environment audit from Vite dev server API
        const response = await fetch('/api/audit')
        results = await response.json()
      }

      if (Array.isArray(results)) {
        const map: Record<string, { installed: boolean; version?: string }> = {}
        results.forEach(item => {
          map[item.binary] = { installed: item.installed, version: item.version }
          map[item.id] = { installed: item.installed, version: item.version }
        })
        setAuditStatus(map)
      }
    } catch (err) {
      console.error('Audit fetch error:', err)
    }
  }

  useEffect(() => {
    fetchAudit()
  }, [])

  // Quick Install and Add to PATH handler
  const handleQuickInstall = async (binaryName: string, label: string) => {
    setInstallingBinary(binaryName)
    setInstallNotification(null)

    try {
      let res: any
      if (window.electronAPI?.installBinary) {
        res = await window.electronAPI.installBinary(binaryName)
      } else {
        const response = await fetch('/api/install', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ binaryId: binaryName })
        })
        res = await response.json()
      }

      if (res?.success) {
        setInstallNotification({
          text: res.message || `Successfully installed ${label} and added to PATH!`,
          type: 'success'
        })
        await fetchAudit()
      } else {
        setInstallNotification({
          text: res?.message || `Failed to install ${label}`,
          type: 'error'
        })
      }
    } catch (err: any) {
      setInstallNotification({
        text: err.message || `Installation error for ${label}`,
        type: 'error'
      })
    } finally {
      setInstallingBinary(null)
      setTimeout(() => setInstallNotification(null), 6000)
    }
  }

  const findNextAvailablePort = (basePort: number) => nextFreePort(basePort, apps, databases)

  // Duplicate an app in stack
  const handleDuplicate = (app: CartApp) => {
    let copyName = `${app.folderName}-copy`
    let counter = 1
    while (apps.some(a => a.folderName === copyName)) {
      copyName = `${app.folderName}-copy-${counter++}`
    }

    const newPort = findNextAvailablePort(app.port + 1)

    const duplicated: CartApp = {
      ...app,
      id: `app_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      folderName: copyName,
      port: newPort,
      routePrefix: `/${copyName}`
    }

    const index = apps.findIndex(a => a.id === app.id)
    const updated = [...apps]
    updated.splice(index + 1, 0, duplicated)
    setApps(updated)
  }

  const handleDelete = (id: string) => {
    setApps(apps.filter(a => a.id !== id))
  }

  const handleMove = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= apps.length) return
    const updated = [...apps]
    const temp = updated[index]
    updated[index] = updated[targetIndex]
    updated[targetIndex] = temp
    setApps(updated)
  }

  const handleUpdate = (id: string, updates: Partial<CartApp>) => {
    setApps(apps.map(a => a.id === id ? { ...a, ...updates } : a))
  }

  // Check port collisions
  const getPortCollision = (port: number, currentAppId: string) => {
    if (port <= 0) return null
    const collidingApp = apps.find(a => a.id !== currentAppId && a.port === port)
    if (collidingApp) return `Collides with app '${collidingApp.folderName}'`
    const collidingDb = databases.find(d => d.enabled && d.port === port)
    if (collidingDb) return `Collides with ${collidingDb.type.toUpperCase()} database`
    return null
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-surface-950">
      {/* Action Header */}
      <div className="px-8 pt-6 pb-5 gap-4 flex flex-wrap items-start justify-between shrink-0">
        <div>
          <div className="flex items-baseline gap-3">
            <h1 className="page-title">{t.appServices}</h1>
            <span className="text-sm text-zinc-500">{t.inStack(apps.length)}</span>
          </div>
          <p className="page-lead">
            {t.appServicesDesc}
          </p>
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="btn btn-primary"
        >
          <Plus className="w-4 h-4 text-zinc-950" />
          {t.addServiceBtn}
        </button>
      </div>

      {/* Prerequisite Install Toast / Notification */}
      {installNotification && (
        <div className={`mx-3 sm:mx-6 mt-3 p-3 rounded-xl border text-[13px] flex items-center justify-between transition-all ${
          installNotification.type === 'success'
            ? 'bg-emerald-950/80 border-emerald-700 text-emerald-200'
            : 'bg-amber-950/80 border-amber-700 text-amber-200'
        }`}>
          <div className="flex items-center gap-2">
            {installNotification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            )}
            <span>{installNotification.text}</span>
          </div>
          <button
            onClick={() => setInstallNotification(null)}
            className="text-zinc-400 hover:text-white text-[13px] px-2"
          >
            <X className="w-4 h-4" aria-label={tr("Dismiss")} />
          </button>
        </div>
      )}

      {/* Stack Services List */}
      <div className="flex-1 overflow-y-auto px-8 pb-8 space-y-3">
        {apps.length === 0 ? (
          <div className="h-64 border border-dashed border-surface-700 rounded-xl flex flex-col items-center justify-center text-center p-6 bg-surface-900">
            <div className="w-10 h-10 rounded-lg bg-surface-850 flex items-center justify-center text-zinc-300 mb-3 border border-surface-700 shadow-sm">
              <Server className="w-5 h-5" />
            </div>
            <h3 className="text-[15px] font-bold text-zinc-100">{t.stackEmpty}</h3>
            <p className="text-[13px] text-zinc-400 max-w-sm mt-1.5 leading-relaxed">
              {t.stackEmptyDesc}
            </p>
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="btn mt-4"
            >
              <Plus className="w-3.5 h-3.5 text-zinc-100" />
              {t.browseTechs}
            </button>
          </div>
        ) : (
          apps.map((app, index) => {
            const tech = TECH_CATALOG.find(t => t.id === app.techId)
            const portError = getPortCollision(app.port, app.id)
            const duplicateFolder = apps.filter(a => a.folderName === app.folderName).length > 1
            const requirements = tech?.requires || []

            return (
              <div 
                key={app.id} 
                className="bg-surface-900 border border-surface-700 rounded-xl p-4 transition hover:border-zinc-500 relative flex flex-col gap-3"
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  {/* Reorder and Identity */}
                  <div className="md:col-span-4 flex items-center gap-3">
                    <div className="flex flex-col gap-1 text-zinc-500">
                      <button 
                        onClick={() => handleMove(index, 'up')}
                        disabled={index === 0}
                        className="hover:text-white disabled:opacity-20 transition"
                        title={tr("Move up")} aria-label={`${tr("Move up")} ${app.folderName}`}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        onClick={() => handleMove(index, 'down')}
                        disabled={index === apps.length - 1}
                        className="hover:text-white disabled:opacity-20 transition"
                        title={tr("Move down")} aria-label={`${tr("Move down")} ${app.folderName}`}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                        {tech && <TechIcon tech={tech} />}
                        <span className={`text-xs font-mono px-2 py-0.5 rounded border ${tech?.badgeColor || 'bg-zinc-800 text-zinc-300 border-zinc-700'}`}>
                          {tech?.language || 'Custom'}
                        </span>
                        {app.role === 'fullstack' && (
                          <span className="text-xs font-mono px-2 py-0.5 rounded border bg-purple-500/20 text-purple-300 border-purple-500/40 uppercase font-bold">
                            Fullstack
                          </span>
                        )}
                        {tech?.experimental && (
                          <span className="text-xs font-mono px-1.5 py-0.5 rounded border border-amber-600/50 bg-amber-950/40 text-amber-300 font-semibold">
                            Experimental
                          </span>
                        )}
                        <span className="text-[13px] font-bold text-zinc-200 truncate">
                          {tech?.name || app.techId}
                        </span>

                        {/* TypeScript vs JavaScript Flavor Toggle */}
                        {tech?.supportsFlavor && (
                          <div className="flex bg-surface-950 p-0.5 rounded border border-surface-700 text-xs font-mono">
                            <button
                              onClick={() => handleUpdate(app.id, { flavor: 'typescript' })}
                              className={`px-1.5 py-0.2 rounded transition ${
                                (app.flavor || 'typescript') === 'typescript'
                                  ? 'bg-zinc-200 text-zinc-950 font-bold'
                                  : 'text-zinc-500 hover:text-zinc-300'
                              }`}
                            >
                              TS
                            </button>
                            <button
                              onClick={() => handleUpdate(app.id, { flavor: 'javascript' })}
                              className={`px-1.5 py-0.2 rounded transition ${
                                app.flavor === 'javascript'
                                  ? 'bg-zinc-200 text-zinc-950 font-bold'
                                  : 'text-zinc-500 hover:text-zinc-300'
                              }`}
                            >
                              JS
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Folder Name input with validation */}
                      {(() => {
                        const folderValidation = validateFolderName(app.folderName, 'app')
                        const hasFolderError = !folderValidation.valid || duplicateFolder
                        const folderErrorText = !folderValidation.valid ? folderValidation.error : 'Duplicate folder name'

                        return (
                          <>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[13px] font-mono text-zinc-500">{structureConfig?.appDirectories?.[app.role] || structureConfig?.appsDir || 'apps'}/</span>
                              <input
                                type="text"
                                value={app.folderName}
                                onChange={(e) => handleUpdate(app.id, { folderName: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '') })}
                                className={`bg-surface-950 border text-[13px] font-mono px-2.5 py-1 rounded w-44 text-white transition ${
                                  hasFolderError ? 'border-rose-500/80 focus:border-rose-400 bg-rose-950/10' : 'border-surface-650 focus:border-zinc-400'
                                }`}
                                placeholder="subfolder-name"
                              />
                            </div>
                            {hasFolderError && (
                              <p className="text-xs text-rose-400 mt-0.5 flex items-center gap-1 truncate max-w-[200px]" title={folderErrorText}>
                                <AlertTriangle className="w-2.5 h-2.5 shrink-0" /> {folderErrorText}
                              </p>
                            )}
                          </>
                        )
                      })()}
                    </div>
                  </div>

                  {/* Role and Run Mode */}
                  <div className="md:col-span-3 flex items-center gap-3">
                    {/* Role Picker */}
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-zinc-400 uppercase mb-1">{t.roleLabel}</label>
                      <select
                        value={app.role}
                        onChange={(e) => handleUpdate(app.id, { role: e.target.value as AppRole })}
                        className="w-full bg-surface-950 border border-surface-650 rounded px-2 py-1 text-[13px] text-zinc-200 focus:border-zinc-400 font-mono"
                      >
                        <option value="frontend">Frontend</option>
                        <option value="backend">Backend</option>
                        <option value="fullstack">Fullstack</option>
                        <option value="worker">Worker</option>
                        <option value="desktop-mobile">Client</option>
                        <option value="static-site">Static site</option>
                        <option value="other">Other</option>
                      </select>
                    </div>

                    {/* Run Mode toggle */}
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-zinc-400 uppercase mb-1">{t.runModeLabel}</label>
                      <div className="flex bg-surface-950 p-0.5 rounded border border-surface-650">
                        {!isHostOnlyTech(app.techId) && <button
                          onClick={() => handleUpdate(app.id, { runMode: 'docker' })}
                          className={`flex-1 py-0.5 text-xs font-medium rounded transition flex items-center justify-center gap-1 ${
                            app.runMode === 'docker' ? 'bg-zinc-200 text-zinc-950 font-bold' : 'text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          <Server className="w-2.5 h-2.5" /> Docker
                        </button>}
                        <button
                          onClick={() => handleUpdate(app.id, { runMode: 'host' })}
                          className={`flex-1 py-0.5 text-xs font-medium rounded transition flex items-center justify-center gap-1 ${
                            app.runMode === 'host' ? 'bg-zinc-200 text-zinc-950 font-bold' : 'text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          <Monitor className="w-2.5 h-2.5" /> Host
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Port Selector */}
                  <div className="md:col-span-3">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-zinc-400 uppercase">
                        {tr('Port')} {app.port === 0 && <span className="lowercase font-normal">{tr("(no port)")}</span>}
                      </label>
                      {portError ? (
                        <span className="text-xs text-zinc-400 flex items-center gap-1 font-mono">
                          <AlertTriangle className="w-3 h-3 text-zinc-400" /> Collision
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        max="65535"
                        value={app.port}
                        onChange={(e) => handleUpdate(app.id, { port: parseInt(e.target.value) || 0 })}
                        className={`bg-surface-950 border text-[13px] font-mono px-2.5 py-1 rounded w-24 text-white ${
                          portError ? 'border-zinc-500' : 'border-surface-650 focus:border-zinc-300'
                        }`}
                      />
                      <button
                        onClick={() => handleUpdate(app.id, { port: findNextAvailablePort(app.port || 3000) })}
                        title="Auto-assign next free port"
                        className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs rounded border border-zinc-700 flex items-center gap-1 transition cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3 text-zinc-400" /> {tr('Auto')}
                      </button>
                    </div>
                    {portError && (
                      <p className="text-xs text-zinc-400 mt-1 truncate font-mono">{portError}</p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="md:col-span-2 flex items-center justify-end gap-1.5">
                    <button
                      onClick={() => handleDuplicate(app)}
                      className="p-1.5 hover:bg-zinc-800 rounded text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
                      title={tr("Duplicate")} aria-label={`${tr("Duplicate")} ${app.folderName}`}
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(app.id)}
                      className="p-1.5 hover:bg-zinc-800 rounded text-zinc-400 hover:text-white transition cursor-pointer"
                      title={tr("Remove")} aria-label={`${tr("Remove")} ${app.folderName}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Prerequisite Runtime & Package Manager Check Section */}
                {requirements.length > 0 && (
                  <div className="pt-2 border-t border-surface-750/70 flex flex-wrap items-center gap-2 text-[13px]">
                    <span className="text-xs text-zinc-400 font-medium">{tr("Prerequisites:")}</span>
                    {requirements.map((req, rIdx) => {
                      const isInstalled = auditStatus?.[req.binary]?.installed
                      const isChecking = auditStatus === null
                      const isCurrentInstalling = installingBinary === req.binary

                      return (
                        <div key={rIdx} className="flex items-center gap-1">
                          {isChecking ? (
                            <span className="px-2 py-0.5 rounded border border-surface-700 text-xs font-mono text-zinc-400">{req.label}</span>
                          ) : isInstalled ? (
                            <span 
                              className="px-2 py-0.5 rounded bg-emerald-950/70 text-emerald-300 border border-emerald-800/80 text-xs font-mono flex items-center gap-1"
                              title={`${req.label} is installed and available in PATH`}
                            >
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span>{req.label}</span>
                            </span>
                          ) : (
                            <div className="flex items-center gap-1 bg-amber-950/60 border border-amber-800/80 rounded px-2 py-0.5 text-xs font-mono text-amber-200">
                              <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                              <span>{tr(`${req.label} missing`)}</span>
                              <button
                                onClick={() => handleQuickInstall(req.binary, req.label)}
                                disabled={isCurrentInstalling}
                                className="ml-1 px-1.5 py-0.5 bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold rounded text-xs flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                                title={`Quick install ${req.label} and automatically configure PATH`}
                              >
                                {isCurrentInstalling ? (
                                  <>
                                    <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                                    {tr("Installing...")}
                                  </>
                                ) : (
                                  <>
                                    <Download className="w-2.5 h-2.5" />
                                    {tr("Quick Install & PATH")}
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
                <ServiceOptionsPanel
                  app={app}
                  apps={apps}
                  onUpdate={(updates) => handleUpdate(app.id, updates)}
                />
                <AppVariables app={app} onUpdate={updates => handleUpdate(app.id, updates)} />
              </div>
            )
          })
        )}
      </div>

      {isAddModalOpen && (
        <TechPicker
          apps={apps}
          databases={databases}
          favourites={library.favourites}
          onToggleFavourite={library.toggleFavourite}
          onAdd={added => setApps(current => [...current, ...added])}
          onClose={() => setIsAddModalOpen(false)}
        />
      )}
    </div>
  )
}
