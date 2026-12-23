import { useDeferredValue, useMemo, useState } from 'react'
import { Check, ChevronRight, CircleAlert, TriangleAlert, Wand2 } from 'lucide-react'
import { GRADES, advice, autoSize, compare, cost, costText, devices, dollars, downtime, effort, functions, goals, grade, groups, memoryOf, peopleADay, peopleAtOnce, ranges, resize, serverSize, stages, uptime, working, type Rating, type Verdict } from '../analysis'
import { addPart, arrange, commit, endMerge, patchNode, patchScenario, patchTraffic, savedStacks, setHost } from '../builder/store'
import { APP_TYPES, CPU_GENERATIONS, DISTANCES, HOSTS, HOST_KINDS, NETWORKS, TEAMS, hostById, serviceOf, type HostKind } from '../data/planning'
import { DEFAULT_TRAFFIC, MAX_RPS, averageRps, dailyUsers, evaluate, hardwareOf, ideas, nodeName, roleOf, solve, warnings, type Goals, type Result, type Stack, type StackNode } from '../engine'
import { BasisTag, HostLogo, Logo, NumberField, Sheet, Stepper, rate, short, time } from '../ui'

// ---------------------------------------------------------------- traffic
/** Two figures on a log scale: 100 steps for every factor of ten. */
const toSlider = (value: number) => Math.round(Math.log10(Math.max(1, value)) * 100)
const fromSlider = (value: number) => { const number = 10 ** (value / 100); const size = 10 ** Math.max(0, Math.floor(Math.log10(number)) - 1); return Math.max(1, Math.round(number / size) * size) }

/** Users a day or requests per second: slide for a rough number, type for an exact one. */
export function TrafficInput({ stack, full = false }: { stack: Stack; full?: boolean }) {
  const { rps } = stack.scenario
  const traffic = stack.scenario.traffic ?? { ...DEFAULT_TRAFFIC, by: 'rps' as const }
  const users = traffic.by === 'users'
  const value = users ? traffic.daily : rps
  const max = users ? 1e9 : MAX_RPS
  const set = (next: number, merge = '') => (users ? patchTraffic({ daily: next }, undefined, merge) : patchTraffic({ by: 'rps' }, next, merge))
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <div className="segments max-w-80 flex-1" role="group" aria-label="Count traffic by">
          <button type="button" aria-pressed={users} onClick={() => { if (!users) patchTraffic({ by: 'users', daily: Math.min(1e9, Math.max(1, +dailyUsers(rps, traffic).toPrecision(2))) }) }}>Users a day</button>
          <button type="button" aria-pressed={!users} onClick={() => patchTraffic({ by: 'rps' })}>Requests/s</button>
        </div>
        <NumberField key={traffic.by} label={users ? 'Users a day' : 'Requests per second'} className="w-[6.75rem] shrink-0 text-base font-bold min-[360px]:w-[8.25rem]" value={value} min={1} max={max} onChange={next => { if (next !== undefined) set(next, 'traffic') }} onDone={endMerge} />
      </div>
      <input className="slider -my-1" type="range" min={0} max={users ? 900 : 700} value={toSlider(value)} aria-label={users ? 'Users a day, roughly' : 'Requests per second, roughly'} aria-valuetext={`${short(value)} ${users ? 'users a day' : 'requests per second'}`} onChange={event => set(fromSlider(+event.target.value), 'traffic')} onPointerUp={endMerge} />
      {full && users && <div className="divide-y divide-surface-750">
        <Field label="Actions each" hint="Taps, page views and saves in a day."><NumberField label="Actions each" className="w-24" value={traffic.actions} min={0.1} max={10000} onChange={next => patchTraffic({ actions: next }, undefined, 'actions')} onDone={endMerge} /></Field>
        <Field label="Requests for each action" hint="Often 2 to 5."><NumberField label="Requests for each action" className="w-24" value={traffic.requests} min={0.1} max={1000} onChange={next => patchTraffic({ requests: next }, undefined, 'requests')} onDone={endMerge} /></Field>
        <Field label="Busiest time" hint="How many times the average. 3 to 10 is common."><NumberField label="Busiest time" className="w-24" value={traffic.peak} min={1} max={100} onChange={next => patchTraffic({ peak: next }, undefined, 'peak')} onDone={endMerge} /></Field>
      </div>}
      {full && <p className="pt-2 text-sm text-zinc-400 tabular-nums">{users ? <>That is {short(averageRps(traffic))} requests per second on average and <b className="text-zinc-200">{short(rps)} at the busiest time</b>.</> : <>About {short(peopleAtOnce(rps))} people using it at the same moment, if each sends a request every two seconds.</>}</p>}
    </div>
  )
}
const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => <div className="flex min-h-14 items-center justify-between gap-3 py-2"><span className="min-w-0"><span className="block font-semibold">{label}</span>{hint && <span className="block text-sm text-zinc-400">{hint}</span>}</span>{children}</div>

