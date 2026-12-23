import React, { useDeferredValue, useMemo, useRef, useState } from 'react'
import { ChevronRight, FolderOpen, LayoutGrid, Link2, Minus, Plus, Search, Share2, Trash2, TriangleAlert, Undo2 } from 'lucide-react'
import { ENTRIES, find } from '../catalog'
import { Canvas, type CanvasHandle } from '../builder/Canvas'
import { TEMPLATES, addPart, arrange, canLink, commit, deleteStack, emptyStack, endMerge, link, openCode, patchEdge, patchNode, patchScenario, removeEdge, removeNode, savedStacks, saveStack, say, shareCode, suggestName, undo, useBuilder, type Part } from '../builder/store'
import { DEFAULT_JOB_MS, DEFAULT_WORK_MS, evaluate, ideas, nodeName, roleOf, runtimeOf, shortName, slotLimit, solve, warnings, type Result, type Stack, type StackNode } from '../engine'
import { canShare, shareText } from '../phone'
import { BasisTag, Code, Logo, Sheet, short, time } from '../ui'

const POPULAR: Part[] = [['tech', 'ts-express'], ['db', 'postgres'], ['db', 'redis'], ['proxy', 'nginx'], ['tech', 'react-vite'], ['tech', 'python-fastapi'], ['tech', 'vanilla-go'], ['tech', 'fullstack-nextjs'], ['db', 'rabbitmq'], ['db', 'kafka'], ['tech', 'java-springboot'], ['db', 'mongodb'], ['tech', 'rust-axum'], ['tech', 'fullstack-laravel'], ['db', 'mysql'], ['proxy', 'caddy']].map(([kind, ref]) => ({ kind, ref }) as Part)
const PARTS = ENTRIES.filter(entry => entry.kind === 'tech' || entry.kind === 'db' || entry.kind === 'proxy')
const partLabel = (part: Part) => shortName({ ...part, id: '', x: 0, y: 0, copies: 1, cores: 1 })

// Traffic slider: 1 to 1,000,000 on a log scale.
const toSlider = (rps: number) => Math.round(Math.log10(Math.max(1, rps)) * 100)
const fromSlider = (value: number) => { const rps = 10 ** (value / 100); const size = 10 ** Math.max(0, Math.floor(Math.log10(rps)) - 1); return Math.max(1, Math.round(rps / size) * size) }

type Panel = { is: 'node' | 'edge'; id: string } | { is: 'parts' | 'results' | 'stacks' | 'share' } | null

