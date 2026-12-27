import React, { useMemo, useState } from 'react'
import { FolderTree, Sliders, Check, Sparkles, Database, Layers, Plus, X } from 'lucide-react'
import { AppRole, ArchitecturePreset, CartApp, FolderStructureConfig, ProjectSettings, SelectedDatabase } from '../types'
import { ARCHITECTURE_PRESETS, getDefaultStructureConfig, getRoleFolders, resolveStructurePaths } from '../data/structurePresets'
import { validateFolderName, validateRelativeProjectPath } from '../utils/pathValidation'
import { PlanTree } from './PlanTree'
import { ArchitectureIcon } from './ArchitectureIcon'
import { useI18n, ARCH_PRESET_ZH, useTr } from '../i18n'
import { Select } from './Select'

const APP_ROLES: AppRole[] = ['frontend', 'backend', 'fullstack', 'worker', 'desktop-mobile', 'static-site', 'other']

/** Stand-in apps so the layout preview is useful before anything is in the cart. */
const SAMPLE_APPS: CartApp[] = [
  { id: 'sample-web', folderName: 'web', role: 'frontend', techId: 'react-vite', port: 5173, runMode: 'docker', routePrefix: '/' },
  { id: 'sample-api', folderName: 'api', role: 'backend', techId: 'ts-express', port: 3001, runMode: 'docker', routePrefix: '/api' },
  { id: 'sample-jobs', folderName: 'jobs', role: 'worker', techId: 'ts-express', port: 3002, runMode: 'docker', routePrefix: '/jobs' },
  { id: 'sample-desktop', folderName: 'desktop', role: 'desktop-mobile', techId: 'tauri-app', port: 1420, runMode: 'host', routePrefix: '/desktop' }
]
const SAMPLE_DATABASES: SelectedDatabase[] = [
  { id: 'sample-pg', type: 'postgres', enabled: true, port: 5432, assignedAppId: 'sample-api' }
]

interface StructureCustomizerProps {
  settings: ProjectSettings
  onUpdateStructure: (config: FolderStructureConfig) => void
}