// ---------------------------------------------------------------- hosting
const KINDS = Object.keys(HOST_KINDS) as HostKind[]
export const hostPrice = (id: string) => { const host = hostById.get(id)!; return host.kind === 'self' ? `about ${dollars(host.low)} power a month` : `${dollars(host.low)} to ${dollars(host.high)} a month` }

/** Choose where everything runs, or where one part runs. */
export function HostSheet({ stack, node, onClose }: { stack: Stack; node?: StackNode; onClose: () => void }) {
  const chosen = node ? node.host : stack.scenario.host
  const [kind, setKind] = useState<HostKind | ''>('')
  // A database or proxy cannot live on a platform that only runs functions.
  const possible = HOSTS.filter(host => !node || host.kind !== 'serverless' || ['server', 'job', 'client'].includes(roleOf(node)))
  const pick = (id: string | undefined) => { if (node) patchNode(node.id, { host: id }); else setHost(id); onClose() }
  return (
    <Sheet title={node ? `Where ${nodeName(node)} runs` : 'Where it runs'} onClose={onClose}>
      <div className="flex flex-wrap gap-2 pb-2" role="group" aria-label="Kind of hosting"><button type="button" className="chip" aria-pressed={!kind} onClick={() => setKind('')}>All</button>{KINDS.filter(item => possible.some(host => host.kind === item)).map(item => <button key={item} type="button" className="chip" aria-pressed={kind === item} onClick={() => setKind(item)}>{HOST_KINDS[item].short}</button>)}</div>
      {node && <button type="button" className="row w-full text-left" aria-pressed={!chosen} onClick={() => pick(undefined)}><HostLogo host={hostById.get(stack.scenario.host ?? '')} size={26} /><span className="flex-1"><span className="block font-semibold">Same as the rest</span><span className="block text-sm text-zinc-400">{hostById.get(stack.scenario.host ?? '')?.name ?? 'Nothing chosen yet'}</span></span>{!chosen && <Check size={20} aria-label="Chosen" />}</button>}
      {KINDS.filter(item => (!kind || kind === item) && possible.some(host => host.kind === item)).map(item => <section key={item} className="mt-4">
        <h3 className="font-bold">{HOST_KINDS[item].label}</h3>
        <p className="mt-0.5 text-sm text-zinc-400">{kind ? HOST_KINDS[item].about : ''} Good for {HOST_KINDS[item].good}.</p>
        {possible.filter(host => host.kind === item).map(host => <button key={host.id} type="button" className="row w-full text-left" aria-pressed={chosen === host.id} onClick={() => pick(host.id)}><HostLogo host={host} size={26} /><span className="min-w-0 flex-1"><span className="block font-semibold">{host.name}</span><span className="block text-sm text-zinc-400">{host.kind === 'serverless' ? `scales by itself, ${hostPrice(host.id)}` : `${host.cores} core${host.cores === 1 ? '' : 's'}, ${+(host.ramMb / 1024).toPrecision(2)} GB, ${hostPrice(host.id)}`}</span></span>{chosen === host.id && <Check size={20} aria-label="Chosen" />}</button>)}
      </section>)}
      {!node && chosen && <button type="button" className="btn mt-5 w-full" onClick={() => pick(undefined)}>No host yet</button>}
      <p className="mt-4 text-sm text-zinc-400">Prices are rough, from comparisons made in December 2026. Look at the provider’s own page before you decide. Names and logos belong to their owners.</p>
    </Sheet>
  )
}

// ---------------------------------------------------------------- results
export type Tab = 'speed' | 'traffic' | 'hosting' | 'devices' | 'plan'
const TABS: Array<[Tab, string]> = [['speed', 'Speed'], ['traffic', 'Traffic'], ['hosting', 'Hosting'], ['devices', 'Devices'], ['plan', 'Plan']]

export function ResultsSheet({ stack: latest, tab, onTab, onHost, onClose }: { stack: Stack; tab: Tab; onTab: (tab: Tab) => void; onHost: () => void; onClose: () => void }) {
  const stack = useDeferredValue(latest)
  const result = useMemo(() => solve(stack), [stack])
  return (
    <Sheet title="Estimate" onClose={onClose}>
      <div className="sticky -top-1 z-10 mb-3 bg-surface-900 py-1"><div className="segments" role="group" aria-label="Show">{TABS.map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => onTab(id)}>{label}</button>)}</div></div>
      {tab === 'traffic' ? <TrafficTab stack={latest} result={result} />
        : !result.connected ? <p>Link at least one backend to the users, and the estimate appears here.</p>
        : tab === 'speed' ? <SpeedTab stack={stack} result={result} /> : tab === 'hosting' ? <HostingTab stack={stack} result={result} onHost={onHost} /> : tab === 'devices' ? <DevicesTab stack={stack} result={result} /> : <PlanTab stack={stack} result={result} onHost={onHost} />}
    </Sheet>
  )
}
const H = ({ children }: { children: React.ReactNode }) => <h3 className="mt-6 font-bold">{children}</h3>
const span = ([low, high]: [number, number], show: (value: number) => string) => (show(low) === show(high) ? show(low) : `${show(low)} to ${show(high)}`)
const Bar = ({ name, value, share, hot }: { name: string; value: string; share: number; hot?: 'warm' | 'full' }) => <li className="bar-row"><span className="truncate font-semibold">{name}</span><span className={`tabular-nums ${hot === 'full' ? 'text-rose-300' : hot === 'warm' ? 'text-amber-300' : 'text-zinc-300'}`}>{value}</span><span className="bar" data-hot={hot} style={{ width: `${Math.max(0.6, Math.min(1, share) * 100)}%` }} /></li>