export function Build() {
  const { stack, past, notice } = useBuilder()
  const [panel, setPanel] = useState<Panel>(null)
  const [linking, setLinking] = useState<string | null>(null)
  const [ghost, setGhost] = useState<{ part: Part; x: number; y: number } | null>(null)
  const canvas = useRef<CanvasHandle>(null)
  const calm = useDeferredValue(stack)
  const result = useMemo(() => solve(calm), [calm])
  const close = () => { endMerge(); setPanel(null) }
  const bottleneck = stack.nodes.find(node => node.id === result.bottleneck)
  const node = panel?.is === 'node' ? stack.nodes.find(item => item.id === panel.id) : undefined
  const edge = panel?.is === 'edge' ? stack.edges.find(item => item.id === panel.id) : undefined
  const linkFrom = linking ? stack.nodes.find(item => item.id === linking) : undefined
  return (
    <div className="builder">
      <header className="flex items-center gap-1 border-b border-surface-700 bg-surface-900 px-2 pt-[env(safe-area-inset-top)]">
        <h1 className="flex-1 pl-2 text-lg font-extrabold">Build</h1>
        <button type="button" className="btn btn-quiet btn-icon size-11" aria-label="Undo" disabled={!past.length} onClick={() => { undo(); setLinking(null) }}><Undo2 size={20} /></button>
        <button type="button" className="btn btn-quiet btn-icon size-11" aria-label="Arrange the parts" onClick={() => { commit(arrange(stack)); requestAnimationFrame(() => canvas.current?.fit()) }}><LayoutGrid size={20} /></button>
        <button type="button" className="btn btn-quiet btn-icon size-11" aria-label="Templates and saved stacks" onClick={() => setPanel({ is: 'stacks' })}><FolderOpen size={20} /></button>
        <button type="button" className="btn btn-quiet px-3" onClick={() => setPanel({ is: 'share' })}><Share2 size={18} />Share</button>
      </header>
      <div className="relative min-h-0">
        <div className="absolute inset-0 grid"><Canvas ref={canvas} stack={stack} result={result} linking={linking} onLinking={setLinking} onOpen={id => setPanel({ is: 'node', id })} onEdge={id => setPanel({ is: 'edge', id })} /></div>
        {stack.nodes.length === 1 && <div className="pointer-events-none absolute inset-x-0 bottom-6 px-8 text-center"><p className="font-semibold">Drag a part up here to begin</p><p className="mt-1 text-sm text-zinc-400">Or tap one and it finds its place.</p><button type="button" className="btn pointer-events-auto mt-3" onClick={() => setPanel({ is: 'stacks' })}>Start from a template</button></div>}
        {(notice || linkFrom) && <div role="status" className="absolute inset-x-3 top-3 flex items-center gap-2 rounded-lg border border-surface-650 bg-surface-800 py-1 pr-1 pl-3 text-sm"><Link2 size={16} className="shrink-0" aria-hidden /><span className="flex-1 py-2">{notice || `Tap the part that ${nodeName(linkFrom!)} should call.`}</span><button type="button" className="btn btn-quiet px-3" onClick={() => { say(''); setLinking(null) }}>{notice ? 'OK' : 'Cancel'}</button></div>}
      </div>
      <div className="border-t border-surface-700 bg-surface-900">
        <Tray onGhost={(part, x, y) => { setGhost(part ? { part, x, y } : null); canvas.current?.hover(part ? canvas.current.nodeAt(x, y) : undefined) }}
          onDrop={(part, x, y) => { const at = canvas.current?.toWorld(x, y); if (at) { const onto = canvas.current?.nodeAt(x, y); addPart(part, onto ? undefined : { x: Math.round(at.x), y: Math.round(at.y) }, onto) } }} onAll={() => setPanel({ is: 'parts' })} />
        <section className="grid gap-1 border-t border-surface-700 px-4 pt-2 pb-3" aria-label="Estimate">
          <label className="grid grid-cols-[1fr_auto] items-baseline text-sm"><span className="text-zinc-400">Traffic</span><output className="font-bold tabular-nums">{short(stack.scenario.rps)} req/s</output>
            <input className="slider col-span-2 -my-1.5" type="range" min={0} max={600} value={toSlider(stack.scenario.rps)} aria-valuetext={`${short(stack.scenario.rps)} requests per second`} onChange={event => patchScenario({ rps: fromSlider(+event.target.value) }, 'rps')} onPointerUp={endMerge} /></label>
          <button type="button" className="flex items-center gap-3 rounded-lg text-left" onClick={() => setPanel({ is: 'results' })}>
            {result.connected ? <span className="grid flex-1 grid-cols-3 gap-3">
              <Stat label="Can carry" value={`${short(result.capacity)}/s`} bad={result.overloaded} /><Stat label="Typical" value={time(result.ms)} bad={result.overloaded} /><Stat label="Slowest 5%" value={time(result.p95)} bad={result.overloaded} />
              <span className="col-span-3 flex items-center gap-1.5 truncate text-sm text-zinc-400">{result.overloaded && <TriangleAlert size={15} className="shrink-0 text-rose-400" aria-hidden />}<span className="truncate">{result.overloaded ? `Too much traffic for ${nodeName(stack.nodes.filter(item => (result.nodes[item.id]?.load ?? 0) >= 1).sort((a, b) => result.nodes[b.id].load - result.nodes[a.id].load)[0] ?? stack.nodes[0])}` : bottleneck ? `${nodeName(bottleneck)} is the first to fill up` : ''}</span></span>
            </span> : <span className="flex-1 py-2 text-sm text-zinc-400">Add a backend and link it to the users to see what your stack can carry.</span>}
            <ChevronRight size={20} className="shrink-0 text-zinc-400" aria-label="Details" />
          </button>
        </section>
      </div>
      {ghost && <div className="part ghost" style={{ transform: `translate(${ghost.x - 60}px, ${ghost.y - 54}px)` }}><Logo id={ghost.part.ref} kind={ghost.part.kind} size={20} />{partLabel(ghost.part)}</div>}

      {node && <NodeSheet node={node} stack={stack} result={result} onClose={close} />}
      {edge && <EdgeSheet id={edge.id} stack={stack} result={result} onClose={close} />}
      {panel?.is === 'parts' && <PartsSheet onClose={close} />}
      {panel?.is === 'results' && <ResultsSheet stack={stack} result={result} onClose={close} />}
      {panel?.is === 'stacks' && <StacksSheet stack={stack} onClose={close} />}
      {panel?.is === 'share' && <ShareSheet stack={stack} onClose={close} />}
    </div>
  )
}