export const StructureCustomizer: React.FC<StructureCustomizerProps> = ({ settings, onUpdateStructure }) => {
  const tr = useTr()
  const { lang } = useI18n()
  const currentConfig: FolderStructureConfig = settings.structureConfig || getDefaultStructureConfig()
  const [newFolderName, setNewFolderName] = useState('')
  const [folderError, setFolderError] = useState('')

  const handleAddFolder = () => {
    const name = newFolderName.trim()
    const validation = validateFolderName(name)
    if (!validation.valid) {
      setFolderError(validation.error || 'Enter a valid folder name.')
      return
    }
    const existing = [currentConfig.appsDir, currentConfig.infraDir, currentConfig.packagesDir,
      currentConfig.docsDir, currentConfig.scriptsDir, ...(currentConfig.customFolders || [])]
      .map(folder => folder.toLowerCase())
    if (existing.includes(name.toLowerCase())) {
      setFolderError('This folder is already part of the structure.')
      return
    }
    onUpdateStructure({
      ...currentConfig,
      isCustom: true,
      customFolders: [...(currentConfig.customFolders || []), name]
    })
    setNewFolderName('')
    setFolderError('')
  }

  const handleRemoveFolder = (name: string) => {
    onUpdateStructure({
      ...currentConfig,
      isCustom: true,
      customFolders: (currentConfig.customFolders || []).filter(folder => folder !== name)
    })
  }

  const handleSelectPreset = (presetId: ArchitecturePreset) => {
    const meta = ARCHITECTURE_PRESETS.find(p => p.id === presetId)
    if (!meta) return
    onUpdateStructure({
      ...meta.config,
      isCustom: presetId === 'custom',
      customAppPaths: presetId === 'custom' ? currentConfig.customAppPaths : undefined,
      customFolders: currentConfig.customFolders
    })
  }

  const handleUpdateField = (field: keyof FolderStructureConfig, value: any) => {
    onUpdateStructure({
      ...currentConfig,
      [field]: value,
      isCustom: true
    })
  }

  const handleAppPathOverride = (appId: string, customPath: string) => {
    const newPaths = { ...(currentConfig.customAppPaths || {}) }
    if (!customPath.trim()) {
      delete newPaths[appId]
    } else {
      newPaths[appId] = customPath.trim()
    }
    onUpdateStructure({
      ...currentConfig,
      customAppPaths: newPaths,
      isCustom: true
    })
  }

  const previewSettings = useMemo<ProjectSettings>(() => {
    const hasApps = settings.apps.length > 0
    return {
      ...settings,
      projectName: settings.projectName || 'my-project',
      structureConfig: currentConfig,
      apps: hasApps ? settings.apps : SAMPLE_APPS,
      databases: hasApps ? settings.databases : SAMPLE_DATABASES
    }
  }, [settings, currentConfig])

  const handleRoleFolder = (role: AppRole, folder: string) => {
    const next = { ...(currentConfig.appDirectories || {}) }
    if (folder.trim()) next[role] = folder.trim()
    else delete next[role]
    onUpdateStructure({ ...currentConfig, appDirectories: next, isCustom: true })
  }

  return (
    <div className="space-y-6">
      {/* Preset Cards Header */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-bold text-white flex items-center gap-1.5">
              <FolderTree className="w-4 h-4 text-zinc-300" />
              {lang === 'zh' ? '架构与目录结构布局' : 'Architecture & Directory Structure Layout'}
            </h3>
            <span className="text-xs px-2 py-0.5 rounded font-mono bg-zinc-800 text-zinc-300 border border-zinc-700">
              {currentConfig.isCustom ? (lang === 'zh' ? '自定义覆盖已启用' : 'Custom Overrides Active') : (lang === 'zh' ? '预设规范' : 'Preset Enforced')}
            </span>
          </div>

          <button
            onClick={() => {
              if (currentConfig.isCustom) {
                const presetConfig = ARCHITECTURE_PRESETS.find(p => p.id === currentConfig.preset)?.config
                if (presetConfig) onUpdateStructure({ ...presetConfig, isCustom: false })
              } else {
                onUpdateStructure({ ...currentConfig, isCustom: true })
              }
            }}
            className={`px-2.5 py-1 rounded-lg text-[13px] font-medium border flex items-center gap-1.5 transition cursor-pointer ${
              currentConfig.isCustom
                ? 'bg-zinc-100 text-zinc-950 font-bold border-white'
                : 'bg-surface-900 text-zinc-400 hover:text-white border-surface-700 hover:border-surface-600'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            {currentConfig.isCustom ? (lang === 'zh' ? '自定义模式已开启' : 'Custom Mode On') : (lang === 'zh' ? '自定义路径' : 'Customize Paths')}
          </button>
        </div>
        <p className="text-[13px] text-zinc-400">
          {lang === 'zh'
            ? '选择经过实战检验的目录契约（Monorepo、微服务、DDD、六边形架构），或按团队规范自定义每个根路径。'
            : "Choose a battle-tested folder contract (Monorepo, Microservices, DDD, Hexagonal) or customize every root path to your team's specifications."}
        </p>
      </div>

      {/* Preset Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {ARCHITECTURE_PRESETS.map((preset) => {
          const isSelected = currentConfig.preset === preset.id
          return (
            <button
              type="button"
              aria-pressed={isSelected}
              key={preset.id}
              onClick={() => handleSelectPreset(preset.id)}
              className={`p-3.5 rounded-xl border transition cursor-pointer flex flex-col text-left ${
                isSelected
                  ? 'bg-surface-900 border-zinc-400 ring-1 ring-zinc-400/40 shadow-lg'
                  : 'bg-surface-900/60 border-surface-750 hover:border-surface-650 hover:bg-surface-900'
              }`}
            >
              <span className="block w-full">
                <span className="flex items-start justify-between mb-1.5">
                  <span className="flex items-center gap-2">
                    <ArchitectureIcon preset={preset.id} />
                    <span className="text-sm font-bold text-white">{lang === 'zh' ? (ARCH_PRESET_ZH[preset.id]?.name || preset.name) : preset.name}</span>
                  </span>
                  {isSelected && (
                    <span className="w-4 h-4 rounded-full bg-zinc-100 text-zinc-950 flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                </span>
                <span className="block text-[13px] text-zinc-400 mb-2 leading-relaxed">
                  {lang === 'zh' ? (ARCH_PRESET_ZH[preset.id]?.tagline || preset.tagline) : preset.tagline}
                </span>
                {isSelected && <span className="block text-[13px] text-zinc-400 mb-1 leading-relaxed">{lang === 'zh' ? (ARCH_PRESET_ZH[preset.id]?.description || preset.description) : preset.description}</span>}
              </span>

              <span className="block w-full mt-auto pt-2 border-t border-surface-800 space-y-1 text-xs font-mono text-zinc-500">
                {getRoleFolders(preset.config).map(group => (
                  <span key={group.folder} className="flex items-center justify-between gap-2">
                    <span className="truncate">{group.roles.length === APP_ROLES.length ? 'all apps' : group.roles.join(', ')}</span>
                    <span className="text-zinc-300 shrink-0">{group.folder}/</span>
                  </span>
                ))}
                <span className="block pt-1">
                  <span className={`px-1.5 py-0.2 rounded border ${preset.badgeColor}`}>
                    {preset.config.databaseIsolation}
                  </span>
                </span>
              </span>
            </button>
          )
        })}
      </div>

      {/* Layout preview, computed from the generator's own plan */}
      <div>
        <h4 className="text-[13px] font-bold text-white mb-2">{tr("Resulting layout")}</h4>
        <PlanTree
          settings={previewSettings}
          appDetail="none"
          className="bg-surface-900 border border-surface-700 rounded-xl p-4 text-zinc-300 leading-relaxed text-[13px]"
          caption={tr(settings.apps.length === 0
            ? 'Preview uses sample apps (frontend, backend, worker and desktop) because the cart is empty. It is computed from the files the generator will write.'
            : 'Computed from the files the generator will write for your current apps.')}
        />
      </div>

      {/* Customization Details Panel */}
      {currentConfig.isCustom && (
        <div className="p-4 bg-surface-900 border border-surface-700 rounded-xl space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-surface-800">
            <Sliders className="w-4 h-4 text-zinc-300" />
            <h4 className="text-[13px] font-bold text-white">
              Directory Path Customization
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Apps / Microservices Root:
              </label>
              <input
                type="text"
                value={currentConfig.appsDir}
                onChange={(e) => handleUpdateField('appsDir', e.target.value)}
                placeholder={tr("apps or services")}
                className="w-full bg-surface-950 border border-surface-700 focus:border-zinc-400 rounded-lg px-2.5 py-1.5 text-[13px] text-white font-mono"
              />
              <span className="text-xs text-zinc-500">{tr("e.g. apps, services, domains, backend/services")}</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Infrastructure / Deploy Root:
              </label>
              <input
                type="text"
                value={currentConfig.infraDir}
                onChange={(e) => handleUpdateField('infraDir', e.target.value)}
                placeholder={tr("infra or deploy")}
                className="w-full bg-surface-950 border border-surface-700 focus:border-zinc-400 rounded-lg px-2.5 py-1.5 text-[13px] text-white font-mono"
              />
              <span className="text-xs text-zinc-500">{tr("e.g. infra, deploy, k8s, docker")}</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Shared Libraries / Packages Root:
              </label>
              <input
                type="text"
                value={currentConfig.packagesDir}
                onChange={(e) => handleUpdateField('packagesDir', e.target.value)}
                placeholder={tr("packages or shared")}
                className="w-full bg-surface-950 border border-surface-700 focus:border-zinc-400 rounded-lg px-2.5 py-1.5 text-[13px] text-white font-mono"
              />
              <span className="text-xs text-zinc-500">{tr("e.g. packages, shared, libs, core")}</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Documentation Root:
              </label>
              <input
                type="text"
                value={currentConfig.docsDir}
                onChange={(e) => handleUpdateField('docsDir', e.target.value)}
                placeholder="docs"
                className="w-full bg-surface-950 border border-surface-700 focus:border-zinc-400 rounded-lg px-2.5 py-1.5 text-[13px] text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Scripts & Automation Root:
              </label>
              <input
                type="text"
                value={currentConfig.scriptsDir}
                onChange={(e) => handleUpdateField('scriptsDir', e.target.value)}
                placeholder="scripts"
                className="w-full bg-surface-950 border border-surface-700 focus:border-zinc-400 rounded-lg px-2.5 py-1.5 text-[13px] text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Database Isolation Pattern:
              </label>
              <Select
                value={currentConfig.databaseIsolation}
                aria-label="Database Isolation Pattern"
                onChange={value => handleUpdateField('databaseIsolation', value as any)}
                className="w-full bg-surface-950 border border-surface-700 rounded-lg px-2.5 py-1.5 text-[13px] text-white font-mono"
                options={[
                  { value: 'service-isolated', label: tr('Database-per-Service (Isolated db/ folders)') },
                  { value: 'centralized', label: tr('Centralized (All in infra/docker-compose)') },
                  { value: 'hybrid', label: tr('Hybrid (Per-service data stores, shared caches and brokers)') }
                ]}
              />
            </div>
          </div>

          <div className="pt-3 border-t border-surface-800">
            <label className="block text-xs font-semibold text-zinc-300 mb-2">
              Additional Root Folders:
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => { setNewFolderName(e.target.value); setFolderError('') }}
                onKeyDown={(e) => { if (e.key === 'Enter') handleAddFolder() }}
                placeholder={tr("e.g. configs, data, tools")}
                aria-label={tr("Custom folder name")}
                className="flex-1 bg-surface-950 border border-surface-700 focus:border-zinc-400 rounded-lg px-2.5 py-1.5 text-[13px] text-white font-mono"
              />
              <button
                type="button"
                onClick={handleAddFolder}
                className="px-3 py-1.5 rounded-lg bg-zinc-100 text-zinc-950 text-[13px] font-semibold flex items-center gap-1.5 hover:bg-white transition"
              >
                <Plus className="w-3.5 h-3.5" /> Add folder
              </button>
            </div>
            {folderError && <p className="mt-1.5 text-xs text-red-400">{folderError}</p>}
            {(currentConfig.customFolders || []).length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {currentConfig.customFolders?.map(folder => (
                  <span key={folder} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-surface-950 border border-surface-700 text-[13px] text-zinc-200 font-mono">
                    {folder}/
                    <button type="button" onClick={() => handleRemoveFolder(folder)} aria-label={`Remove ${folder} folder`} className="text-zinc-500 hover:text-white">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <p className="mt-1.5 text-xs text-zinc-500">{tr("Added folders are created at the project root.")}</p>
          </div>

          {/* Role -> folder mapping */}
          <div className="pt-3 border-t border-surface-800">
            <label className="block text-xs font-semibold text-zinc-300 mb-2 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-zinc-400" />
              App Folder by Role
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {APP_ROLES.map(role => {
                const value = currentConfig.appDirectories?.[role] || ''
                const validation = value ? validateRelativeProjectPath(value) : { valid: true }
                return (
                  <div key={role}>
                    <label className="block text-xs text-zinc-400 mb-1" htmlFor={`role-folder-${role}`}>{role}</label>
                    <input
                      id={`role-folder-${role}`}
                      type="text"
                      value={value}
                      onChange={(e) => handleRoleFolder(role, e.target.value)}
                      placeholder={currentConfig.appsDir}
                      aria-invalid={!validation.valid}
                      className="w-full bg-surface-950 border border-surface-700 focus:border-zinc-400 rounded-lg px-2.5 py-1.5 text-[13px] text-white font-mono"
                    />
                    {!validation.valid && <span className="text-xs text-red-400">{'error' in validation ? validation.error : 'Enter a valid relative path.'}</span>}
                  </div>
                )
              })}
            </div>
            <p className="mt-1.5 text-xs text-zinc-500">{tr("Leave a role empty to place its apps in the Apps / Microservices Root.")}</p>
          </div>

          {/* Per-Service Custom Path Overrides */}
          {settings.apps.length > 0 && (
            <div className="pt-3 border-t border-surface-800">
              <label className="block text-xs font-semibold text-zinc-300 mb-2 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-zinc-400" />
                Per-Service Relative Path Overrides (Optional)
              </label>
              <div className="space-y-2">
                {settings.apps.map(app => {
                  const defaultPath = resolveStructurePaths({ ...settings, structureConfig: { ...currentConfig, customAppPaths: undefined } })
                    .getAppRelativePath(app.folderName, app.id, app.role)
                  const currentPath = currentConfig.customAppPaths?.[app.id] || ''

                  return (
                    <div key={app.id} className="flex items-center gap-3 bg-surface-950 p-2 rounded-lg border border-surface-800 text-[13px] font-mono">
                      <span className="text-white font-bold w-40 truncate">{app.folderName}</span>
                      <span className="text-zinc-500">→</span>
                      <input
                        type="text"
                        value={currentPath}
                        onChange={(e) => handleAppPathOverride(app.id, e.target.value)}
                        placeholder={defaultPath}
                        className="flex-1 bg-surface-900 border border-surface-700 focus:border-zinc-400 rounded px-2 py-1 text-[13px] text-white font-mono"
                      />
                      {currentPath && (
                        <button
                          onClick={() => handleAppPathOverride(app.id, '')}
                          className="text-xs text-zinc-400 hover:text-white px-2 py-1 bg-surface-850 rounded"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
