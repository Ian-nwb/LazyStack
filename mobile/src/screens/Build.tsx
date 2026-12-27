import React, { useDeferredValue, useMemo, useRef, useState } from 'react'
import { Check, ChevronRight, CircleHelp, Download, Eraser, FolderOpen, LayoutGrid, Link2, MapPin, Plus, Share2, Trash2, TriangleAlert, Undo2 } from 'lucide-react'
import { ENTRIES, find } from '../catalog'
import { Canvas, type CanvasHandle } from '../builder/Canvas'
import { blueprint, compose, diagram, loadTest, markdown } from '../builder/export'
import { TEMPLATES, addPart, arrange, clearAll, commit, deleteStack, emptyStack, endMerge, isClear, keepPlan, openCode, partCount, patchEdge, patchNode, removeEdge, removeNode, savedStacks, saveStack, say, shareCode, suggestName, undo, useBuilder, type Part } from '../builder/store'
import { DEFAULT_JOB_MS, DEFAULT_WORK_MS, crowds, findHost, hostOf, isManaged, isServerless, nodeName, placeOf, roleOf, runtimeOf, shortName, slotLimit, solve, type Result, type Stack, type StackNode } from '../../../src/planner/engine'
import { canShare, saveFile, shareText } from '../phone'
import { HOST_KINDS } from '../../../src/planner/data/hosts'
import { cityOf } from '../../../src/planner/data/places'
import { nativeApp, serviceOf } from '../../../src/planner/data/planning'
import { talkName } from '../../../src/planner/data/protocols'
import { SERVICES, SERVICE_GROUPS, type ServiceGroup } from '../../../src/planner/data/services'
import { journey, outside } from '../../../src/planner/journey'
import { effects } from '../../../src/planner/outlook'
import { BasisTag, Code, Field, HostLogo, Logo, NumberField, Range, Sheet, Stepper, percent, rate, short, time } from '../ui'
import { AROUND, EnvSheet, Links, NetSheet, UsersSheet, openUsersAt } from './Around'
import { ResultsSheet, TrafficInput, type Tab } from './Plan'
import { ServiceSheet } from './Service'
import { HostSheet, PlaceSelect } from './Where'

const POPULAR: Part[] = [['tech', 'ts-express'], ['db', 'postgres'], ['db', 'redis'], ['proxy', 'nginx'], ['tech', 'react-vite'], ['tech', 'python-fastapi'], ['tech', 'vanilla-go'], ['tech', 'fullstack-nextjs'], ['db', 'rabbitmq'], ['db', 'kafka'], ['tech', 'java-springboot'], ['db', 'mongodb'], ['tech', 'rust-axum'], ['tech', 'fullstack-laravel'], ['db', 'mysql'], ['proxy', 'caddy']].map(([kind, ref]) => ({ kind, ref }) as Part)
const PARTS = ENTRIES.filter(entry => entry.kind === 'tech' || entry.kind === 'db' || entry.kind === 'proxy')
const partLabel = (part: Part) => shortName({ ...part, id: '', x: 0, y: 0, copies: 1, cores: 1 })
/** A first look at what can stand around a stack. */
const NEARBY: Part[] = [['net', '4g'], ['net', 'wifi'], ['net', 'mix'], ['env', 'sale'], ['env', 'attack'], ['env', 'power']].map(([kind, ref]) => ({ kind, ref }) as Part)
const USUAL: Part[] = ['cloudflare-cdn', 'cloudfront', 'aws-alb', 's3', 'firebase-auth', 'resend', 'fcm', 'sentry'].map(ref => ({ kind: 'svc', ref }))
const OFFERED = (Object.keys(SERVICE_GROUPS) as ServiceGroup[]).map(group => ({ ...SERVICE_GROUPS[group], kind: 'svc' as const, items: SERVICES.filter(service => service.group === group) }))

type Panel = { is: 'node' | 'edge'; id: string } | { is: 'results'; tab: Tab } | { is: 'host'; id?: string; setups?: boolean; back?: Panel } | { is: 'parts' | 'stacks' | 'share' } | null