const Stat = ({ label, value, bad }: { label: string; value: string; bad: boolean }) => <span><span className="block text-xs text-zinc-400">{label}</span><span className={`block text-xl leading-tight font-bold tabular-nums ${bad ? 'text-rose-300' : ''}`}>{value}</span></span>

/** Swipe sideways to look, pull up to place, tap to add. */
function Tray({ onGhost, onDrop, onAll }: { onGhost: (part: Part | null, x: number, y: number) => void; onDrop: (part: Part, x: number, y: number) => void; onAll: () => void }) {
  const held = useRef<{ part: Part; x: number; y: number; on: boolean } | null>(null)
  const end = (event: React.PointerEvent) => {
    const active = held.current
    held.current = null
    // A tap adds on release: browsers drop the click when it comes right after another gesture.
    if (active && !active.on && event.type === 'pointerup' && Math.hypot(event.clientX - active.x, event.clientY - active.y) < 8) addPart(active.part)
    if (!active?.on) return
    onGhost(null, 0, 0)
    if (event.type === 'pointerup') onDrop(active.part, event.clientX, event.clientY)
  }
  return (
    <div className="tray" role="group" aria-label="Parts">
      <button type="button" className="part" style={{ cursor: 'pointer' }} onClick={onAll}><Search size={18} aria-hidden />All parts</button>
      {POPULAR.map(part => <button key={part.ref} type="button" className="part" onClick={event => { if (event.detail === 0) addPart(part) /* keyboard */ }} onContextMenu={event => event.preventDefault()}
        onPointerDown={event => { held.current = { part, x: event.clientX, y: event.clientY, on: false }; if (event.pointerType === 'mouse') event.currentTarget.setPointerCapture(event.pointerId) }}
        onPointerMove={event => {
          const active = held.current
          if (!active) return
          const [dx, dy] = [event.clientX - active.x, event.clientY - active.y]
          if (!active.on && (dy < -8 && -dy > Math.abs(dx) * 0.8 || event.pointerType === 'mouse' && Math.hypot(dx, dy) > 8)) { active.on = true; event.currentTarget.setPointerCapture(event.pointerId) }
          if (active.on) onGhost(part, event.clientX, event.clientY)
        }} onPointerUp={end} onPointerCancel={end}><Logo id={part.ref} kind={part.kind} size={20} />{partLabel(part)}</button>)}
    </div>
  )
}

