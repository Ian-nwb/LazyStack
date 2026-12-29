import { SetStateAction, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CartApp, FolderStructureConfig, ProjectSettings, ProxyConfig, ScaffoldExtras, SelectedDatabase } from '../types'
import { getDefaultStructureConfig, normalizeStructureConfig } from '../data/structurePresets'
import { checkPlan, ensureDatabaseIds, type ProjectPlan } from '../planner/projectPlan'
import { joinPaths } from '../utils/pathValidation'
import { sanitizeScaffoldExtras } from '../utils/scaffoldExtras'
import { load, save } from './storage'

/** Everything the user edits: autosaved, and covered by undo and redo. */
export interface Stack {
  projectName: string
  parentDir: string
  apps: CartApp[]
  databases: SelectedDatabase[]
  proxy: ProxyConfig
  structureConfig: FolderStructureConfig
  useUnifiedWorkspace: boolean
  extras?: ScaffoldExtras
  plan?: ProjectPlan
}

const HISTORY_LIMIT = 100
/** Edits of the same field closer together than this become one undo step. */
const TYPING_MS = 800

export const emptyStack = (): Stack => ({
  projectName: '', parentDir: '', apps: [], databases: [],
  proxy: { type: 'nginx', httpPort: 80 },
  structureConfig: getDefaultStructureConfig(),
  useUnifiedWorkspace: true
})

export function toStack(settings: Partial<ProjectSettings>, current: Stack = emptyStack()): Stack {
  const plan = settings.plan !== undefined ? checkPlan(settings.plan) : current.plan
  const extras = settings.extras !== undefined ? sanitizeScaffoldExtras(settings.extras) : current.extras
  return {
    projectName: settings.projectName ?? current.projectName,
    parentDir: settings.parentDir || current.parentDir,
    apps: Array.isArray(settings.apps) ? settings.apps : current.apps,
    databases: Array.isArray(settings.databases) ? ensureDatabaseIds(settings.databases) : current.databases,
    proxy: settings.proxy || current.proxy,
    structureConfig: settings.structureConfig ? normalizeStructureConfig(settings.structureConfig) : current.structureConfig,
    useUnifiedWorkspace: typeof settings.useUnifiedWorkspace === 'boolean' ? settings.useUnifiedWorkspace : current.useUnifiedWorkspace,
    ...(extras ? { extras } : {}),
    ...(plan ? { plan } : {})
  }
}

const isStack = (value: any) => Boolean(value && Array.isArray(value.apps) && Array.isArray(value.databases) && value.proxy && value.structureConfig)

interface History { past: Stack[]; present: Stack; future: Stack[] }

export function useStack() {
  const [history, setHistory] = useState<History>(() => ({ past: [], present: toStack(load('draft', emptyStack(), isStack)), future: [] }))
  const lastEdit = useRef<{ key: string; at: number }>({ key: '', at: 0 })
  const stack = history.present

  useEffect(() => {
    const timer = setTimeout(() => save('draft', stack), 250)
    return () => clearTimeout(timer)
  }, [stack])

  /** `typing` names a field whose quick successive edits belong together, such as the project name. */
  const update = useCallback((change: (stack: Stack) => Stack, typing = '') => {
    const now = Date.now()
    const merge = Boolean(typing) && lastEdit.current.key === typing && now - lastEdit.current.at < TYPING_MS
    lastEdit.current = { key: typing, at: now }
    setHistory(current => {
      const next = change(current.present)
      if (next === current.present) return current
      // Quick clicks that add or remove things stay separate steps.
      const sameItems = next.apps.length === current.present.apps.length && next.databases.length === current.present.databases.length
      return { past: merge && sameItems ? current.past : [...current.past, current.present].slice(-HISTORY_LIMIT), present: next, future: [] }
    })
  }, [])

  const setters = useMemo(() => {
    const field = <K extends keyof Stack>(key: K, typing = '') => (value: SetStateAction<Stack[K]>) =>
      update(current => {
        const next = typeof value === 'function' ? (value as (previous: Stack[K]) => Stack[K])(current[key]) : value
        return Object.is(next, current[key]) ? current : { ...current, [key]: next }
      }, typing)
    return {
      setProjectName: field('projectName', 'projectName'),
      setParentDir: field('parentDir', 'parentDir'),
      // Text fields inside app and database rows go through these too.
      setApps: field('apps', 'apps'),
      setDatabases: field('databases', 'databases'),
      setProxy: field('proxy', 'proxy'),
      setStructureConfig: field('structureConfig', 'structureConfig'),
      setUseUnifiedWorkspace: field('useUnifiedWorkspace'),
      setExtras: field('extras'),
      setPlan: field('plan', 'plan')
    }
  }, [update])

  /** The folder suggested at start-up is not an edit, so it adds no undo step. */
  const setDefaultParentDir = useCallback((parentDir: string) => {
    setHistory(current => current.present.parentDir ? current : { ...current, present: { ...current.present, parentDir } })
  }, [])

  const undo = useCallback(() => setHistory(current => current.past.length
    ? { past: current.past.slice(0, -1), present: current.past[current.past.length - 1], future: [current.present, ...current.future] }
    : current), [])
  const redo = useCallback(() => setHistory(current => current.future.length
    ? { past: [...current.past, current.present], present: current.future[0], future: current.future.slice(1) }
    : current), [])

  const settings: ProjectSettings = useMemo(() => ({
    ...stack,
    targetDir: stack.parentDir.trim() && stack.projectName.trim() ? joinPaths(stack.parentDir, stack.projectName) : (stack.parentDir.trim() || stack.projectName.trim())
  }), [stack])

  return {
    stack, settings, ...setters, setDefaultParentDir,
    replace: useCallback((next: Stack) => update(() => next), [update]),
    undo, redo, canUndo: history.past.length > 0, canRedo: history.future.length > 0
  }
}