export function Build() {
  const { stack, past, notice, back } = useBuilder()
  const [panel, setPanel] = useState<Panel>(null)
  const [linking, setLinking] = useState<string | null>(null)
  const canvas = useRef<CanvasHandle>(null)
  const calm = useDeferredValue(stack)
  const result = useMemo(() => solve(calm), [calm])
  const around = useMemo(() => new Map(effects(calm, result).map(item => [item.id, item])), [calm, result])
  const way = useMemo(() => (result.connected && !result.overloaded ? outside(journey(calm, result)) : 0), [calm, result])
  const close = () => { endMerge(); setPanel(null) }
  const bottleneck = stack.nodes.find(node => node.id === result.bottleneck)
  const node = panel?.is === 'node' ? stack.nodes.find(item => item.id === panel.id) : undefined
  const edge = panel?.is === 'edge' ? stack.edges.find(item => item.id === panel.id) : undefined
  const host = findHost(stack, stack.scenario.host)
  const city = cityOf(stack.scenario.place)
  const open = (id: string) => setPanel({ is: 'node', id })
  const linkFrom = linking ? stack.nodes.find(item => item.id === linking) : undefined
  const clearable = useMemo(() => !isClear(stack), [stack])
  return (
    <div className="builder">
      <header className="flex items-center gap-1 border-b border-surface-700 bg-surface-900 px-2 pt-[env(safe-area-inset-top)]">
        <h1 className="flex-1 pl-2 text-lg font-extrabold">Build</h1>
        <button type="button" className="btn btn-quiet btn-icon size-11" aria-label="Undo" disabled={!past.length} onClick={() => { undo(); setLinking(null) }}><Undo2 size={20} /></button>
        <button type="button" className="btn btn-quiet btn-icon size-11" aria-label="Arrange the parts" onClick={() => { commit(arrange(stack)); requestAnimationFrame(() => canvas.current?.fit()) }}><LayoutGrid size={20} /></button>
        <button type="button" className="btn btn-quiet btn-icon size-11" aria-label="Templates and saved stacks" onClick={() => setPanel({ is: 'stacks' })}><FolderOpen size={20} /></button>
        <a className="btn btn-quiet btn-icon size-11" href="#/guide/pocket" aria-label="How it works"><CircleHelp size={20} /></a>
        <button type="button" className="btn btn-quiet min-h-11 px-3" aria-label="Share" onClick={() => setPanel({ is: 'share' })}><Share2 size={18} /><span className="max-[379px]:hidden">Share</span></button>
      </header>
      <div className="stage">
        <div className="absolute inset-0 grid"><Canvas ref={canvas} stack={stack} result={result} around={around} corner={clearable} linking={linking} onLinking={setLinking} onOpen={open} onEdge={id => setPanel({ is: 'edge', id })} /></div>
        {!partCount(stack) && stack.nodes.length < 4 && <div className="stage-hint absolute inset-x-0 bottom-6 px-8 text-center"><p className="font-semibold">Add your first part to begin</p><p className="mt-1 text-sm text-zinc-400">Each one finds its place and its links. Drag it anywhere after that.</p><button type="button" className="btn mt-3" onClick={() => setPanel({ is: 'stacks' })}>Start from a template</button></div>}
        {clearable && !notice && !linkFrom && <button type="button" className="clear-all btn absolute top-2 right-2 px-3" onClick={() => { endMerge(); setLinking(null); clearAll() }}><Eraser size={17} />Clear all</button>}
        {(notice || linkFrom) && <div role="status" className="absolute inset-x-3 top-3 flex items-center gap-2 rounded-lg border border-surface-650 bg-surface-800 py-1 pr-1 pl-3 text-sm">{back ? <Check size={16} className="shrink-0" aria-hidden /> : <Link2 size={16} className="shrink-0" aria-hidden />}<span className="flex-1 py-2">{notice || `Tap the part that ${nodeName(linkFrom!)} should call.`}</span>{back && notice && <button type="button" className="btn px-3" onClick={undo}><Undo2 size={16} />Undo</button>}<button type="button" className="btn btn-quiet px-3" onClick={() => { say(''); setLinking(null) }}>{notice ? 'OK' : 'Cancel'}</button></div>}
      </div>
      <div className="stage-foot border-t border-surface-700 bg-surface-900">
        <div className="flex gap-2 px-4 pt-3 pb-1">
          <button type="button" className="btn btn-primary min-h-11 shrink-0" onClick={() => setPanel({ is: 'parts' })}><Plus size={18} />Add part</button>
          <button type="button" className="btn min-h-11 min-w-0 flex-1 justify-start" aria-label={`Where it runs: ${host ? `${host.name}, ${city || HOST_KINDS[host.kind].short}` : 'not chosen'}`} onClick={() => setPanel({ is: 'host' })}><HostLogo host={host} size={20} /><span className="min-w-0 flex-1 text-left leading-tight"><span className="block truncate">{host?.name ?? 'Where will it run?'}</span>{city && <span className="flex items-center gap-1 text-xs font-normal text-zinc-400"><MapPin size={12} aria-hidden /><span className="truncate">{city}</span></span>}</span></button>
        </div>
        <section className="grid gap-1 px-4 pt-1 pb-3" aria-label="Estimate">
          <TrafficInput stack={stack} />
          <button type="button" className="flex items-center gap-3 rounded-lg text-left" onClick={() => setPanel({ is: 'results', tab: 'speed' })}>
            {result.connected ? <span className="grid min-w-0 flex-1 grid-cols-[1.15fr_1fr_1fr_1fr] gap-2">
              <Stat label="Can carry" value={rate(result.capacity)} bad={result.overloaded} />{(['p50', 'p95', 'p99'] as const).map(key => <Stat key={key} label={key} value={time(result[key])} bad={result.overloaded} />)}
              <span className="col-span-4 flex items-center gap-1.5 truncate text-sm text-zinc-400">{result.overloaded && <TriangleAlert size={15} className="shrink-0 text-rose-400" aria-hidden />}<span className="truncate">{result.overloaded ? `Too much traffic for ${nodeName(stack.nodes.filter(item => (result.nodes[item.id]?.load ?? 0) >= 1).sort((a, b) => result.nodes[b.id].load - result.nodes[a.id].load)[0] ?? stack.nodes[0])}` : way > result.ms / 2 ? `${time(way)} of ${time(result.ms)} is the way there and back` : bottleneck ? `${nodeName(bottleneck)} is the first to fill up` : ''}</span></span>
            </span> : <span className="flex-1 py-2 text-sm text-zinc-400">Add a backend and link it to the users to see what your stack can carry.</span>}
            <ChevronRight size={20} className="shrink-0 text-zinc-400" aria-label="Details" />
          </button>
        </section>
      </div>
      {node?.kind === 'users' && <UsersSheet key={node.id} node={node} stack={stack} calm={calm} result={result} onHost={() => setPanel({ is: 'host', back: panel! })} onOpen={open} onClose={close} />}
      {node?.kind === 'net' && <NetSheet key={node.id} node={node} stack={stack} calm={calm} result={result} onClose={close} />}
      {node?.kind === 'env' && <EnvSheet key={node.id} node={node} calm={calm} result={result} onHost={() => setPanel({ is: 'host', back: panel })} onOpen={open} onClose={close} />}
      {node?.kind === 'svc' && <ServiceSheet key={node.id} node={node} stack={stack} calm={calm} result={result} onClose={close} />}
      {node && !['users', 'net', 'env', 'svc'].includes(node.kind) && <NodeSheet node={node} stack={stack} result={result} onHost={() => setPanel({ is: 'host', id: node.id, back: panel })} onClose={close} />}
      {edge && <EdgeSheet id={edge.id} stack={stack} result={result} onClose={close} />}
      {panel?.is === 'parts' && <PartsSheet stack={stack} onOpen={open} onClose={close} />}
      {panel?.is === 'results' && <ResultsSheet stack={stack} tab={panel.tab} onTab={tab => setPanel({ is: 'results', tab })} onHost={setups => setPanel({ is: 'host', setups, back: panel })} onOpen={open} onClose={close} />}
      {panel?.is === 'host' && <HostSheet stack={stack} node={stack.nodes.find(item => item.id === panel.id)} setups={panel.setups} onClose={() => { endMerge(); setPanel(panel.back ?? null) }} />}
      {panel?.is === 'stacks' && <StacksSheet stack={stack} onClose={close} />}
      {panel?.is === 'share' && <ShareSheet stack={calm} result={result} onClose={close} />}
    </div>
  )
}