function PartsSheet({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('')
  const list = useMemo(() => find(query, PARTS), [query])
  return (
    <Sheet title="Add a part" onClose={onClose}>
      <input className="field sticky top-0 z-10 w-full" type="search" placeholder={`Search ${PARTS.length} parts`} aria-label="Search parts" value={query} onChange={event => setQuery(event.target.value)} />
      <div className="mt-2">{list.map(entry => <button key={entry.kind + entry.id} type="button" className="row w-full text-left" onClick={() => { addPart({ kind: entry.kind as Part['kind'], ref: entry.id }); onClose() }}><Logo id={entry.id} kind={entry.kind} size={24} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{entry.name}</span><span className="block truncate text-sm text-zinc-400">{entry.sub}</span></span><Plus size={18} className="text-zinc-400" aria-hidden /></button>)}
        {!list.length && <p className="py-10 text-center text-zinc-400">No part matches “{query}”.</p>}</div>
    </Sheet>
  )
}

function Stepper({ label, value, onChange, max = 1024 }: { label: string; value: number; onChange: (value: number) => void; max?: number }) {
  // 1, 2, 3, 4, 6, 8, 12, 16 …: small steps at first, then faster.
  const up = value < 4 ? value + 1 : value + 2 ** Math.floor(Math.log2(value) - 1)
  const down = value <= 4 ? value - 1 : value - 2 ** Math.floor(Math.log2(value - 1) - 1)
  return <div className="flex min-h-14 items-center justify-between gap-3"><span className="font-semibold">{label}</span><span className="stepper"><button type="button" aria-label={`Fewer: ${label}`} disabled={value <= 1} onClick={() => onChange(Math.max(1, down))}><Minus size={18} /></button><output className="px-2 font-bold tabular-nums">{value}</output><button type="button" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, up))}><Plus size={18} /></button></span></div>
}
function Range({ label, hint, value, min, max, step = 1, text, onChange }: { label: string; hint?: string; value: number; min: number; max: number; step?: number; text: string; onChange: (value: number) => void }) {
  return <label className="block py-2"><span className="flex justify-between gap-3"><span className="font-semibold">{label}</span><output className="font-bold tabular-nums">{text}</output></span>{hint && <span className="block text-sm text-zinc-400">{hint}</span>}<input className="slider" type="range" min={min} max={max} step={step} value={value} aria-valuetext={text} onChange={event => onChange(+event.target.value)} onPointerUp={endMerge} /></label>
}

