import { useDeferredValue, useMemo, useState } from 'react'
import { ChevronRight, CircleHelp, Moon, Search, Sun, X } from 'lucide-react'
import { ENTRIES, SHELVES, find, type Entry, type Shelf } from '../catalog'
import { GUIDES } from '../data/guides'
import { Logo, short } from '../ui'

let lastQuery = ''
let lastShelf: Shelf | 'all' = 'all'

function Row({ entry }: { entry: Entry }) {
  return (
    <a className="row" href={entry.href}>
      <Logo id={entry.id} kind={entry.kind} size={26} />
      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{entry.name}</span><span className="block truncate text-sm text-zinc-400">{entry.sub}</span></span>
      {entry.rps ? <span className="shrink-0 text-right text-sm tabular-nums text-zinc-300">{short(entry.rps)}<span className="block text-xs text-zinc-400">req/s</span></span> : <ChevronRight size={18} className="shrink-0 text-zinc-500" aria-hidden />}
    </a>
  )
}

export function Library({ light, onTheme }: { light: boolean; onTheme: () => void }) {
  const [query, setQuery] = useState(lastQuery)
  const [shelf, setShelf] = useState<Shelf | 'all'>(lastShelf)
  const search = useDeferredValue(query)
  const groups = useMemo(() => {
    const found = find(search).filter(entry => shelf === 'all' || entry.shelf === shelf)
    if (search.trim()) return found.length ? [['', found] as const] : []
    return SHELVES.map(([id, label]) => [label, found.filter(entry => entry.shelf === id)] as const).filter(([, list]) => list.length)
  }, [search, shelf])
  const guides = search.trim() ? GUIDES.filter(guide => `${guide.title} ${guide.lead} ${guide.sections.map(section => section.h).join(' ')}`.toLowerCase().includes(search.trim().toLowerCase())) : []
  return (
    <div className="column">
      <header className="flex items-start justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold tracking-tight">LazyStack Pocket</h1><p className="mt-1 text-zinc-400">What each part does, how fast it is, and how to use it well.</p></div>
        <a className="btn btn-quiet btn-icon size-11 shrink-0" href="#/guide/pocket" aria-label="How it works"><CircleHelp size={20} /></a><button type="button" className="btn btn-quiet btn-icon size-11 shrink-0" onClick={onTheme} aria-label={light ? 'Use dark colours' : 'Use light colours'}>{light ? <Moon size={20} /> : <Sun size={20} />}</button>
      </header>
      <div className="sticky top-0 z-10 -mx-4 mt-4 bg-surface-950 px-4 pt-2 pb-1">
        <label className="relative block"><span className="sr-only">Search the library</span><Search size={18} className="pointer-events-none absolute left-3 top-3.5 text-zinc-400" aria-hidden />
          <input className="field w-full px-10" type="search" enterKeyHint="search" autoComplete="off" placeholder={`Search ${ENTRIES.length} entries`} value={query} onChange={event => { setQuery(event.target.value); lastQuery = event.target.value }} />
          {query && <button type="button" className="absolute right-0 top-0 grid size-11 place-items-center text-zinc-400" aria-label="Clear search" onClick={() => { setQuery(''); lastQuery = '' }}><X size={18} /></button>}
        </label>
        <div className="chips mt-2" role="group" aria-label="Show">
          {([['all', 'All'], ...SHELVES] as [Shelf | 'all', string][]).map(([id, label]) => <button key={id} type="button" className="chip" aria-pressed={shelf === id} onClick={() => { setShelf(id); lastShelf = id }}>{label}</button>)}
        </div>
      </div>
      {guides.length > 0 && <section className="mt-4"><h2 className="section-title">Guides</h2>{guides.map(guide => <a key={guide.id} className="row" href={`#/guide/${guide.id}`}><span className="min-w-0 flex-1"><span className="block font-semibold">{guide.title}</span><span className="block text-sm text-zinc-400">{guide.lead}</span></span><ChevronRight size={18} className="text-zinc-500" aria-hidden /></a>)}</section>}
      {groups.map(([label, list]) => <section key={label || 'found'} className="mt-6">{label && <h2 className="section-title mb-1">{label} <span className="font-normal text-zinc-400">{list.length}</span></h2>}{list.map(entry => <Row key={`${entry.kind}-${entry.id}`} entry={entry} />)}</section>)}
      {!groups.length && !guides.length && <div className="py-14 text-center"><p className="font-semibold">Nothing matches “{search}”</p><p className="mt-1 text-zinc-400">Try a language, such as Go, or a job, such as search.</p><button type="button" className="btn mt-4" onClick={() => { setQuery(''); setShelf('all'); lastQuery = ''; lastShelf = 'all' }}>Show everything</button></div>}
    </div>
  )
}