const Stat = ({ label, value, bad }: { label: string; value: string; bad: boolean }) => <span className="min-w-0"><span className="block text-xs text-zinc-400">{label}</span><span className={`block truncate text-base leading-tight font-bold tabular-nums min-[350px]:text-lg ${bad ? 'text-rose-300' : ''}`}>{value}</span></span>

const KINDS: Array<[string, string]> = [['', 'All'], ['server', 'Backends'], ['client', 'Web and mobile'], ['data', 'Databases'], ['proxy', 'Proxies'], ['svc', 'CDN and services'], ['job', 'Workers'], ['around', 'Users and environment']]
type Around = { id: string; name: string; short?: string; about: string }
/** Wifi finds Wi-Fi. */
const plain = (text: string) => text.toLowerCase().replace(/-/g, '')
const kindOf = (part: Part) => { const role = roleOf(part); return role === 'store' || role === 'cache' || role === 'queue' || role === 'tool' ? 'data' : role }
function PartsSheet({ stack, onOpen, onClose }: { stack: Stack; onOpen: (id: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('')
  const list = useMemo(() => (kind === 'around' || kind === 'svc' ? [] : find(query, PARTS).filter(entry => !kind || kindOf({ kind: entry.kind as Part['kind'], ref: entry.id }) === kind)), [query, kind])
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  /** Groups with a title of their own: services, networks and conditions. */
  const groups = [...(!kind || kind === 'around' ? AROUND : []), ...(!kind || kind === 'svc' ? OFFERED : [])]
  // A short word counts only at the start of a name, or "go" would find everything that is good.
  const fits = (item: Around, title: string, more = '') => { const name = plain(` ${item.name} ${item.short ?? ''} ${title}`); return words.map(plain).every(word => name.includes(` ${word}`) || (word.length > 3 && `${name} ${plain(more)}`.includes(word))) }
  const named = ({ title, items }: { title: string; items: Around[] }) => (items.some(item => fits(item, title)) ? 0 : 1)
  const nearby = !kind && !words.length ? [] : groups.map(group => ({ ...group, items: group.items.filter((item: Around) => fits(item, group.title, item.about)) })).filter(group => group.items.length).sort((a, b) => named(a) - named(b))
  /** The search is the start of a framework or database, so those come first. */
  const exact = words.length > 0 && !!list[0]?.name.toLowerCase().startsWith(words[0])
  const used = (part: Part) => stack.nodes.filter(node => node.kind === part.kind && node.ref === part.ref).length
  /** A new group opens at once, because everything about it is yours to set. */
  const addUsers = () => { const id = addPart({ kind: 'users', ref: '' }); if (id) { openUsersAt('who'); onOpen(id) } else onClose() }
  // A condition is there or not, so a second tap takes it away again.
  const toggle = (part: Part) => { if (part.kind === 'users') { addUsers(); return } const there = part.kind === 'env' && stack.nodes.find(node => node.kind === 'env' && node.ref === part.ref); if (there) removeNode(there.id); else addPart(part) }
  const quick = (part: Part) => <button key={part.kind + part.ref} type="button" className="part" aria-pressed={part.kind === 'env' ? used(part) > 0 : undefined} onClick={() => toggle(part)}><Logo id={part.ref} kind={part.kind} size={20} /><span className="min-w-0 flex-1 truncate text-left">{partLabel(part)}</span>{used(part) > 0 && <Check size={16} aria-label="In your stack" />}</button>
  const popular = !query && !kind
  const sections = nearby.filter(group => group.kind !== 'users' || words.length > 0).map(group => (
    <section key={group.title} className="mt-5"><h3 className="font-bold">{group.title}</h3><p className="text-sm text-zinc-400">{group.about}</p>
      {group.items.map((item: Around) => { const part: Part = { kind: group.kind, ref: item.id }; const count = used(part); return <button key={item.id} type="button" className="row w-full text-left" aria-pressed={part.kind === 'env' ? count > 0 : undefined} onClick={() => toggle(part)}><Logo id={item.id} kind={group.kind} size={24} /><span className="min-w-0 flex-1"><span className="block font-semibold">{item.name}</span><span className="block text-sm text-zinc-400">{item.about}</span></span>{count > 0 && <span className="shrink-0 text-sm text-zinc-400">{count === 1 ? 'added' : `${count} added`}</span>}{part.kind === 'env' && count > 0 ? <Check size={18} className="shrink-0" aria-hidden /> : <Plus size={18} className="shrink-0 text-zinc-400" aria-hidden />}</button> })}
    </section>
  ))
  const parts = <div className="mt-2">{list.map(entry => { const part: Part = { kind: entry.kind as Part['kind'], ref: entry.id }; const count = used(part); return <button key={entry.kind + entry.id} type="button" className="row w-full text-left" onClick={() => addPart(part)}><Logo id={entry.id} kind={entry.kind} size={24} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{entry.name}</span><span className="block truncate text-sm text-zinc-400">{entry.sub}</span></span>{count > 0 && <span className="shrink-0 text-sm text-zinc-400">{count === 1 ? 'added' : `${count} added`}</span>}<Plus size={18} className="shrink-0 text-zinc-400" aria-hidden /></button> })}</div>
  const count = partCount(stack)
  return (
    <Sheet title="Add parts" page={kind} onClose={onClose} footer={<button type="button" className="btn btn-primary min-h-11 w-full" onClick={onClose}>Done{count ? `, ${count} part${count === 1 ? '' : 's'}` : ''}</button>}>
      <div className="sticky -top-1 z-10 bg-surface-900 py-1"><input className="field w-full" type="search" placeholder={`Search ${PARTS.length + SERVICES.length + AROUND.reduce((sum, group) => sum + group.items.length, 0)} parts`} aria-label="Search parts" value={query} onChange={event => setQuery(event.target.value)} /></div>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Kind of part">{KINDS.map(([id, label]) => <button key={id} type="button" className="chip" aria-pressed={kind === id} onClick={() => setKind(id)}>{label}</button>)}</div>
      {(popular || kind === 'around') && !words.length && <section className="mt-4"><h3 className="font-bold">Users</h3><p className="text-sm text-zinc-400">Open a group to set how many, where, and REST, GraphQL, WebSocket or another protocol.</p>
        {crowds(stack).map(({ node, talk, load }) => <button key={node.id} type="button" className="row w-full text-left" onClick={() => onOpen(node.id)}><Logo id={node.ref} kind="users" size={24} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{nodeName(node)}</span><span className="block truncate text-sm text-zinc-400 tabular-nums">{talkName(talk.api, talk.live)}, {short(load.calls)} per second</span></span><ChevronRight size={18} className="shrink-0 text-zinc-400" aria-hidden /></button>)}
        <button type="button" className="row w-full text-left" onClick={addUsers}><span className="grid size-6 shrink-0 place-items-center"><Plus size={22} aria-hidden /></span><span className="min-w-0 flex-1 font-semibold">Another group of your own</span></button></section>}
      {popular && <section className="mt-5"><h3 className="font-bold">Often used</h3><div className="mt-2 grid grid-cols-2 gap-2">{POPULAR.map(quick)}</div>
        <div className="mt-5 flex items-center justify-between gap-3"><h3 className="font-bold">CDN and services</h3><button type="button" className="btn btn-quiet shrink-0 px-3" onClick={() => setKind('svc')}>See all {SERVICES.length}</button></div><div className="mt-1 grid grid-cols-2 gap-2">{USUAL.map(quick)}</div>
        <div className="mt-5 flex items-center justify-between gap-3"><h3 className="font-bold">Networks and conditions</h3><button type="button" className="btn btn-quiet shrink-0 px-3" onClick={() => setKind('around')}>See all</button></div><div className="mt-1 grid grid-cols-2 gap-2">{NEARBY.map(quick)}</div><h3 className="mt-5 font-bold">Everything</h3></section>}
      {exact ? <>{parts}{sections}</> : <>{sections}{parts}</>}
      {!list.length && !nearby.length && <p className="py-10 text-center text-zinc-400">No part matches {query ? `“${query}”` : 'this filter'}.</p>}
    </Sheet>
  )
}

function NodeSheet({ node, stack, result, onHost, onClose }: { node: StackNode; stack: Stack; result: Result; onHost: () => void; onClose: () => void }) {
  const role = roleOf(node)
  const info = result.nodes[node.id]
  const name = nodeName(node)
  const set = (patch: Partial<StackNode>, merge = '') => patchNode(node.id, patch, merge)
  const work = node.work ?? (role === 'job' ? DEFAULT_JOB_MS : DEFAULT_WORK_MS)
  const slots = slotLimit(node)
  const host = hostOf(stack, node)
  const city = cityOf(placeOf(stack, node))
  const provided = node.kind === 'db' && serviceOf(node.ref).managed
  const free = isServerless(stack, node)
  const native = role === 'client' && nativeApp(node.ref)
  const runs = role === 'server' || role === 'job' || role === 'proxy'
  // Your code: 0.05 ms to 1 s on a log scale.
  const toLog = (ms: number) => Math.round(Math.log10(Math.max(0.05, ms)) * 50)
  const fromLog = (value: number) => +(10 ** (value / 50)).toPrecision(2)
  return (
    <Sheet title={<span className="flex items-center gap-3"><Logo id={node.ref} kind={node.kind} size={26} /><span className="truncate">{name}</span></span>} onClose={onClose}
      footer={<div className="flex gap-2"><a className="btn flex-1" href={`#/${node.kind}/${node.ref}`}>Read about it</a><button type="button" className="btn" onClick={() => { removeNode(node.id); onClose() }}><Trash2 size={18} />Remove</button></div>}>
      {info && info.arriving > 0 && <dl className="rows text-[0.9375rem]">
        <div><dt>{role === 'job' ? 'Jobs' : role === 'queue' ? 'Messages' : role === 'store' || role === 'cache' ? 'Queries' : 'Requests'}</dt><dd className="tabular-nums">{short(info.arriving)} per second</dd></div>
        {Number.isFinite(info.capacity) && <div><dt>Can take</dt><dd className="tabular-nums">{short(info.capacity)} per second <span className={info.load >= 1 ? 'font-bold text-rose-300' : info.load >= 0.7 ? 'font-bold text-amber-300' : 'text-zinc-400'}>({percent(info.load)} busy)</span></dd></div>}
        {(Number.isFinite(info.capacity) || info.ms > 0) && <div><dt>Time</dt><dd className="tabular-nums">{info.load >= 1 ? 'The wait keeps growing' : <>{time(info.p50)}, p95 {time(info.p95)}, p99 {time(info.p99)}<span className="block text-sm text-zinc-400">with the parts behind it, and without the way to the user</span></>}</dd></div>}
        {info.open >= 1 && <div><dt>Holds</dt><dd className="tabular-nums">{short(info.open)} open connections{info.push >= 0.01 ? <span className="block text-sm text-zinc-400">and sends {short(info.push)} updates per second</span> : null}</dd></div>}
        {Number.isFinite(info.inFlight) && <div><dt>At once</dt><dd className="tabular-nums">{short(info.inFlight)} in progress{Number.isFinite(slots) ? ` of ${short(slots)} allowed` : ''}</dd></div>}
        {info.load >= 0.5 && info.limit !== 'none' && <div><dt>Held back by</dt><dd>{info.limit === 'slots' ? 'The number of workers. Most of them are waiting for other parts.' : info.limit === 'writes' ? 'Writes. More copies do not help, because each repeats every write.' : 'Processor time.'}</dd></div>}
      </dl>}
      {role === 'client' && <p className="py-2 text-zinc-400">This runs on each user’s own device, so it adds no load. Its requests go on to the next part.{!native && ' A host only sends its files.'}</p>}
      {role === 'tool' && <p className="py-2 text-zinc-400">This helps you build and watch the system. User requests do not pass through it.</p>}
      {!native && (provided ? <><p className="py-2 text-zinc-400">Its provider runs this one for you, so it needs no server of yours.</p><Field label="City" hint="Choose it at the provider, close to your app."><PlaceSelect label="City it runs in" className="w-44" value={node.place} empty="Same as the rest" onChange={place => set({ place })} /></Field></> : <button type="button" className="row w-full text-left" onClick={onHost}><HostLogo host={host} size={24} /><span className="min-w-0 flex-1"><span className="block text-sm text-zinc-400">Runs on</span><span className="block truncate font-semibold">{host?.name ?? 'Choose where it runs'}</span></span>{host && <span className="max-w-28 truncate text-sm text-zinc-400">{city || HOST_KINDS[host.kind].short}</span>}<ChevronRight size={18} className="shrink-0 text-zinc-400" aria-hidden /></button>)}
      {!provided && isManaged(stack, node) && <p className="py-2 text-sm text-zinc-400">{host!.name} looks after it: {host!.pair && node.copies < 2 ? 'backups and updates. Set two copies for a standby that takes over.' : 'backups, updates and a standby that takes over.'}</p>}
      {free && <p className="py-2 text-sm text-zinc-400">{host!.name} starts and stops copies by itself, so there is no number to set.</p>}
      {(runs || role === 'store' || role === 'cache' || role === 'queue') && <div className="mt-2 divide-y divide-surface-750">
        {!free && <Stepper label="Copies" value={node.copies} onChange={copies => set({ copies })} />}
        {!free && <Stepper label="Cores in each" value={node.cores} max={256} onChange={cores => set({ cores })} />}
        {(role === 'server' || role === 'job') && <Range label={role === 'job' ? 'Time for one job' : 'Your own code'} hint={role === 'job' ? 'Processor time to finish one job.' : 'Processor time each request spends in your code.'} value={toLog(work)} min={-65} max={role === 'job' ? 200 : 150} text={time(work)} onChange={value => set({ work: fromLog(value) }, `work-${node.id}`)} onDone={endMerge} />}
        {role === 'cache' && <Range label="Hit rate" hint="Reads it answers, so the database does not have to." value={Math.round((node.hit ?? 0.8) * 100)} min={0} max={99} text={`${Math.round((node.hit ?? 0.8) * 100)}%`} onChange={value => set({ hit: value / 100 }, `hit-${node.id}`)} onDone={endMerge} />}
        {role === 'server' && !free && Number.isFinite(slots) && <label className="flex min-h-16 items-center justify-between gap-3"><span><span className="block font-semibold">Requests at once, per copy</span><span className="block text-sm text-zinc-400">{node.slots ? 'Your number.' : runtimeOf(node.ref).slotsWhy}</span></span><input className="field w-24 text-right" type="number" inputMode="numeric" min={1} value={node.slots ?? Math.round(slots / node.copies)} onChange={event => set({ slots: Math.max(1, Math.round(+event.target.value)) || undefined }, `slots-${node.id}`)} /></label>}
        {info?.speed && <label className="flex min-h-16 items-center justify-between gap-3 py-2"><span><span className="block font-semibold">{role === 'store' || role === 'cache' || role === 'queue' ? 'Reads per second' : 'Requests per second and core'}</span><span className="block text-sm text-zinc-400"><BasisTag basis={info.speed.basis} /> {info.speed.why}</span></span><input className="field w-28 shrink-0 text-right" type="number" inputMode="decimal" min={0} placeholder={String(Math.round(info.speed.perCore))} value={node.perCore ?? ''} onChange={event => set({ perCore: +event.target.value > 0 ? +event.target.value : undefined }, `speed-${node.id}`)} /></label>}
      </div>}
      <label className="flex min-h-16 items-center justify-between gap-3"><span><span className="block font-semibold">Your name for it</span><span className="block text-sm text-zinc-400">Such as “orders”.</span></span><input className="field w-40" type="text" maxLength={40} placeholder={shortName({ ...node, name: undefined })} value={node.name ?? ''} onChange={event => set({ name: event.target.value || undefined }, `name-${node.id}`)} /></label>
      <Links node={node} stack={stack} />
    </Sheet>
  )
}

function EdgeSheet({ id, stack, result, onClose }: { id: string; stack: Stack; result: Result; onClose: () => void }) {
  const edge = stack.edges.find(item => item.id === id)!
  const [from, to] = [edge.from, edge.to].map(key => stack.nodes.find(node => node.id === key)!)
  const splits = ['users', 'net', 'client', 'proxy'].includes(roleOf(from))
  const siblings = stack.edges.filter(item => item.from === from.id).reduce((sum, item) => sum + item.calls, 0) || 1
  const cache = roleOf(to) === 'cache'
  const service = roleOf(to) === 'api'
  return (
    <Sheet title={`${nodeName(from)} to ${nodeName(to)}`} onClose={onClose} footer={<button type="button" className="btn w-full" onClick={() => { removeEdge(id); onClose() }}><Trash2 size={18} />Remove this link</button>}>
      <p className="text-zinc-400 tabular-nums">{short(result.flow[id] ?? 0)} per second go this way.</p>
      {splits ? <Range label="Share of the traffic" hint={`Compared with the other links from ${nodeName(from)}.`} value={edge.calls} min={0} max={10} step={0.5} text={`${Math.round((edge.calls / siblings) * 100)}%`} onChange={value => patchEdge(id, value)} onDone={endMerge} />
        : service ? <Field label={roleOf(from) === 'job' ? 'Of 1,000 jobs' : 'Of 1,000 requests'} hint={`So many use ${nodeName(to)}.`}><NumberField label={`How many of 1,000 use ${nodeName(to)}`} className="w-28" value={+(edge.calls * 1000).toPrecision(4)} min={0} max={100000} onChange={value => { if (value !== undefined) patchEdge(id, value / 1000) }} onDone={endMerge} /></Field>
        : <Range label={cache ? 'Lookups for each read' : roleOf(to) === 'store' ? 'Queries per request' : roleOf(to) === 'queue' ? 'Messages for each write' : 'Calls per request'} hint={roleOf(to) === 'store' ? 'Repeated queries in a loop often make this 20 or more.' : undefined} value={edge.calls} min={0} max={roleOf(to) === 'store' ? 50 : 10} step={roleOf(to) === 'store' ? 1 : 0.5} text={String(edge.calls)} onChange={value => patchEdge(id, value)} onDone={endMerge} />}
    </Sheet>
  )
}

function StacksSheet({ stack, onClose }: { stack: Stack; onClose: () => void }) {
  const [saved, setSaved] = useState(savedStacks)
  const [name, setName] = useState(() => suggestName(stack))
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const use = (next: Stack) => { commit(next); onClose() }
  return (
    <Sheet title="Stacks" onClose={onClose}>
      {partCount(stack) > 0 && <form className="flex gap-2" onSubmit={event => { event.preventDefault(); if (name.trim()) { saveStack(name.trim()); setSaved(savedStacks()) } }}><input className="field min-w-0 flex-1" aria-label="Name for this stack" maxLength={60} value={name} onChange={event => setName(event.target.value)} /><button className="btn" disabled={!name.trim()}>Save</button></form>}
      {saved.length > 0 && <section className="mt-4"><h3 className="font-bold">Saved on this device</h3>{saved.map(item => <div key={item.id} className="flex items-center border-b border-surface-750"><button type="button" className="min-h-14 flex-1 truncate text-left font-semibold" onClick={() => use(item.stack)}>{item.name}<span className="block text-sm font-normal text-zinc-400">{partCount(item.stack)} parts{item.stack.scenario.host ? `, ${findHost(item.stack, item.stack.scenario.host)?.name}` : ''}</span></button><button type="button" className="btn btn-quiet btn-icon size-11" aria-label={`Delete ${item.name}`} onClick={() => { deleteStack(item.id); setSaved(savedStacks()) }}><Trash2 size={18} /></button></div>)}</section>}
      <section className="mt-5"><h3 className="font-bold">Open a LazyStack code</h3><form className="mt-2 flex gap-2" onSubmit={event => { event.preventDefault(); openCode(code).then(onClose, problem => setError((problem as Error).message)) }}><input className="field min-w-0 flex-1 font-mono" placeholder="lazy1." aria-label="LazyStack code" aria-invalid={!!error} autoCapitalize="none" autoCorrect="off" spellCheck={false} value={code} onChange={event => { setCode(event.target.value); setError('') }} /><button className="btn" disabled={!code.trim()}>Open</button></form>{error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}</section>
      <section className="mt-5"><h3 className="font-bold">Templates</h3>{partCount(stack) > 0 && <button type="button" className="row w-full text-left font-semibold" onClick={() => use(keepPlan(emptyStack()))}>Empty stack</button>}{TEMPLATES.map(item => <button key={item.id} type="button" className="row w-full text-left" onClick={() => use(keepPlan(item.make()))}><span className="min-w-0 flex-1"><span className="block font-semibold">{item.name}</span><span className="block text-sm text-zinc-400">{item.tagline}</span></span><ChevronRight size={18} className="shrink-0 text-zinc-500" aria-hidden /></button>)}</section>
    </Sheet>
  )
}

function Exports({ stack, result }: { stack: Stack; result: Result }) {
  const [problem, setProblem] = useState('')
  const name = (suggestName(stack).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-stack').slice(0, 50)
  const has = stack.nodes.some(node => node.kind === 'tech')
  type File = [string, string, string, string, () => string | Promise<string>]
  const files: File[] = [
    ['Report', 'Parts, speed, cost and how it is worked out', `${name}.md`, 'text/markdown', () => markdown(stack, result, suggestName(stack))],
    ['Diagram', 'A picture that stays sharp at any size (SVG)', `${name}.svg`, 'image/svg+xml', () => diagram(stack, result)],
    ...(result.connected ? [['Load test', 'A k6 script that measures the real p50, p95 and p99', `${name}-load-test.js`, 'text/javascript', () => loadTest(stack, result)]] as File[] : []),
    ...(has ? [['Docker Compose', 'The file LazyStack writes for this stack', 'docker-compose.yml', 'application/yaml', () => compose(stack)], ['Project file', 'For the desktop app and lazystack scaffold --config', `${name}.json`, 'application/json', () => blueprint(stack)]] as File[] : [])
  ]
  const run = async (make: () => string | Promise<string>, use: (text: string) => void) => { setProblem(''); try { use(await make()) } catch (error) { setProblem(`The file could not be made. ${(error as Error).message}`) } }
  return <section className="mt-6"><h3 className="font-bold">Files</h3>
    {files.map(([title, about, file, type, make]) => <div key={title} className="flex items-center gap-1 border-b border-surface-750 py-2"><span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span><span className="block text-sm text-zinc-400">{about}</span></span>{canShare && type !== 'image/svg+xml' && <button type="button" className="btn btn-quiet btn-icon size-11" aria-label={`Share the ${title.toLowerCase()}`} onClick={() => void run(make, text => shareText(title, text))}><Share2 size={18} /></button>}<button type="button" className="btn min-h-11" aria-label={`Save the ${title.toLowerCase()}`} onClick={() => void run(make, text => saveFile(file, type, text))}><Download size={18} />Save</button></div>)}
    {problem && <p role="alert" className="mt-2 text-sm text-rose-300">{problem}</p>}
  </section>
}

function ShareSheet({ stack, result, onClose }: { stack: Stack; result: Result; onClose: () => void }) {
  const [code, setCode] = useState<string | null>(null)
  const [error, setError] = useState('')
  const has = stack.nodes.some(node => node.kind === 'tech')
  React.useEffect(() => { let live = true; if (has) shareCode(stack).then(value => { if (live) setCode(value) }, problem => { if (live) setError(`The code could not be made. ${(problem as Error).message}`) }); return () => { live = false } }, [stack, has])
  const command = code ? `npx lazystack scaffold --code ${code} --name my-stack` : ''
  return (
    <Sheet title="Share" onClose={onClose}>
      {!has ? <p className="text-zinc-400">Add at least one app first.</p> : error ? <p role="alert" className="text-rose-300">{error}</p> : !code ? <p className="text-zinc-400">Making the code…</p> : <>
        <p className="text-zinc-300">Run this on your computer. LazyStack makes the whole project: every app, the databases and the proxy.</p>
        <Code title="Terminal" text={command} />
        {canShare && <button type="button" className="btn btn-primary w-full" onClick={() => shareText('My LazyStack stack', command)}><Share2 size={18} />Send it</button>}
        <p className="mt-5 text-zinc-300">Or paste only the code on the Start page of the desktop app.</p>
        <Code title="LazyStack code" text={code} />
        <p className="text-sm text-zinc-400">Copies, cores, hosting and traffic stay in this app; they are not part of a project.</p>
      </>}
      {partCount(stack) > 0 && <Exports stack={stack} result={result} />}
    </Sheet>
  )
}