function NodeSheet({ node, stack, result, onClose }: { node: StackNode; stack: Stack; result: Result; onClose: () => void }) {
  const role = roleOf(node)
  const info = result.nodes[node.id]
  const name = nodeName(node)
  const set = (patch: Partial<StackNode>, merge = '') => patchNode(node.id, patch, merge)
  const targets = stack.nodes.filter(item => item.id !== node.id && canLink(node.id, item.id))
  const links = stack.edges.filter(edge => edge.from === node.id || edge.to === node.id)
  const work = node.work ?? (role === 'job' ? DEFAULT_JOB_MS : DEFAULT_WORK_MS)
  const slots = slotLimit(node)
  const runs = role === 'server' || role === 'job' || role === 'proxy'
  // Your code: 0.05 ms to 1 s on a log scale.
  const toLog = (ms: number) => Math.round(Math.log10(Math.max(0.05, ms)) * 50)
  const fromLog = (value: number) => +(10 ** (value / 50)).toPrecision(2)
  return (
    <Sheet title={<span className="flex items-center gap-3"><Logo id={node.ref} kind={node.kind} size={26} /><span className="truncate">{name}</span></span>} onClose={onClose}
      footer={node.kind !== 'users' && <div className="flex gap-2"><a className="btn flex-1" href={`#/${node.kind}/${node.ref}`}>Read about it</a><button type="button" className="btn" onClick={() => { removeNode(node.id); onClose() }}><Trash2 size={18} />Remove</button></div>}>
      {info && info.arriving > 0 && <dl className="rows text-[0.9375rem]">
        <div><dt>{role === 'job' ? 'Jobs' : role === 'queue' ? 'Messages' : role === 'store' || role === 'cache' ? 'Queries' : 'Requests'}</dt><dd className="tabular-nums">{short(info.arriving)} per second</dd></div>
        {Number.isFinite(info.capacity) && <div><dt>Can take</dt><dd className="tabular-nums">{short(info.capacity)} per second <span className={info.load >= 1 ? 'font-bold text-rose-300' : info.load >= 0.7 ? 'font-bold text-amber-300' : 'text-zinc-400'}>({Math.round(info.load * 100)}% busy)</span></dd></div>}
        {Number.isFinite(info.capacity) && <div><dt>Time</dt><dd className="tabular-nums">{time(info.ms)}, slowest 5% over {time(info.p95)}</dd></div>}
        {Number.isFinite(info.inFlight) && <div><dt>At once</dt><dd className="tabular-nums">{short(info.inFlight)} in progress{Number.isFinite(slots) ? ` of ${short(slots)} allowed` : ''}</dd></div>}
        {info.load >= 0.5 && info.limit !== 'none' && <div><dt>Held back by</dt><dd>{info.limit === 'slots' ? 'The number of workers. Most of them are waiting for other parts.' : info.limit === 'writes' ? 'Writes. More copies do not help, because each repeats every write.' : 'Processor time.'}</dd></div>}
      </dl>}
      {node.kind === 'users' && <Range label="Requests per second" value={toSlider(stack.scenario.rps)} min={0} max={600} text={short(stack.scenario.rps)} onChange={value => patchScenario({ rps: fromSlider(value) }, 'rps')} />}
      {role === 'client' && <p className="py-2 text-zinc-400">This runs on each user’s own device, so it adds no load. Its requests go on to the next part.</p>}
      {role === 'tool' && <p className="py-2 text-zinc-400">This helps you build and watch the system. User requests do not pass through it.</p>}
      {(runs || role === 'store' || role === 'cache' || role === 'queue') && <div className="mt-2 divide-y divide-surface-750">
        <Stepper label="Copies" value={node.copies} onChange={copies => set({ copies })} />
        <Stepper label="Cores in each" value={node.cores} max={256} onChange={cores => set({ cores })} />
        {(role === 'server' || role === 'job') && <Range label={role === 'job' ? 'Time for one job' : 'Your own code'} hint={role === 'job' ? 'Processor time to finish one job.' : 'Processor time each request spends in your code.'} value={toLog(work)} min={-65} max={role === 'job' ? 200 : 150} text={time(work)} onChange={value => set({ work: fromLog(value) }, `work-${node.id}`)} />}
        {role === 'cache' && <Range label="Hit rate" hint="Reads it answers, so the database does not have to." value={Math.round((node.hit ?? 0.8) * 100)} min={0} max={99} text={`${Math.round((node.hit ?? 0.8) * 100)}%`} onChange={value => set({ hit: value / 100 }, `hit-${node.id}`)} />}
        {role === 'server' && Number.isFinite(slots) && <label className="flex min-h-16 items-center justify-between gap-3"><span><span className="block font-semibold">Requests at once, per copy</span><span className="block text-sm text-zinc-400">{node.slots ? 'Your number.' : runtimeOf(node.ref).slotsWhy}</span></span><input className="field w-24 text-right" type="number" inputMode="numeric" min={1} value={node.slots ?? Math.round(slots / node.copies)} onChange={event => set({ slots: Math.max(1, Math.round(+event.target.value)) || undefined }, `slots-${node.id}`)} /></label>}
        {info?.speed && <label className="flex min-h-16 items-center justify-between gap-3 py-2"><span><span className="block font-semibold">{role === 'store' || role === 'cache' || role === 'queue' ? 'Reads per second' : 'Requests per second and core'}</span><span className="block text-sm text-zinc-400"><BasisTag basis={info.speed.basis} /> {info.speed.why}</span></span><input className="field w-28 shrink-0 text-right" type="number" inputMode="decimal" min={0} placeholder={String(Math.round(info.speed.perCore))} value={node.perCore ?? ''} onChange={event => set({ perCore: +event.target.value > 0 ? +event.target.value : undefined }, `speed-${node.id}`)} /></label>}
      </div>}
      <h3 className="mt-5 font-bold">Links</h3>
      {links.map(edge => { const other = stack.nodes.find(item => item.id === (edge.from === node.id ? edge.to : edge.from))!; return <div key={edge.id} className="flex min-h-12 items-center gap-3 border-b border-surface-750"><span className="flex-1 truncate">{edge.from === node.id ? 'Calls' : 'Called by'} {nodeName(other)}</span><button type="button" className="btn btn-quiet px-3" onClick={() => removeEdge(edge.id)}>Unlink</button></div> })}
      {targets.length > 0 && <select className="field mt-3 w-full" value="" aria-label={`Link ${name} to`} onChange={event => { if (event.target.value) link(node.id, event.target.value) }}><option value="">Link to…</option>{targets.map(item => <option key={item.id} value={item.id}>{nodeName(item)}</option>)}</select>}
      {!links.length && !targets.length && <p className="text-zinc-400">There is nothing to link it to yet.</p>}
    </Sheet>
  )
}

