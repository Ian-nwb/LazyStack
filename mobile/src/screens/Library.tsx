import { useDeferredValue, useMemo, useState } from 'react'
import { ChevronRight, CircleHelp, Moon, Search, Sun, X } from 'lucide-react'
import { ENTRIES, SHELVES, find, type Entry, type Shelf } from '../catalog'
import { GUIDES } from '../data/guides'
import { NUMBERED, numberOf, storyOf } from '../dex'
import { Logo, short } from '../ui'

type Order = 'kind' | 'number' | 'new' | 'old' | 'fast'
const ORDERS: Array<[Order, string]> = [['kind', 'By kind'], ['number', 'By number'], ['new', 'Newest first'], ['old', 'Oldest first'], ['fast', 'Fastest first']]
let lastQuery = ''
let lastShelf: Shelf | 'all' = 'all'
let lastOrder: Order = 'kind'
/** The same entries under other headings. Layouts and tests have no number and no history, so only the first order shows them. */
function grouped(found: Entry[], order: Order): Array<readonly [string, Entry[]]> {
  if (order === 'kind') return SHELVES.map(([id, label]) => [label, found.filter(entry => entry.shelf === id)] as const).filter(([, list]) => list.length)
  const list = NUMBERED.filter(entry => found.includes(entry))
  if (order === 'number') return [['', list]]
  if (order === 'fast') return [['', list.filter(entry => entry.rps).sort((a, b) => b.rps! - a.rps!)]]
  const years = new Map<number, Entry[]>()
  for (const entry of list) { const year = storyOf(entry.id)!.since; years.set(year, [...(years.get(year) ?? []), entry]) }
  return [...years].sort(([a], [b]) => (order === 'new' ? b - a : a - b)).map(([year, items]) => [String(year), items] as const)
}

function Row({ entry, order, place }: { entry: Entry; order: Order; place: number }) {
  return (
    <a className="row" href={entry.href}>
      {order === 'number' && <span className="w-8 shrink-0 text-sm text-zinc-400 tabular-nums">{numberOf(entry.id).slice(4)}</span>}{order === 'fast' && <span className="w-6 shrink-0 text-sm text-zinc-400 tabular-nums">{place}</span>}
      <Logo id={entry.id} kind={entry.kind} size={26} />
      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{entry.name}</span><span className="block truncate text-sm text-zinc-400">{entry.sub}{order !== 'new' && order !== 'old' && storyOf(entry.id) ? `, ${storyOf(entry.id)!.since}` : ''}</span></span>
      {entry.rps ? <span className="shrink-0 text-right text-sm tabular-nums text-zinc-300">{short(entry.rps)}<span className="block text-xs text-zinc-400">req/s</span></span> : <ChevronRight size={18} className="shrink-0 text-zinc-500" aria-hidden />}
    </a>
  )
}

export function Library({ light, onTheme }: { light: boolean; onTheme: () => void }) {
  const [query, setQuery] = useState(lastQuery)
  const [shelf, setShelf] = useState<Shelf | 'all'>(lastShelf)
  const [order, setOrder] = useState(lastOrder)
  const search = useDeferredValue(query)
  const groups = useMemo(() => {
    const found = find(search).filter(entry => shelf === 'all' || entry.shelf === shelf)
    if (search.trim() && order === 'kind') return found.length ? [['', found] as const] : []
    return grouped(found, order).filter(([, list]) => list.length)
  }, [search, shelf, order])
  const guides = search.trim() ? GUIDES.filter(guide => `${guide.title} ${guide.lead} ${guide.sections.map(section => section.h).join(' ')}`.toLowerCase().includes(search.trim().toLowerCase())) : []
  return (
    <div className="column">
      <header className="flex items-start justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold tracking-tight">LazyStack Pocket</h1><p className="mt-1 text-zinc-400">What each part does, where it comes from, how fast it is, and how to use it well.</p></div>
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
      <label className="mt-3 flex items-center justify-between gap-3 text-sm text-zinc-400"><span>{groups.reduce((sum, [, list]) => sum + list.length, 0)} entries</span><select className="field" aria-label="Order" value={order} onChange={event => { lastOrder = event.target.value as Order; setOrder(lastOrder) }}>{ORDERS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      {guides.length > 0 && <section className="mt-4"><h2 className="section-title">Guides</h2>{guides.map(guide => <a key={guide.id} className="row" href={`#/guide/${guide.id}`}><span className="min-w-0 flex-1"><span className="block font-semibold">{guide.title}</span><span className="block text-sm text-zinc-400">{guide.lead}</span></span><ChevronRight size={18} className="text-zinc-500" aria-hidden /></a>)}</section>}
      {groups.map(([label, list]) => <section key={label || 'found'} className={label ? 'mt-6' : 'mt-2'}>{label && <h2 className="section-title mb-1">{label} <span className="font-normal text-zinc-400">{list.length}</span></h2>}{list.map((entry, i) => <Row key={`${entry.kind}-${entry.id}`} entry={entry} order={order} place={i + 1} />)}</section>)}
      {!groups.length && !guides.length && <div className="py-14 text-center"><p className="font-semibold">Nothing matches “{search}”</p><p className="mt-1 text-zinc-400">Try a language, such as Go, or a job, such as search.</p><button type="button" className="btn mt-4" onClick={() => { setQuery(''); setShelf('all'); setOrder('kind'); lastQuery = ''; lastShelf = 'all'; lastOrder = 'kind' }}>Show everything</button></div>}
    </div>
  )
}
