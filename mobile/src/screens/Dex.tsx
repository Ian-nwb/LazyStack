import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Minus } from 'lucide-react'
import type { Entry } from '../catalog'
import { age, family, month, numberOf, ordinal, rank, releaseOf, stats, storyOf, turn, types } from '../dex'
import { BENCH } from '../../../src/planner/engine'
import { BasisTag, Logo, short } from '../ui'

export type DexTab = 'about' | 'stats' | 'tips' | 'start'
const TABS: Array<[DexTab, string]> = [['about', 'About'], ['stats', 'Stats'], ['tips', 'Tips'], ['start', 'Start']]
/** Turning the page keeps the tab, so entries are easy to compare. */
let lastTab: DexTab = 'about'
export function useDexTab(): [DexTab, (tab: DexTab) => void] {
  const [tab, set] = useState(lastTab)
  return [tab, next => { lastTab = next; set(next) }]
}
export const DexTabs = ({ tab, onTab }: { tab: DexTab; onTab: (tab: DexTab) => void }) => <div className="sticky top-0 z-10 -mx-4 mt-5 bg-surface-950 px-4 py-2"><div className="segments" role="group" aria-label="Show">{TABS.map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => onTab(id)}>{label}</button>)}</div></div>

export function DexTitle({ id, kind, name }: { id: string; kind: 'tech' | 'db' | 'proxy'; name: string }) {
  return <header>
    <div className="flex items-center gap-4"><span className="grid size-[4.5rem] shrink-0 place-items-center rounded-2xl border border-surface-700 bg-surface-900"><Logo id={id} kind={kind} size={44} /></span><div className="min-w-0"><p className="text-sm font-semibold text-zinc-400 tabular-nums">{numberOf(id)}</p><h1 className="text-2xl leading-tight font-extrabold tracking-tight text-zinc-100">{name}</h1></div></div>
    <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Type">{types(id).map(type => <li key={type} className="tag">{type}</li>)}</ul>
  </header>
}

const Link = ({ entry }: { entry: Entry }) => <a className="part" href={entry.href}><Logo id={entry.id} kind={entry.kind} size={20} /><span className="min-w-0 truncate">{entry.name}</span></a>
const Family = ({ title, list }: { title: string; list: Entry[] }) => <><h3 className="mt-4 font-semibold text-zinc-100">{title}</h3><div className="mt-2 flex flex-wrap gap-2">{list.map(entry => <Link key={entry.id} entry={entry} />)}</div></>

/** Who made it and when, its story, and what it is good and bad at. */
export function About({ id }: { id: string }) {
  const story = storyOf(id)
  const release = releaseOf(id)
  const { from, to } = family(id)
  const [all, setAll] = useState(false)
  if (!story) return null
  const old = age(id)
  return <>
    <dl className="rows mt-2">
      <div><dt>Since</dt><dd className="tabular-nums">{story.since}{old > 0 ? `, ${old} year${old === 1 ? '' : 's'}` : ', new this year'}</dd></div>
      <div><dt>Made by</dt><dd>{story.by}</dd></div>
      {release && <div><dt>Newest</dt><dd className="tabular-nums">{release.of ? `${release.of} ` : ''}{release.v}<span className="block text-sm text-zinc-400">{month(release.at)}</span></dd></div>}
      {release?.licence && <div><dt>Licence</dt><dd>{release.licence}</dd></div>}
    </dl>
    <section><h2>History</h2><p>{story.text}</p>
      <ol className="moments mt-4">{story.moments.map(([year, what]) => <li key={year + what}><b className="tabular-nums text-zinc-100">{year}</b><span>{what}</span></li>)}</ol>
    </section>
    <section><h2>Strong at</h2><ul className="traits">{story.strong.map(text => <li key={text}><Check size={18} className="text-zinc-100" aria-hidden />{text}</li>)}</ul></section>
    <section><h2>Weak at</h2><ul className="traits">{story.weak.map(text => <li key={text}><Minus size={18} className="text-zinc-500" aria-hidden />{text}</li>)}</ul></section>
    {(from.length > 0 || to.length > 0) && <section><h2>Family</h2>
      {from.length > 0 && <Family title="Builds on, or learnt from" list={from} />}
      {to.length > 0 && <><Family title="Came after it" list={all ? to : to.slice(0, 8)} />{to.length > 8 && !all && <button type="button" className="btn mt-2" onClick={() => setAll(true)}>All {to.length}</button>}</>}
    </section>}
  </>
}

/** Bars from 0 to 100, then its place among everything measured. */
export function Stats({ id }: { id: string }) {
  const place = rank(id)
  return <>
    <ul className="mt-2 grid gap-3">{stats(id).map(stat => <li key={stat.name} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5"><span className="font-semibold text-zinc-100">{stat.name}</span><span className="flex items-center gap-2 text-sm tabular-nums text-zinc-300">{stat.text}{stat.basis === 'measured' && <BasisTag basis="measured" />}</span><span className="col-span-2 h-2.5 overflow-hidden rounded-full bg-surface-750" role="img" aria-label={`${stat.value} of 100`}><i className="block h-full rounded-full bg-zinc-300" style={{ width: `${stat.value}%` }} /></span></li>)}</ul>
    <p className="mt-3 text-sm text-zinc-400">Longer is better. Bars without a mark are typical values and judgements, good for comparing and not for promises.</p>
    {place && <section><h2>Ranking</h2>
      <p><b className="text-zinc-100">{ordinal(place.at)} of {place.of}</b> measured, for a small JSON answer.{place.ofLanguage > 1 && <> In {place.language} it is <b className="text-zinc-100">{ordinal(place.atLanguage)} of {place.ofLanguage}</b>.</>}</p>
      <div className="mt-2">{([['Just ahead', place.faster], ['Just behind', place.slower]] as const).map(([label, entry]) => entry && <a key={label} className="row" href={entry.href}><Logo id={entry.id} kind="tech" size={24} /><span className="min-w-0 flex-1"><span className="block text-sm text-zinc-400">{label}</span><span className="block truncate font-semibold text-zinc-100">{entry.name}</span></span><span className="shrink-0 text-sm tabular-nums">{short(BENCH[entry.id].json)}/s</span></a>)}</div>
    </section>}
  </>
}

/** The entries before and after this one. */
export function PageTurner({ id }: { id: string }) {
  const [before, after] = turn(id)
  return <nav className="mt-10 grid grid-cols-2 gap-3 border-t border-surface-750 pt-4" aria-label="Other entries">
    <a className="turn" href={before.href}><span className="flex items-center gap-1 text-sm text-zinc-400 tabular-nums"><ArrowLeft size={15} aria-hidden />{numberOf(before.id)}</span><span className="truncate font-semibold text-zinc-100">{before.name}</span></a>
    <a className="turn items-end text-right" href={after.href}><span className="flex items-center gap-1 text-sm text-zinc-400 tabular-nums">{numberOf(after.id)}<ArrowRight size={15} aria-hidden /></span><span className="max-w-full truncate font-semibold text-zinc-100">{after.name}</span></a>
  </nav>
}