function EdgeSheet({ id, stack, result, onClose }: { id: string; stack: Stack; result: Result; onClose: () => void }) {
  const edge = stack.edges.find(item => item.id === id)!
  const [from, to] = [edge.from, edge.to].map(key => stack.nodes.find(node => node.id === key)!)
  const splits = ['users', 'client', 'proxy'].includes(roleOf(from))
  const siblings = stack.edges.filter(item => item.from === from.id).reduce((sum, item) => sum + item.calls, 0) || 1
  const cache = roleOf(to) === 'cache'
  return (
    <Sheet title={`${nodeName(from)} to ${nodeName(to)}`} onClose={onClose} footer={<button type="button" className="btn w-full" onClick={() => { removeEdge(id); onClose() }}><Trash2 size={18} />Remove this link</button>}>
      <p className="text-zinc-400 tabular-nums">{short(result.flow[id] ?? 0)} per second go this way.</p>
      {splits ? <Range label="Share of the traffic" hint={`Compared with the other links from ${nodeName(from)}.`} value={edge.calls} min={0} max={10} step={0.5} text={`${Math.round((edge.calls / siblings) * 100)}%`} onChange={value => patchEdge(id, value)} />
        : <Range label={cache ? 'Lookups for each read' : roleOf(to) === 'store' ? 'Queries per request' : roleOf(to) === 'queue' ? 'Messages for each write' : 'Calls per request'} hint={roleOf(to) === 'store' ? 'Repeated queries in a loop often make this 20 or more.' : undefined} value={edge.calls} min={0} max={roleOf(to) === 'store' ? 50 : 10} step={roleOf(to) === 'store' ? 1 : 0.5} text={String(edge.calls)} onChange={value => patchEdge(id, value)} />}
    </Sheet>
  )
}

