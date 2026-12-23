import React, { useEffect, useRef, useState } from 'react'
import { ArrowUpCircle, Folder, Languages, Moon, MoreHorizontal, Redo2, Search, Sun, Undo2 } from 'lucide-react'
import { LazyStackMark } from './LazyStackMark'
import { validateFolderName, validatePath } from '../utils/pathValidation'
import { pickFolder } from '../utils/host'
import { localizeValidation, useI18n, useTr } from '../i18n'

interface UpdateInfo { current: string; latest?: string; url?: string; updateAvailable: boolean }

/** Asks GitHub Releases (via the main process, or the dev server) whether a newer LazyStack exists. */
function useUpdateCheck(): UpdateInfo | null {
  const [info, setInfo] = useState<UpdateInfo | null>(null)
  useEffect(() => {
    let cancelled = false
    const check = window.electronAPI?.checkForUpdate
      ? window.electronAPI.checkForUpdate()
      : fetch('/api/check-update').then(res => (res.ok ? res.json() : null))
    check.then(result => { if (!cancelled && result) setInfo(result) }).catch(() => {})
    return () => { cancelled = true }
  }, [])
  return info
}

export interface MenuAction { label: string; onSelect: () => void; disabled?: boolean; separated?: boolean }

const Menu: React.FC<{ actions: MenuAction[] }> = ({ actions }) => {
  const tr = useTr()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const items = () => [...root.current!.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')]
  useEffect(() => {
    if (!open) return
    items()[0]?.focus()
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!open) return
    const list = items()
    const at = list.indexOf(document.activeElement as HTMLButtonElement)
    if (event.key === 'Escape') { setOpen(false); button.current?.focus() }
    else if (event.key === 'Tab') setOpen(false)
    else if (event.key === 'ArrowDown') { event.preventDefault(); list[(at + 1) % list.length]?.focus() }
    else if (event.key === 'ArrowUp') { event.preventDefault(); list[(at - 1 + list.length) % list.length]?.focus() }
  }
  return (
    <div ref={root} className="relative" onKeyDown={onKeyDown}>
      <button ref={button} type="button" className="btn btn-quiet btn-icon" aria-haspopup="menu" aria-expanded={open} aria-label={tr('More actions')} title={tr('More actions')} onClick={() => setOpen(value => !value)}>
        <MoreHorizontal className="w-4 h-4" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1 z-40 w-64 rounded-lg border border-surface-650 bg-surface-900 py-1.5 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.6)]">
          {actions.map(action => (
            <button key={action.label} type="button" role="menuitem" disabled={action.disabled} onClick={() => { setOpen(false); action.onSelect() }}
              className={`w-full px-4 py-2 text-left text-sm text-zinc-200 hover:bg-surface-800 hover:text-white focus-visible:-outline-offset-2 disabled:text-zinc-600 disabled:hover:bg-transparent ${action.separated ? 'mt-1.5 border-t border-surface-700' : ''}`}>
              {tr(action.label)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export const TopBar: React.FC<{
  projectName: string
  setProjectName: (name: string) => void
  parentDir: string
  setParentDir: (dir: string) => void
  targetDir: string
  /** An opened project keeps the folder it was opened from. */
  locked: boolean
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onSearch: () => void
  actions: MenuAction[]
  theme: 'dark' | 'light'
  onToggleTheme: () => void
}> = ({ projectName, setProjectName, parentDir, setParentDir, targetDir, locked, canUndo, canRedo, onUndo, onRedo, onSearch, actions, theme, onToggleTheme }) => {
  const { t, lang, toggleLang } = useI18n()
  const tr = useTr()
  const update = useUpdateCheck()
  const [folder, setFolder] = useState<{ exists: boolean; empty: boolean; fileCount?: number; writable: boolean; error?: string } | null>(null)
  const name = validateFolderName(projectName, 'project')
  const parent = validatePath(parentDir)
  const nameInvalid = Boolean(projectName) && !name.valid
  const ready = name.valid && parent.valid

  useEffect(() => {
    setFolder(null)
    if (!ready || locked || !window.electronAPI) return
    let cancelled = false
    const timer = setTimeout(() => window.electronAPI!.checkDirectory(targetDir).then(result => { if (!cancelled) setFolder(result) }).catch(() => {}), 250)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [targetDir, ready, locked])

  const browse = async () => {
    const selected = await pickFolder(parentDir).catch(() => null)
    if (selected) setParentDir(selected)
  }

  const note = nameInvalid ? { bad: true, text: localizeValidation(name.error, lang) }
    : parentDir.trim() && !parent.valid ? { bad: true, text: localizeValidation(parent.error, lang) }
    : folder && !folder.writable ? { bad: true, text: folder.error || t.readOnly }
    : folder?.exists && !folder.empty && !locked ? { bad: false, text: tr(`This folder already has ${folder.fileCount || 0} items`) }
    : null

  return (
    <header className="shrink-0 flex items-center gap-3 h-14 px-4 border-b border-surface-700 bg-surface-900">
      <div className="flex items-center gap-2.5 shrink-0 w-44">
        <LazyStackMark className="w-6 h-6" />
        <span className="text-[15px] font-bold">LazyStack</span>
      </div>
      <input value={projectName} onChange={event => setProjectName(event.target.value)} readOnly={locked} placeholder={tr('project-name')} aria-label={t.projectName} aria-invalid={nameInvalid} spellCheck={false} className="field w-44 font-mono font-semibold shrink" />
      <div className="relative flex-1 min-w-24 max-w-md">
        <button type="button" onClick={browse} disabled={locked} aria-label={t.browse} title={t.browse} className="absolute left-0 top-0 h-full px-2.5 text-zinc-400 hover:text-white disabled:opacity-60"><Folder className="w-4 h-4" /></button>
        <input value={parentDir} onChange={event => setParentDir(event.target.value)} readOnly={locked} placeholder={t.parentDirPlaceholder} aria-label={t.parentDir} aria-invalid={Boolean(parentDir.trim()) && !parent.valid} title={targetDir} spellCheck={false} className="field w-full pl-9 font-mono text-zinc-300" />
      </div>
      {note && <span className={`hidden xl:block min-w-0 truncate text-[13px] ${note.bad ? 'text-rose-300' : 'text-amber-300'}`} title={note.text}>{note.text}</span>}
      <div className="ml-auto flex items-center gap-1 shrink-0">
        {update?.updateAvailable && update.url && (
          <button type="button" className="btn text-emerald-300" title={t.updateTitle(update.current, update.latest || '')} onClick={() => window.electronAPI ? window.electronAPI.openReleasePage(update.url!) : window.open(update.url, '_blank', 'noopener')}>
            <ArrowUpCircle className="w-4 h-4" /> {t.updateAvailable(update.latest || '')}
          </button>
        )}
        <button type="button" className="btn btn-quiet btn-icon" disabled={!canUndo} onClick={onUndo} aria-label={tr('Undo')} title={`${tr('Undo')} (Ctrl+Z)`}><Undo2 className="w-4 h-4" /></button>
        <button type="button" className="btn btn-quiet btn-icon" disabled={!canRedo} onClick={onRedo} aria-label={tr('Redo')} title={`${tr('Redo')} (Ctrl+Shift+Z)`}><Redo2 className="w-4 h-4" /></button>
        <button type="button" className="btn mx-1" onClick={onSearch}><Search className="w-4 h-4" /> <span className="hidden lg:inline">{tr('Search')}</span> <kbd className="kbd">Ctrl K</kbd></button>
        <button type="button" className="btn btn-quiet" onClick={toggleLang} title={lang === 'zh' ? 'Switch to English' : '切换到中文'}><Languages className="w-4 h-4" /> {lang === 'zh' ? '中文' : 'EN'}</button>
        <button type="button" className="btn btn-quiet btn-icon" onClick={onToggleTheme} aria-label={theme === 'dark' ? t.switchToLight : t.switchToDark} title={theme === 'dark' ? t.switchToLight : t.switchToDark}>{theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}</button>
        <Menu actions={actions} />
      </div>
    </header>
  )
}
