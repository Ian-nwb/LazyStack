import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRight, File, Folder, FolderOpen, Search } from 'lucide-react'
import { CopyButton } from './ui'
import { useTr } from '../i18n'

interface Dir { path: string; name: string; dirs: Dir[]; files: string[]; count: number }

function buildTree(paths: string[]): Dir {
  const root: Dir = { path: '', name: '', dirs: [], files: [], count: 0 }
  const index = new Map([['', root]])
  for (const file of paths) {
    const parts = file.split('/')
    let parent = root
    parent.count++
    for (let depth = 1; depth < parts.length; depth++) {
      const path = parts.slice(0, depth).join('/')
      let dir = index.get(path)
      if (!dir) {
        dir = { path, name: parts[depth - 1], dirs: [], files: [], count: 0 }
        index.set(path, dir)
        parent.dirs.push(dir)
      }
      dir.count++
      parent = dir
    }
    parent.files.push(file)
  }
  const sort = (dir: Dir) => { dir.dirs.sort((a, b) => a.name.localeCompare(b.name)); dir.files.sort(); dir.dirs.forEach(sort) }
  sort(root)
  return root
}

const parentsOf = (file: string) => file.split('/').slice(0, -1).map((_, index, parts) => parts.slice(0, index + 1).join('/'))

/** The generator's own output: a folder tree beside the full text of the chosen file. */
export const FileBrowser: React.FC<{
  files: Record<string, string>
  initial?: string
  shortcuts?: Array<{ label: string; path: string }>
}> = ({ files, initial, shortcuts = [] }) => {
  const tr = useTr()
  const paths = useMemo(() => Object.keys(files), [files])
  const tree = useMemo(() => buildTree(paths), [paths])
  const first = initial && initial in files ? initial : paths.find(path => /(^|\/)README\.md$/.test(path)) || paths[0] || ''
  const [selected, setSelected] = useState(first)
  const [open, setOpen] = useState<Set<string>>(() => new Set(parentsOf(first)))
  const [query, setQuery] = useState('')
  const search = useDeferredValue(query.trim().toLowerCase())
  const viewer = useRef<HTMLDivElement>(null)

  // A changed stack can remove or rename the file that was open.
  const current = selected in files ? selected : first
  const content = files[current] ?? ''
  const lines = useMemo(() => content.replace(/\n$/, '').split('\n'), [content])

  const show = (path: string) => {
    setSelected(path)
    setOpen(previous => new Set([...previous, ...parentsOf(path)]))
  }
  useEffect(() => { viewer.current?.scrollTo(0, 0) }, [current])

  const matches = useMemo(() => {
    if (!search) return null
    const named = paths.filter(path => path.toLowerCase().includes(search))
    const inside = search.length < 3 ? [] : paths.filter(path => !named.includes(path) && files[path].toLowerCase().includes(search))
    return { named, inside }
  }, [search, paths, files])

  const fileButton = (path: string, depth: number, label = path.split('/').pop()!) => (
    <button
      key={path}
      type="button"
      onClick={() => show(path)}
      aria-current={path === current ? 'true' : undefined}
      title={path}
      style={{ paddingLeft: 12 + depth * 14 + 18 }}
      className={`w-full flex items-center gap-2 py-1 pr-3 text-left text-[13px] font-mono ${path === current ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:bg-surface-850 hover:text-white'}`}
    >
      <File className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  )

  const renderDir = (dir: Dir, depth: number): React.ReactNode => {
    const isOpen = open.has(dir.path)
    return (
      <div key={dir.path}>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setOpen(previous => { const next = new Set(previous); if (!next.delete(dir.path)) next.add(dir.path); return next })}
          style={{ paddingLeft: 12 + depth * 14 }}
          className="w-full flex items-center gap-1.5 py-1 pr-3 text-left text-[13px] font-mono text-zinc-200 hover:bg-surface-850"
        >
          <ChevronRight className={`w-3 h-3 shrink-0 text-zinc-500 ${isOpen ? 'rotate-90' : ''}`} />
          {isOpen ? <FolderOpen className="w-3.5 h-3.5 shrink-0" /> : <Folder className="w-3.5 h-3.5 shrink-0" />}
          <span className="truncate flex-1">{dir.name}</span>
          <span className="text-xs text-zinc-500 tabular-nums">{dir.count}</span>
        </button>
        {isOpen && <>{dir.dirs.map(child => renderDir(child, depth + 1))}{dir.files.map(file => fileButton(file, depth + 1))}</>}
      </div>
    )
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {shortcuts.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3" aria-label={tr('Jump to')}>
          {shortcuts.filter(item => item.path in files).map(item => (
            <button key={item.label} type="button" onClick={() => show(item.path)} className={`px-3 py-1 rounded-md text-[13px] font-medium border ${current === item.path ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'border-surface-700 text-zinc-300 hover:bg-surface-800 hover:text-white'}`}>
              {item.label}
            </button>
          ))}
        </div>
      )}
      <div className="flex-1 min-h-0 grid grid-cols-[minmax(14rem,20rem)_minmax(0,1fr)] rounded-lg border border-surface-700 overflow-hidden">
        <div className="min-h-0 flex flex-col border-r border-surface-700 bg-surface-900">
          <label className="relative block p-2 border-b border-surface-700">
            <Search className="w-4 h-4 text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={tr('Search names and contents')} aria-label={tr('Search names and contents')} className="field w-full pl-8" />
          </label>
          <nav className="flex-1 overflow-auto py-2" aria-label={tr('Files')}>
            {matches ? (
              matches.named.length + matches.inside.length === 0
                ? <p className="px-4 py-2 text-[13px] text-zinc-400">{tr('No file matches.')}</p>
                : <>
                    {matches.named.map(path => fileButton(path, -1, path))}
                    {matches.inside.length > 0 && <p className="px-4 pt-3 pb-1 text-xs font-semibold text-zinc-400">{tr('Found inside')}</p>}
                    {matches.inside.map(path => fileButton(path, -1, path))}
                  </>
            ) : <>{tree.dirs.map(dir => renderDir(dir, 0))}{tree.files.map(file => fileButton(file, 0))}</>}
          </nav>
        </div>
        <div className="min-h-0 min-w-0 flex flex-col bg-surface-950">
          <div className="flex items-center justify-between gap-3 px-4 py-2 border-b border-surface-700">
            <span className="font-mono text-[13px] text-zinc-200 truncate" title={current}>{current}</span>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs text-zinc-500 tabular-nums">{lines.length} {tr('lines')}</span>
              <CopyButton key={current} text={content} label={tr('Copy')} className="btn btn-quiet" />
            </div>
          </div>
          <div ref={viewer} tabIndex={0} role="region" aria-label={current} className="flex-1 overflow-auto font-mono text-[13px] leading-[1.6]">
            <div className="grid grid-cols-[auto_1fr] w-max min-w-full py-3">
              <pre aria-hidden="true" className="px-4 text-right text-zinc-600 select-none">{lines.map((_, index) => index + 1).join('\n')}</pre>
              <pre className="pr-6 text-zinc-200">{content.replace(/\n$/, '')}</pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