function LoadChart({ stack, result }: { stack: Stack; result: Result }) {
  const [W, H, L, R, T, B] = [340, 180, 48, 14, 14, 28]
  const max = result.capacity
  const points = useMemo(() => Array.from({ length: 48 }, (_, i) => { const rps = (max * (i + 0.5)) / 48; const at = evaluate(stack, rps); return { rps, ms: at.ms, p95: at.p95 } }).filter(point => Number.isFinite(point.p95)), [stack, max])
  if (points.length < 3) return null
  const top = Math.min(points[Math.floor(points.length * 0.9)].p95 * 1.6, points.at(-1)!.p95)
  const x = (rps: number) => L + (rps / max) * (W - L - R)
  const y = (ms: number) => T + (1 - Math.min(1, ms / top)) * (H - T - B)
  const path = (key: 'ms' | 'p95') => points.map(point => `${x(point.rps).toFixed(1)},${y(point[key]).toFixed(1)}`).join(' ')
  const here = stack.scenario.rps
  return <>
    <p className="mb-1 flex gap-5 text-sm text-zinc-300" aria-hidden>{([['Typical', 'var(--text-primary)', undefined], ['Slowest 5%', 'var(--text-muted)', '5 4']] as const).map(([label, color, dash]) => <span key={label} className="flex items-center gap-2"><svg width="24" height="6"><line x1="0" x2="24" y1="3" y2="3" stroke={color} strokeWidth="2.5" strokeDasharray={dash} /></svg>{label}</span>)}</p>
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Response time stays near ${time(points[0].ms)} and climbs as traffic nears ${short(max)} per second`}>
      {[0, top / 2, top].map(value => <g key={value}><line x1={L} x2={W - R} y1={y(value)} y2={y(value)} stroke="var(--surface-750)" /><text x={L - 6} y={y(value) + 4} fontSize="11" textAnchor="end" fill="var(--text-muted)">{value ? time(value) : 0}</text></g>)}
      {[0, 0.5, 1].map(part => <text key={part} x={x(max * part)} y={H - 8} fontSize="11" textAnchor={part === 1 ? 'end' : part ? 'middle' : 'start'} fill="var(--text-muted)">{part ? `${short(max * part)}/s` : '0'}</text>)}
      {here < max && <g><line x1={x(here)} x2={x(here)} y1={T} y2={H - B} stroke="var(--text-muted)" /><text x={x(here) + (here > max * 0.75 ? -5 : 5)} y={T + 8} fontSize="11" textAnchor={here > max * 0.75 ? 'end' : 'start'} fill="var(--text-secondary)">now</text></g>}
      <polyline fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeDasharray="5 4" points={path('p95')} /><polyline fill="none" stroke="var(--text-primary)" strokeWidth="2" points={path('ms')} />
    </svg>
  </>
}

function ResultsSheet({ stack, result, onClose }: { stack: Stack; result: Result; onClose: () => void }) {
  const tips = useMemo(() => (result.connected ? ideas(stack, result) : []), [stack, result])
  const notes = useMemo(() => warnings(stack, result), [stack, result])
  const slow = stack.nodes.find(node => node.id === result.bottleneck)
  const { reads, weight } = stack.scenario
  return (
    <Sheet title="Estimate" onClose={onClose}>
      {result.connected ? <>
        <p className="text-lg leading-snug">This stack can carry about <b className="tabular-nums">{short(result.capacity)} requests per second</b>.{slow && <> {nodeName(slow)} fills up first.</>}</p>
        <p className="mt-1 text-zinc-400">Plan for {short(result.capacity * 0.7)} at your busiest time. Above 70% the wait grows quickly.{Number.isFinite(result.inFlight) ? ` Right now about ${short(Math.max(result.inFlight, 0.01))} requests are in progress at once.` : ''}</p>
        <div className="mt-4"><h3 className="mb-1 font-bold">Response time as traffic grows</h3><LoadChart stack={stack} result={result} /></div>
        {tips.length > 0 && <section className="mt-5"><h3 className="font-bold">What would help most</h3>{tips.map(tip => <div key={tip.id} className="flex items-center gap-3 border-b border-surface-750 py-3"><div className="min-w-0 flex-1"><p className="font-semibold">{tip.title}</p><p className="text-sm text-zinc-400">{tip.why}</p><p className="mt-0.5 text-sm font-semibold tabular-nums">{short(result.capacity)} to {short(tip.capacity)} per second</p></div><button type="button" className="btn shrink-0" onClick={() => commit(tip.id === 'cache' ? arrange(tip.stack) : tip.stack)}>Apply</button></div>)}</section>}
      </> : <p>Link at least one backend to the users, and the estimate appears here.</p>}
      {notes.length > 0 && <section className="mt-6"><h3 className="font-bold">Worth knowing</h3><ul className="ticks text-[0.9375rem] text-zinc-300">{notes.map(note => <li key={note}>{note}</li>)}</ul></section>}
      <section className="mt-6"><h3 className="font-bold">Your traffic</h3>
        <Range label="Reads" hint="The rest are writes, which cost databases more." value={Math.round(reads * 100)} min={0} max={100} step={5} text={`${Math.round(reads * 100)}%`} onChange={value => patchScenario({ reads: value / 100 }, 'reads')} />
        <div className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="font-semibold">A typical query</span><span className="flex gap-2" role="group" aria-label="A typical query">{([[1, 'One row'], [5, 'Short list'], [50, 'Heavy report']] as const).map(([value, label]) => <button key={value} type="button" className="chip" aria-pressed={weight === value} onClick={() => patchScenario({ weight: value })}>{label}</button>)}</span></div>
      </section>
      <section className="mt-6"><h3 className="font-bold">Where the numbers come from</h3>
        <ul className="mt-1">{stack.nodes.filter(node => result.nodes[node.id]?.speed).map(node => <li key={node.id} className="border-b border-surface-750 py-2 text-sm"><span className="flex items-center justify-between gap-2"><b>{nodeName(node)}</b><BasisTag basis={result.nodes[node.id].speed!.basis} /></span><span className="text-zinc-400">{result.nodes[node.id].speed!.why}</span></li>)}</ul>
        <p className="mt-3 text-sm text-zinc-400">It also assumes 0.5 ms between parts and one after another calls. A short list costs 5 times a single row, a heavy report 50 times. The user’s own network is not counted. Treat all of this as a first guess, then <a className="underline underline-offset-4" href="#/guide/load-testing">test it</a>.</p>
      </section>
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
      {stack.nodes.length > 1 && <form className="flex gap-2" onSubmit={event => { event.preventDefault(); if (name.trim()) { saveStack(name.trim()); setSaved(savedStacks()) } }}><input className="field min-w-0 flex-1" aria-label="Name for this stack" maxLength={60} value={name} onChange={event => setName(event.target.value)} /><button className="btn" disabled={!name.trim()}>Save</button></form>}
      {saved.length > 0 && <section className="mt-4"><h3 className="font-bold">Saved on this device</h3>{saved.map(item => <div key={item.id} className="flex items-center border-b border-surface-750"><button type="button" className="min-h-14 flex-1 truncate text-left font-semibold" onClick={() => use(item.stack)}>{item.name}<span className="block text-sm font-normal text-zinc-400">{item.stack.nodes.length - 1} parts</span></button><button type="button" className="btn btn-quiet btn-icon size-11" aria-label={`Delete ${item.name}`} onClick={() => { deleteStack(item.id); setSaved(savedStacks()) }}><Trash2 size={18} /></button></div>)}</section>}
      <section className="mt-5"><h3 className="font-bold">Open a LazyStack code</h3><form className="mt-2 flex gap-2" onSubmit={event => { event.preventDefault(); openCode(code).then(onClose, problem => setError((problem as Error).message)) }}><input className="field min-w-0 flex-1 font-mono" placeholder="lazy1." aria-label="LazyStack code" aria-invalid={!!error} autoCapitalize="none" autoCorrect="off" spellCheck={false} value={code} onChange={event => { setCode(event.target.value); setError('') }} /><button className="btn" disabled={!code.trim()}>Open</button></form>{error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}</section>
      <section className="mt-5"><h3 className="font-bold">Templates</h3>{stack.nodes.length > 1 && <button type="button" className="row w-full text-left font-semibold" onClick={() => use(emptyStack())}>Empty stack</button>}{TEMPLATES.map(item => <button key={item.id} type="button" className="row w-full text-left" onClick={() => use(item.make())}><span className="min-w-0 flex-1"><span className="block font-semibold">{item.name}</span><span className="block text-sm text-zinc-400">{item.tagline}</span></span><ChevronRight size={18} className="shrink-0 text-zinc-500" aria-hidden /></button>)}</section>
    </Sheet>
  )
}

function ShareSheet({ stack, onClose }: { stack: Stack; onClose: () => void }) {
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
        <p className="text-sm text-zinc-400">Copies, cores and traffic stay in this app; they are not part of a project.</p>
      </>}
    </Sheet>
  )
}