function SpeedTab({ stack, result }: { stack: Stack; result: Result }) {
  const range = useMemo(() => ranges(stack, result), [stack, result])
  const tips = useMemo(() => ideas(stack, result), [stack, result])
  const parts = useMemo(() => stages(stack, result), [stack, result])
  const [people, setPeople] = useState(false)
  const [said, setSaid] = useState('')
  const slow = stack.nodes.find(node => node.id === result.bottleneck)
  const loaded = stack.nodes.filter(node => Number.isFinite(result.nodes[node.id]?.capacity) && result.nodes[node.id].arriving > 0).sort((a, b) => result.nodes[b.id].load - result.nodes[a.id].load)
  const mark = grade(result)
  const size = () => { const next = autoSize(stack); if (next.changes.length) commit(next.stack); setSaid(next.stuck ? `More machines do not help ${next.stuck}. Cut its work, or add a cache or a queue.` : next.changes.length ? `Changed ${next.changes.join(', ')}.` : 'Every part is already at most 70% busy.') }
  return <>
    <div className="flex items-start gap-4">
      <p className="flex-1 text-lg leading-snug">{Number.isFinite(result.capacity) ? <>This stack can carry about <b className="tabular-nums">{short(result.capacity)} requests per second</b>.{slow && <> {nodeName(slow)} fills up first.</>}</> : 'Nothing here has a fixed limit; the platform adds copies as needed.'}</p>
      <p className="grid size-12 shrink-0 place-items-center rounded-lg border border-surface-650 text-xl font-extrabold" aria-label={`Grade ${mark}`}>{mark}</p>
    </div>
    {Number.isFinite(result.capacity) && <p className="mt-1 text-zinc-400 tabular-nums">Keeping 30% free, that is enough for about {short(peopleADay(stack, result))} users a day, or {short(peopleAtOnce(result.capacity * 0.7))} using it at the same moment.</p>}
    <dl className="rows mt-4 text-[0.9375rem]">
      <div><dt>Can carry</dt><dd className="tabular-nums">{rate(result.capacity)}<span className="block text-sm text-zinc-400">likely {span(range.capacity, rate)}</span></dd></div>
      {result.overloaded ? <div><dt>Right now</dt><dd>{short(stack.scenario.rps)} requests per second arrive. That is more than it can take, so the wait keeps growing.</dd></div> : <>
        <div><dt>Typical</dt><dd className="tabular-nums">{time(result.ms)}<span className="block text-sm text-zinc-400">likely {span(range.ms, time)}</span></dd></div>
        <div><dt>Slowest 5%</dt><dd className="tabular-nums">over {time(result.p95)}<span className="block text-sm text-zinc-400">likely {span(range.p95, time)}</span></dd></div>
        <div><dt>Slowest 1%</dt><dd className="tabular-nums">over {time(result.p99)}</dd></div>
        <div><dt>At once</dt><dd className="tabular-nums">{short(Math.max(result.inFlight, 0.01))} requests in progress</dd></div>
      </>}
    </dl>
    {Number.isFinite(result.capacity) && <><div className="mt-6 mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Response time under load</h3><div className="segments" role="group" aria-label="Count load by"><button type="button" aria-pressed={!people} onClick={() => setPeople(false)}>Requests</button><button type="button" aria-pressed={people} onClick={() => setPeople(true)}>People online</button></div></div><LoadChart stack={stack} result={result} people={people} /></>}
    <div className="mt-6 flex items-center justify-between gap-3"><h3 className="font-bold">How busy each part is</h3><button type="button" className="btn" onClick={size}><Wand2 size={18} />Auto-size</button></div>
    {said && <p role="status" className="mt-2 text-sm text-zinc-300">{said}</p>}
    <ul className="mt-2">{loaded.map(node => { const { load } = result.nodes[node.id]; return <Bar key={node.id} name={nodeName(node)} value={`${Math.round(load * 100)}%`} share={load} hot={load >= 1 ? 'full' : load >= 0.7 ? 'warm' : undefined} /> })}</ul>
    {parts.length > 0 && <><H>Where the time goes</H><ul className="mt-1">{parts.map(part => <Bar key={part.id} name={part.name} value={time(part.ms)} share={part.ms / Math.max(result.ms, 1e-9)} />)}</ul></>}
    {tips.length > 0 && <section><H>What would help most</H>{tips.map(tip => <div key={tip.id} className="flex items-center gap-3 border-b border-surface-750 py-3"><div className="min-w-0 flex-1"><p className="font-semibold">{tip.title}</p><p className="text-sm text-zinc-400">{tip.why}</p><p className="mt-0.5 text-sm font-semibold tabular-nums">{rate(result.capacity)} to {rate(tip.capacity)}</p></div><button type="button" className="btn shrink-0" onClick={() => commit(tip.id === 'cache' ? arrange(tip.stack) : tip.stack)}>Apply</button></div>)}</section>}
    <p className="mt-5 text-sm text-zinc-400">The grade needs both: {GRADES.map(([name, ms, rps]) => `${name} is under ${ms} ms and ${short(rps)}/s`).join('; ')}. The time includes 30 ms for the user’s network.</p>
    <Sources stack={stack} result={result} />
  </>
}

function Sources({ stack, result }: { stack: Stack; result: Result }) {
  return <section><H>Where the numbers come from</H>
    <ul className="mt-1">{stack.nodes.filter(node => result.nodes[node.id]?.speed).map(node => <li key={node.id} className="border-b border-surface-750 py-2 text-sm"><span className="flex items-center justify-between gap-2"><b>{nodeName(node)}</b><BasisTag basis={result.nodes[node.id].speed!.basis} /></span><span className="text-zinc-400">{result.nodes[node.id].speed!.why}</span></li>)}</ul>
    <p className="mt-3 text-sm text-zinc-400">Calls run one after another. A short list costs 5 times a single row, a heavy report 50 times. The likely range covers speeds that are off by a plausible amount. Treat all of this as a first guess, then <a className="underline underline-offset-4" href="#/guide/load-testing">test it</a>.</p>
  </section>
}

function TrafficTab({ stack, result }: { stack: Stack; result: Result }) {
  const { reads, weight, payloadKb = 12, distance = 'near' } = stack.scenario
  const type = APP_TYPES.find(item => Math.abs(item.reads - reads) < 0.001)
  return <>
    <TrafficInput stack={stack} full />
    {result.connected && Number.isFinite(result.capacity) && <p className="mt-3 tabular-nums">{result.overloaded ? 'This is more than the stack can carry.' : <>This uses {Math.round((stack.scenario.rps / result.capacity) * 100)}% of what the stack can carry.</>}</p>}
    <H>Kind of app</H>
    <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Kind of app">{APP_TYPES.map(item => <button key={item.id} type="button" className="chip" aria-pressed={type?.id === item.id} onClick={() => patchScenario({ reads: item.reads })}>{item.label}</button>)}</div>
    <p className="mt-2 text-sm text-zinc-400">{type ? `${type.about} Aim for answers within ${type.slow} ms.` : 'Your own mix.'}</p>
    <label className="block py-2"><span className="flex justify-between gap-3"><span className="font-semibold">Reads</span><output className="font-bold tabular-nums">{Math.round(reads * 100)}%</output></span><span className="block text-sm text-zinc-400">The rest are writes, which cost databases more.</span><input className="slider" type="range" min={0} max={100} value={Math.round(reads * 100)} onChange={event => patchScenario({ reads: +event.target.value / 100 }, 'reads')} onPointerUp={endMerge} /></label>
    <div className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="font-semibold">A typical query</span><span className="flex flex-wrap gap-2" role="group" aria-label="A typical query">{([[1, 'One row'], [5, 'Short list'], [50, 'Heavy report']] as const).map(([value, label]) => <button key={value} type="button" className="chip" aria-pressed={weight === value} onClick={() => patchScenario({ weight: value })}>{label}</button>)}</span></div>
    <Field label="Size of an answer" hint="In kilobytes, as sent."><NumberField label="Size of an answer in kilobytes" className="w-24" value={payloadKb} min={0.1} max={100000} onChange={next => patchScenario({ payloadKb: next }, 'payload')} onDone={endMerge} /></Field>
    <Field label="Your parts are in the" hint={`${DISTANCES[distance].ms} ms for each call between them.`}><select className="field max-w-40" aria-label="Distance between the parts" value={distance} onChange={event => patchScenario({ distance: event.target.value as keyof typeof DISTANCES })}><option value="near">same place</option><option value="zones">same region</option><option value="regions">other region</option></select></Field>
    <p className="mt-2 text-sm text-zinc-400">Tap a part to change how long your own code takes, or tap a link to set the queries for each request.</p>
  </>
}

function HostingTab({ stack, result, onHost }: { stack: Stack; result: Result; onHost: () => void }) {
  const host = hostById.get(stack.scenario.host ?? '')
  const places = groups(stack, result)
  const price = cost(stack, result)
  const up = uptime(stack, result)
  const free = functions(stack, result)
  const main = places.find(group => group.host && group.host.id === stack.scenario.host)
  const size = serverSize(stack, result)
  const hardware = host && host.kind !== 'serverless' ? hardwareOf(stack, host) : undefined
  const setHardware = (patch: Partial<NonNullable<typeof hardware>>, merge = '') => patchScenario({ hardware: { ...hardware!, ...patch } }, merge)
  const memory = stack.nodes.map(node => ({ node, mb: memoryOf(stack, node) })).filter(item => item.mb > 0).sort((a, b) => b.mb - a.mb)
  const mb = (value: number) => (value >= 1024 ? `${(value / 1024).toFixed(1)} GB` : `${Math.round(value)} MB`)
  const fits = !!size?.enough && !!hardware && hardware.cores >= size.cores && hardware.ramGb >= size.ramGb
  return <>
    <button type="button" className="row w-full text-left" onClick={onHost}><HostLogo host={host} size={30} /><span className="min-w-0 flex-1"><span className="block font-semibold">{host?.name ?? 'Choose where it runs'}</span><span className="block text-sm text-zinc-400">{host ? `${HOST_KINDS[host.kind].label}, ${hostPrice(host.id)}` : 'Cloud, serverless, bare metal or your own server'}</span></span><ChevronRight size={20} className="shrink-0 text-zinc-400" aria-hidden /></button>
    {host && <p className="mt-2 text-sm text-zinc-400">{HOST_KINDS[host.kind].about}</p>}
    <dl className="rows mt-4 text-[0.9375rem]">
      <div><dt>Cost a month</dt><dd className="tabular-nums">{price.known ? costText(price) : price.lines.length ? `${costText(price)} without the parts that have no host` : 'Choose a host first'}{price.lines.length > 1 && price.lines.map(line => <span key={line.name} className="block text-sm text-zinc-400">{line.name}: {costText(line)}</span>)}</dd></div>
      <div><dt>Uptime</dt><dd className="tabular-nums">{(up.share * 100).toFixed(2)}%<span className="block text-sm text-zinc-400">about {downtime(up.minutesPerYear)} down a year</span></dd></div>
      {up.single.length > 0 && <div><dt>Takes it all down</dt><dd>{up.single.map(nodeName).join(', ')}<span className="block text-sm text-zinc-400">Two copies on two servers fix that.</span></dd></div>}
    </dl>
    {main?.hardware && hardware && <>
      <H>Servers</H>
      <Stepper label="How many" value={main.servers} max={1000} onChange={value => patchScenario({ servers: value })} />
      <p className="text-sm text-zinc-400 tabular-nums">This traffic needs {main.needed === 1 ? 'one' : main.needed}. It keeps {main.busy < 10 ? +main.busy.toPrecision(2) : Math.round(main.busy)} core{main.busy === 1 ? '' : 's'} busy and needs {mb(main.memoryMb)} of memory.</p>
      {size && <div className="mt-3 flex items-center gap-3 border-y border-surface-750 py-3"><p className="flex-1"><span className="block font-semibold">{size.enough ? `One server with ${size.cores} core${size.cores === 1 ? '' : 's'} and ${size.ramGb} GB` : 'One server is not enough'}</span><span className="block text-sm text-zinc-400">{!size.enough ? 'Use several, or make each request cheaper.' : fits ? 'The smallest size that keeps it under 70% busy. Yours is large enough.' : 'The smallest size that keeps it under 70% busy.'}</span></p>{size.enough && (hardware.cores !== size.cores || hardware.ramGb !== size.ramGb) && <button type="button" className="btn shrink-0" onClick={() => patchScenario({ hardware: resize(hardware, size.cores, size.ramGb), servers: undefined })}>Use it</button>}</div>}
      <details className="group mt-2" open={host?.kind === 'self'}><summary className="flex min-h-12 items-center justify-between font-semibold">Size of each server<ChevronRight size={20} className="text-zinc-400 group-open:rotate-90" aria-hidden /></summary>
        <div className="divide-y divide-surface-750">
          <Stepper label="Cores" value={hardware.cores} max={512} onChange={cores => setHardware({ cores })} />
          <Field label="Memory (GB)"><NumberField label="Memory in GB" className="w-24" value={hardware.ramGb} min={0.25} max={8192} onChange={next => { if (next) setHardware({ ramGb: next }, 'ram') }} onDone={endMerge} /></Field>
          <Field label="Clock speed (GHz)"><NumberField label="Clock speed in GHz" className="w-24" value={hardware.ghz} min={0.5} max={8} onChange={next => { if (next) setHardware({ ghz: next }, 'ghz') }} onDone={endMerge} /></Field>
          <label className="block py-3"><span className="font-semibold">Processor</span><select className="field mt-1 w-full" value={CPU_GENERATIONS.reduce((best, item) => (Math.abs(item.ipc - hardware.ipc) < Math.abs(best.ipc - hardware.ipc) ? item : best)).ipc} onChange={event => setHardware({ ipc: +event.target.value })}>{CPU_GENERATIONS.map(item => <option key={item.ipc} value={item.ipc}>{item.label}</option>)}</select></label>
          <label className="flex min-h-14 items-center justify-between gap-3"><span><span className="block font-semibold">Two threads per core</span><span className="block text-sm text-zinc-400">Adds about a quarter.</span></span><input type="checkbox" className="size-6 accent-current" checked={hardware.smt} onChange={event => setHardware({ smt: event.target.checked })} /></label>
          <Field label="Cost a month ($)" hint="For each server."><NumberField label="Cost of each server in dollars a month" className="w-24" value={hardware.cost} min={0} max={1e6} onChange={next => { if (next !== undefined) setHardware({ cost: next }, 'cost') }} onDone={endMerge} /></Field>
        </div>
        {stack.scenario.hardware && <button type="button" className="btn mt-2 w-full" onClick={() => patchScenario({ hardware: undefined })}>Back to the usual size</button>}
      </details>
    </>}
    {free.length > 0 && <><H>At the busiest time</H>{free.map(item => <div key={item.node.id} className="border-b border-surface-750 py-2"><p className="font-semibold">{nodeName(item.node)}</p><p className="text-sm text-zinc-400 tabular-nums">{item.copies} {item.copies === 1 ? 'copy runs' : 'copies run'} at once with {item.memoryMb} MB each, if one copy takes one request at a time. A cold start takes about {time(item.coldMs)}.</p></div>)}</>}
    {memory.length > 0 && <><H>Memory</H><ul className="mt-1">{memory.map(({ node, mb: value }) => <Bar key={node.id} name={nodeName(node)} value={mb(value)} share={value / memory[0].mb} />)}</ul></>}
    <Places stack={stack} />
    <p className="mt-5 text-sm text-zinc-400"><BasisTag basis="assumed" /> Prices, memory and uptime are rough estimates, not measurements. Uptime counts one copy as up 99.5% of the time and one server 99.9%.</p>
  </>
}
/** What runs where, with the provider's own databases named as such. */
function Places({ stack }: { stack: Stack }) {
  const list = stack.nodes.filter(node => node.kind === 'db' && serviceOf(node.ref).managed || node.host)
  if (!list.length) return null
  return <><H>Somewhere else</H>{list.map(node => <p key={node.id} className="flex min-h-12 items-center gap-3 border-b border-surface-750">{node.kind === 'db' && serviceOf(node.ref).managed ? <Logo id={node.ref} kind="db" size={22} /> : <HostLogo host={hostById.get(node.host!)} size={22} />}<span className="flex-1 truncate font-semibold">{nodeName(node)}</span><span className="text-sm text-zinc-400">{node.kind === 'db' && serviceOf(node.ref).managed ? 'run by its provider' : hostById.get(node.host!)!.name}</span></p>)}</>
}

const RATING: Record<Rating, string> = { good: 'Good', fair: 'Needs work', poor: 'Slow' }
const Mark = ({ state, label }: { state: 'good' | 'fair' | 'poor'; label: string }) => { const Icon = state === 'good' ? Check : state === 'fair' ? TriangleAlert : CircleAlert; return <span className={`flex shrink-0 items-center gap-1.5 text-sm font-semibold ${state === 'poor' ? 'text-rose-300' : state === 'fair' ? 'text-amber-300' : 'text-zinc-200'}`}><Icon size={16} aria-hidden />{label}</span> }

function DevicesTab({ stack, result }: { stack: Stack; result: Result }) {
  const { network = 'mix' } = stack.scenario
  const list = devices(stack, result)
  return <>
    <label className="flex items-center justify-between gap-3"><span className="font-semibold">Your users are on</span><select className="field" value={network} onChange={event => patchScenario({ network: event.target.value })}>{Object.entries(NETWORKS).map(([id, item]) => <option key={id} value={id}>{item.label}{item.link ? ` (${item.link.rtt} ms, ${item.link.mbps} Mbps)` : ''}</option>)}</select></label>
    {!list.length && <p className="mt-5 text-zinc-400">Add a web or mobile app to see how fast its first screen appears.</p>}
    {list.map(item => <section key={item.id} className="mt-6">
      <div className="flex items-center gap-3"><Logo id={item.ref} kind="tech" size={24} /><h3 className="min-w-0 flex-1 truncate font-bold">{item.name}</h3><Mark state={item.rating} label={RATING[item.rating]} /></div>
      <dl className="rows mt-2 text-[0.9375rem]">
        <div><dt>{item.kind === 'app' ? 'Start to first data' : 'First view'}</dt><dd className="tabular-nums">{Number.isFinite(item.loadMs) ? time(item.loadMs) : 'The server is overloaded'}<span className="block text-sm text-zinc-400">good is under {item.kind === 'app' ? '2' : '2.5'} s, slow is over 4 s</span></dd></div>
        {item.kind === 'page' && <div><dt>Answer to a tap</dt><dd className="tabular-nums">{time(item.tapMs)}<span className="block text-sm text-zinc-400">good is under 200 ms</span></dd></div>}
        <div><dt>{item.kind === 'app' ? 'Download' : 'JavaScript'}</dt><dd className="tabular-nums">{item.kind === 'app' ? `about ${item.appMb} MB` : `about ${Math.round(item.kb)} KB`}</dd></div>
        <div><dt>How</dt><dd>{item.how}. Most of the wait is {item.most}.</dd></div>
        {list.length > 1 && <div><dt>Share of traffic</dt><dd className="tabular-nums">{Math.round(item.share * 100)}%</dd></div>}
      </dl>
    </section>)}
    {list.length > 0 && <p className="mt-5 text-sm text-zinc-400"><BasisTag basis="assumed" /> A first visit with nothing stored yet, 90 KB of your own code and 120 KB of styles, fonts and images. The limits for pages are Google’s Web Vitals.</p>}
  </>
}

const VERDICT: Record<Verdict, ['good' | 'fair' | 'poor', string]> = { met: ['good', 'Met'], risk: ['fair', 'At risk'], missed: ['poor', 'Missed'] }
function PlanTab({ stack, result, onHost }: { stack: Stack; result: Result; onHost: () => void }) {
  const wanted = stack.scenario.goals ?? {}
  const range = useMemo(() => ranges(stack, result), [stack, result])
  const checks = goals(stack, result, range)
  const work = effort(stack, result)
  const tips = advice(stack, result)
  const notes = warnings(stack, result)
  const saved = useMemo(savedStacks, [])
  const [other, setOther] = useState('')
  const versus = saved.find(item => item.id === other)
  const rows = useMemo(() => (versus ? compare(stack, versus.stack, { rate, time }) : []), [stack, versus])
  const set = (patch: Goals) => patchScenario({ goals: { ...wanted, ...patch } }, 'goals')
  const goalField = (label: string, key: keyof Goals, max: number) => <Field label={label}><NumberField label={label} className="w-28" placeholder="none" value={wanted[key]} min={1} max={max} onChange={value => set({ [key]: value })} onDone={endMerge} /></Field>
  return <>
    <h3 className="font-bold">Your goals</h3>
    <div className="divide-y divide-surface-750">{goalField('Dollars a month, at most', 'cost', 1e7)}{goalField('Slowest 5% within (ms)', 'p95', 60000)}{goalField('Built within (weeks)', 'weeks', 520)}</div>
    {checks.length > 0 && <ul className="mt-2" aria-live="polite">{checks.map(goal => <li key={goal.key} className="flex items-center gap-3 border-b border-surface-750 py-2"><span className="min-w-0 flex-1"><span className="block font-semibold">{goal.name}</span><span className="block text-sm text-zinc-400 tabular-nums">{goal.actual}</span></span><Mark state={VERDICT[goal.verdict][0]} label={VERDICT[goal.verdict][1]} /></li>)}</ul>}
    <H>Building it</H>
    <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Team">{(Object.keys(TEAMS) as Array<keyof typeof TEAMS>).map(id => <button key={id} type="button" className="chip" aria-pressed={(stack.scenario.team ?? 'solo') === id} onClick={() => patchScenario({ team: id })}>{TEAMS[id].label}</button>)}</div>
    <dl className="rows mt-3 text-[0.9375rem]">
      <div><dt>First version</dt><dd className="tabular-nums">about {Math.max(1, Math.round(work.weeks))} week{Math.round(work.weeks) > 1 ? 's' : ''}<span className="block text-sm text-zinc-400">{Math.round(work.days)} working days, before design and testing with users</span></dd></div>
      <div><dt>Ease of coding</dt><dd className="tabular-nums">{work.comfort.toFixed(1)} of 10</dd></div>
      <div><dt>Upkeep</dt><dd className="tabular-nums">{work.upkeep.toFixed(1)} of 10<span className="block text-sm text-zinc-400">{work.services} service{work.services === 1 ? '' : 's'}, {work.containers} container{work.containers === 1 ? '' : 's'}</span></dd></div>
    </dl>
    {tips.length > 0 && <><H>Advice</H><ul>{tips.map(tip => <li key={tip.text} className="flex items-center gap-3 border-b border-surface-750 py-3 text-[0.9375rem]"><span className="flex-1">{tip.text}</span>{tip.fix && <button type="button" className="btn shrink-0" onClick={() => { if (tip.fix!.host) onHost(); else if (tip.fix!.part) addPart(tip.fix!.part) }}>{tip.fix.label}</button>}</li>)}</ul></>}
    {notes.length > 0 && <><H>Worth knowing</H><ul className="ticks text-[0.9375rem] text-zinc-300">{notes.map(note => <li key={note}>{note}</li>)}</ul></>}
    <H>Compare</H>
    {saved.length ? <select className="field mt-2 w-full" aria-label="Compare with a saved stack" value={other} onChange={event => setOther(event.target.value)}><option value="">Compare with a saved stack…</option>{saved.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select> : <p className="mt-1 text-zinc-400">Save a stack first, then change this one and compare the two here.</p>}
    {versus && <table className="mt-3 w-full text-left text-[0.9375rem] tabular-nums"><thead><tr className="text-sm text-zinc-400"><th className="py-2 font-medium">Same traffic</th><th className="py-2 font-medium">This one</th><th className="py-2 font-medium">{versus.name}</th></tr></thead><tbody>{rows.map(row => <tr key={row.name} className="border-t border-surface-750 align-top"><th className="py-2 pr-2 font-semibold">{row.name}</th>{(['a', 'b'] as const).map(side => <td key={side} className={`py-2 pr-2 ${row.better === side ? 'font-bold' : 'text-zinc-400'}`}><span className="flex items-start gap-1">{row[side]}{row.better === side && <Check size={15} className="mt-1 shrink-0" aria-label="better" />}</span></td>)}</tr>)}</tbody></table>}
    <H>How it is worked out</H>
    <ol>{working(stack, result).map(step => <li key={step.name} className="border-b border-surface-750 py-2 text-sm"><span className="flex justify-between gap-3"><b>{step.name}</b><b className="shrink-0 tabular-nums">{step.value}</b></span><span className="text-zinc-400 tabular-nums">{step.how}</span></li>)}</ol>
    <p className="mt-5 text-sm text-zinc-400"><BasisTag basis="assumed" /> Build time, ease and upkeep are judgements. Use them to compare stacks, not to promise a date.</p>
  </>
}

function LoadChart({ stack, result, people }: { stack: Stack; result: Result; people: boolean }) {
  const [W, H0, L, R, T, B] = [340, 180, 48, 14, 14, 28]
  const max = result.capacity
  const points = useMemo(() => Array.from({ length: 48 }, (_, i) => { const rps = (max * (i + 0.5)) / 48; const at = evaluate(stack, rps); return { rps, ms: at.ms, p95: at.p95 } }).filter(point => Number.isFinite(point.p95)), [stack, max])
  if (points.length < 3) return null
  const top = Math.min(points[Math.floor(points.length * 0.9)].p95 * 1.6, points.at(-1)!.p95)
  const x = (rps: number) => L + (rps / max) * (W - L - R)
  const y = (ms: number) => T + (1 - Math.min(1, ms / top)) * (H0 - T - B)
  const path = (key: 'ms' | 'p95') => points.map(point => `${x(point.rps).toFixed(1)},${y(point[key]).toFixed(1)}`).join(' ')
  const here = stack.scenario.rps
  const at = (value: number) => (people ? short(peopleAtOnce(value)) : `${short(value)}/s`)
  return <>
    <p className="mb-1 flex gap-5 text-sm text-zinc-300" aria-hidden>{([['Typical', 'var(--text-primary)', undefined], ['Slowest 5%', 'var(--text-muted)', '5 4']] as const).map(([label, color, dash]) => <span key={label} className="flex items-center gap-2"><svg width="24" height="6"><line x1="0" x2="24" y1="3" y2="3" stroke={color} strokeWidth="2.5" strokeDasharray={dash} /></svg>{label}</span>)}</p>
    <svg viewBox={`0 0 ${W} ${H0}`} className="w-full" role="img" aria-label={`Response time stays near ${time(points[0].ms)} and climbs as load nears ${people ? `${at(max)} people at once` : `${short(max)} requests per second`}`}>
      {[0, top / 2, top].map(value => <g key={value}><line x1={L} x2={W - R} y1={y(value)} y2={y(value)} stroke="var(--surface-750)" /><text x={L - 6} y={y(value) + 4} fontSize="11" textAnchor="end" fill="var(--text-muted)">{value ? time(value) : 0}</text></g>)}
      {[0, 0.5, 1].map(part => <text key={part} x={x(max * part)} y={H0 - 8} fontSize="11" textAnchor={part === 1 ? 'end' : part ? 'middle' : 'start'} fill="var(--text-muted)">{part ? at(max * part) : '0'}</text>)}
      {here < max && <g><line x1={x(here)} x2={x(here)} y1={T} y2={H0 - B} stroke="var(--text-muted)" /><text x={x(here) + (here > max * 0.75 ? -5 : 5)} y={T + 8} fontSize="11" textAnchor={here > max * 0.75 ? 'end' : 'start'} fill="var(--text-secondary)">now</text></g>}
      <polyline fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeDasharray="5 4" points={path('p95')} /><polyline fill="none" stroke="var(--text-primary)" strokeWidth="2" points={path('ms')} />
    </svg>
  </>
}
