import { useDeferredValue, useMemo, useState } from 'react'
import { Check, ChevronRight, Plus, Rocket, Wand2 } from 'lucide-react'
import { GRADES, advice, autoSize, compare, cost, costText, devices, downtime, effort, functions, goals, grade, groups, memoryOf, peopleADay, peopleAtOnce, ranges, resize, serverSize, uptime, working, type Rating, type Verdict } from '../../../src/planner/analysis'
import { loadTest } from '../builder/export'
import { addPart, amountOf, arrange, commit, countBy, endMerge, patchHardware, patchScenario, patchTraffic, savedStacks, setAmount, setPlace, suggestName } from '../builder/store'
import { HOST_KINDS } from '../../../src/planner/data/hosts'
import { cityOf } from '../../../src/planner/data/places'
import { APP_TYPES, DISTANCES, TEAMS, serviceOf } from '../../../src/planner/data/planning'
import { talkName } from '../../../src/planner/data/protocols'
import { MAX_RPS, crowds, evaluate, findHost, hardwareOf, ideas, nodeName, solve, trafficOf, warnings, type Goals, type Result, type Stack, type StackNode } from '../../../src/planner/engine'
import { journey, outside } from '../../../src/planner/journey'
import { effects, readiness, type Fix, type State } from '../../../src/planner/outlook'
import { canShare, saveFile, shareText } from '../phone'
import { Bar, BasisTag, Field, H, HostLogo, Logo, Mark, NumberField, Range, Segments, Sheet, Stepper, percent, rate, short, time } from '../ui'
import { Journey, percentileNote } from './Journey'
import { HardwareFields, hostAndCity, hostPrice } from './Where'

// ---------------------------------------------------------------- traffic
/** Two figures on a log scale: 100 steps for every factor of ten. */
const toSlider = (value: number) => Math.round(Math.log10(Math.max(1, value)) * 100)
const fromSlider = (value: number) => { const number = 10 ** (value / 100); const size = 10 ** Math.max(0, Math.floor(Math.log10(number)) - 1); return Math.max(1, Math.round(number / size) * size) }

/** Users a day or requests per second: slide for a rough number, type for an exact one. With `node` it is the part of one group. */
export function TrafficInput({ stack, node }: { stack: Stack; node?: StackNode }) {
  const { by, daily } = trafficOf(stack)
  const users = by === 'users'
  const amount = node ? amountOf(stack, node.id) : users ? daily : stack.scenario.rps
  const value = users ? Math.max(1, Math.round(amount)) : amount < 100 ? +amount.toPrecision(2) : Math.round(amount)
  const max = users ? 1e9 : MAX_RPS
  const least = node && !users ? 0.01 : 1
  const set = (next: number, merge = '') => (node ? setAmount(node.id, next, `${merge}-${node.id}`) : users ? patchTraffic({ daily: next }, undefined, merge) : patchTraffic({ by: 'rps' }, next, merge))
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <Segments className="max-w-80 flex-1" label="Count traffic by" value={by} options={[['users', 'Users a day'], ['rps', 'Requests/s']]} onChange={countBy} />
        <NumberField key={by} label={users ? 'Users a day' : 'Requests per second'} className="w-[6.75rem] shrink-0 text-base font-bold min-[360px]:w-[8.25rem]" value={value} min={least} max={max} onChange={next => { if (next !== undefined) set(next, 'traffic') }} onDone={endMerge} />
      </div>
      <input className="slider -my-1" type="range" min={0} max={users ? 900 : 700} value={toSlider(value)} aria-label={users ? 'Users a day, roughly' : 'Requests per second, roughly'} aria-valuetext={`${short(value)} ${users ? 'users a day' : 'requests per second'}`} onChange={event => set(fromSlider(+event.target.value), 'traffic')} onPointerUp={endMerge} />
    </div>
  )
}
/** What a group makes of its numbers, in one line. */
export function CrowdLine({ stack, user }: { stack: Stack; user: string }) {
  const crowd = crowds(stack).find(item => item.node.id === user)
  if (!crowd) return null
  const { talk, load, online } = crowd
  const what = talk.api.id === 'link' ? 'messages' : talk.api.id === 'graphql' ? 'queries' : 'requests'
  return <p className="text-sm text-zinc-400 tabular-nums">About <b className="text-zinc-200">{short(load.calls)} {what} per second</b> at the busiest time, from {short(online)} people online at once.</p>
}

// ---------------------------------------------------------------- results
export type Tab = 'speed' | 'traffic' | 'hosting' | 'devices' | 'plan'
const TABS: Array<[Tab, string]> = [['speed', 'Speed'], ['traffic', 'Traffic'], ['hosting', 'Hosting'], ['devices', 'Devices'], ['plan', 'Plan']]

export function ResultsSheet({ stack: latest, tab, onTab, onHost, onOpen, onClose }: { stack: Stack; tab: Tab; onTab: (tab: Tab) => void; onHost: Host; onOpen: (id: string) => void; onClose: () => void }) {
  const stack = useDeferredValue(latest)
  const result = useMemo(() => solve(stack), [stack])
  return (
    <Sheet title="Estimate" page={tab} onClose={onClose}>
      <div className="sticky -top-1 z-10 mb-3 bg-surface-900 py-1"><div className="segments" role="group" aria-label="Show">{TABS.map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => onTab(id)}>{label}</button>)}</div></div>
      {tab === 'traffic' ? <TrafficTab stack={latest} result={result} onOpen={onOpen} />
        : !result.connected ? <p>Link at least one backend to the users, and the estimate appears here.</p>
        : tab === 'speed' ? <SpeedTab stack={stack} result={result} /> : tab === 'hosting' ? <HostingTab stack={stack} result={result} onHost={onHost} onOpen={onOpen} /> : tab === 'devices' ? <DevicesTab stack={stack} result={result} /> : <PlanTab stack={stack} result={result} onHost={onHost} onOpen={onOpen} />}
    </Sheet>
  )
}
/** Opens the hosts, or straight away the complete setups. */
type Host = (setups?: boolean) => void
/** Carries out a piece of advice with one tap. */
export function FixButton({ fix, onHost, onOpen }: { fix: Fix | undefined; onHost: () => void; onOpen: (id: string) => void }) {
  if (!fix) return null
  return <button type="button" className="btn shrink-0" onClick={() => { if (fix.host) onHost(); else if (fix.open) onOpen(fix.open); else if (fix.part) addPart(fix.part); else if (fix.stack) commit(fix.stack) }}>{fix.label}</button>
}
export const STATE: Record<State, string> = { good: 'Fine', fair: 'Look at it', poor: 'Act on it' }
const span = ([low, high]: [number, number], show: (value: number) => string) => (show(low) === show(high) ? show(low) : `${show(low)} to ${show(high)}`)
function SpeedTab({ stack, result }: { stack: Stack; result: Result }) {
  const range = useMemo(() => ranges(stack, result), [stack, result])
  const tips = useMemo(() => ideas(stack, result), [stack, result])
  const way = useMemo(() => (Number.isFinite(result.ms) ? outside(journey(stack, result)) : 0), [stack, result])
  const [people, setPeople] = useState(false)
  const [said, setSaid] = useState('')
  const slow = stack.nodes.find(node => node.id === result.bottleneck)
  const loaded = stack.nodes.filter(node => Number.isFinite(result.nodes[node.id]?.capacity) && result.nodes[node.id].arriving > 0).sort((a, b) => result.nodes[b.id].load - result.nodes[a.id].load)
  const mark = grade(stack, result)
  const size = () => { const next = autoSize(stack); if (next.changes.length) commit(next.stack); setSaid(next.stuck ? `More machines do not help ${next.stuck}. Cut its work, or add a cache or a queue.` : next.changes.length ? `Changed ${next.changes.join(', ')}.` : 'Every part is already at most 70% busy.') }
  return <>
    <div className="flex items-start gap-4">
      <p className="flex-1 text-lg leading-snug">{Number.isFinite(result.capacity) ? <>This stack can carry about <b className="tabular-nums">{short(result.capacity)} requests per second</b>.{slow && <> {nodeName(slow)} fills up first.</>}</> : 'Nothing here has a fixed limit; the platform adds copies as needed.'}</p>
      <p className="grid size-12 shrink-0 place-items-center rounded-lg border border-surface-650 text-xl font-extrabold" aria-label={`Grade ${mark}`}>{mark}</p>
    </div>
    {Number.isFinite(result.capacity) && <p className="mt-1 text-zinc-400 tabular-nums">Keeping 30% free, that is enough for about {short(peopleADay(stack, result))} users a day, or {short(peopleAtOnce(stack, result.capacity * 0.7))} using it at the same moment.</p>}
    <dl className="rows mt-4 text-[0.9375rem]">
      <div><dt>Can carry</dt><dd className="tabular-nums">{rate(result.capacity)}<span className="block text-sm text-zinc-400">likely {span(range.capacity, rate)}</span></dd></div>
      {result.overloaded ? <div><dt>Right now</dt><dd>{short(stack.scenario.rps)} requests per second arrive. That is more than it can take, so the wait keeps growing.</dd></div> : <>
        {([['p50', 'Half are faster'], ['p95', '95 of 100 are faster'], ['p99', '99 of 100 are faster']] as const).map(([key, about]) => <div key={key}><dt>{key}</dt><dd className="tabular-nums">{time(result[key])}<span className="block text-sm text-zinc-400">{about}, likely {span(range[key], time)}</span></dd></div>)}
        <div><dt>Average</dt><dd className="tabular-nums">{time(result.ms)}{way > 0 && <span className="block text-sm text-zinc-400">{time(way)} on the way, {time(Math.max(0, result.ms - way))} in your stack</span>}</dd></div>
        <div><dt>At once</dt><dd className="tabular-nums">{short(Math.max(result.inFlight, 0.01))} requests in progress</dd></div>
      </>}
    </dl>
    {Number.isFinite(result.capacity) && <><div className="mt-6 mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Response time under load</h3><div className="segments" role="group" aria-label="Count load by"><button type="button" aria-pressed={!people} onClick={() => setPeople(false)}>Requests</button><button type="button" aria-pressed={people} onClick={() => setPeople(true)}>People online</button></div></div><LoadChart stack={stack} result={result} people={people} /></>}
    {!result.overloaded && <Journey stack={stack} result={result} />}
    <div className="mt-6 flex items-center justify-between gap-3"><h3 className="font-bold">How busy each part is</h3><button type="button" className="btn" onClick={size}><Wand2 size={18} />Auto-size</button></div>
    {said && <p role="status" className="mt-2 text-sm text-zinc-300">{said}</p>}
    <ul className="mt-2">{loaded.map(node => { const { load } = result.nodes[node.id]; return <Bar key={node.id} name={nodeName(node)} value={percent(load)} share={load} hot={load >= 1 ? 'full' : load >= 0.7 ? 'warm' : undefined} /> })}</ul>
    {tips.length > 0 && <section><H>What would help most</H>{tips.map(tip => <div key={tip.id} className="flex items-center gap-3 border-b border-surface-750 py-3"><div className="min-w-0 flex-1"><p className="font-semibold">{tip.title}</p><p className="text-sm text-zinc-400">{tip.why}</p><p className="mt-0.5 text-sm font-semibold tabular-nums">{rate(result.capacity)} to {rate(tip.capacity)}</p></div><button type="button" className="btn shrink-0" onClick={() => commit(tip.id === 'cache' ? arrange(tip.stack) : tip.stack)}>Apply</button></div>)}</section>}
    {!result.overloaded && <Measured stack={stack} result={result} />}
    <p className="mt-5 text-sm text-zinc-400">The grade needs both: {GRADES.map(([name, ms, rps]) => `${name} is under ${ms} ms and ${short(rps)}/s`).join('; ')}. It counts p95, the distance to your server and 30 ms for a user on broadband.</p>
    <Sources stack={stack} result={result} />
  </>
}

/** The way from these estimates to real numbers. */
function Measured({ stack, result }: { stack: Stack; result: Result }) {
  const file = `${suggestName(stack).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-stack'}-load-test.js`
  return <section><H>The real p50, p95 and p99</H>
    <p className="mt-1 text-[0.9375rem] text-zinc-300">{percentileNote(stack)}</p>
    <p className="mt-2 text-sm text-zinc-400">These are estimates. This script for k6 sends the same traffic to your real app, the way each group of users talks to it, and prints the three numbers.</p>
    <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn" onClick={() => saveFile(file, 'text/javascript', loadTest(stack, result))}>Save the test</button>{canShare && <button type="button" className="btn" onClick={() => shareText('Load test', loadTest(stack, result))}>Send it</button>}<a className="btn btn-quiet" href="#/guide/load-testing">How to run it</a></div>
  </section>
}

function Sources({ stack, result }: { stack: Stack; result: Result }) {
  return <section><H>Where the numbers come from</H>
    <ul className="mt-1">{stack.nodes.filter(node => result.nodes[node.id]?.speed).map(node => <li key={node.id} className="border-b border-surface-750 py-2 text-sm"><span className="flex items-center justify-between gap-2"><b>{nodeName(node)}</b><BasisTag basis={result.nodes[node.id].speed!.basis} /></span><span className="text-zinc-400">{result.nodes[node.id].speed!.why}</span></li>)}</ul>
    <p className="mt-3 text-sm text-zinc-400">Calls run one after another. A short list costs 5 times a single row, a heavy report 50 times. The likely range covers speeds that are off by a plausible amount. Treat all of this as a first guess, then <a className="underline underline-offset-4" href="#/guide/load-testing">test it</a>.</p>
  </section>
}

function TrafficTab({ stack, result, onOpen }: { stack: Stack; result: Result; onOpen: (id: string) => void }) {
  const { reads, weight, payloadKb = 12, distance = 'near', place } = stack.scenario
  const { by, peak } = trafficOf(stack)
  const type = APP_TYPES.find(item => Math.abs(item.reads - reads) < 0.001)
  return <>
    <TrafficInput stack={stack} />
    {by === 'users' && <Field label="Busiest time" hint="How many times the average. 3 to 10 is common."><NumberField label="Busiest time" className="w-24" value={peak} min={1} max={100} onChange={next => patchTraffic({ peak: next }, undefined, 'peak')} onDone={endMerge} /></Field>}
    <H>Who sends it</H>
    {crowds(stack).map(({ node, talk, load, daily }) => <button key={node.id} type="button" className="row w-full text-left" onClick={() => onOpen(node.id)}><Logo id={node.ref} kind="users" size={22} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{nodeName(node)}</span><span className="block truncate text-sm text-zinc-400 tabular-nums">{talkName(talk.api, talk.live)}, {short(daily)} a day, {short(load.calls)} per second</span></span><ChevronRight size={18} className="shrink-0 text-zinc-500" aria-hidden /></button>)}
    {result.connected && Number.isFinite(result.capacity) && <p className="mt-3 tabular-nums">{result.overloaded ? 'This is more than the stack can carry.' : <>This uses {Math.round((stack.scenario.rps / result.capacity) * 100)}% of what the stack can carry.</>}</p>}
    <H>Kind of app</H>
    <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Kind of app">{APP_TYPES.map(item => <button key={item.id} type="button" className="chip" aria-pressed={type?.id === item.id} onClick={() => patchScenario({ reads: item.reads })}>{item.label}</button>)}</div>
    <p className="mt-2 text-sm text-zinc-400">{type ? `${type.about} Aim for answers within ${type.slow} ms.` : 'Your own mix.'}</p>
    <Range label="Reads" hint="The rest are writes, which cost databases more." value={Math.round(reads * 100)} min={0} max={100} text={`${Math.round(reads * 100)}%`} onChange={value => patchScenario({ reads: value / 100 }, 'reads')} onDone={endMerge} />
    <div className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="font-semibold">A typical query</span><span className="flex flex-wrap gap-2" role="group" aria-label="A typical query">{([[1, 'One row'], [5, 'Short list'], [50, 'Heavy report']] as const).map(([value, label]) => <button key={value} type="button" className="chip" aria-pressed={weight === value} onClick={() => patchScenario({ weight: value })}>{label}</button>)}</span></div>
    <Field label="Size of an answer" hint="In kilobytes, as sent. A group of users can have its own."><NumberField label="Size of an answer in kilobytes" className="w-24" value={payloadKb} min={0.1} max={100000} onChange={next => patchScenario({ payloadKb: next }, 'payload')} onDone={endMerge} /></Field>
    <Field label="Your parts are in the" hint={place ? `In ${cityOf(place)}, ${DISTANCES[distance].ms} ms for each call between them.` : `${DISTANCES[distance].ms} ms for each call between them.`}><select className="field max-w-40" aria-label="Distance between the parts" value={distance} onChange={event => patchScenario({ distance: event.target.value as keyof typeof DISTANCES })}><option value="near">same place</option><option value="zones">same region</option>{(!place || distance === 'regions') && <option value="regions">other region</option>}</select></Field>
    <p className="mt-2 text-sm text-zinc-400">Tap a part to change how long your own code takes, or tap a link to set the queries for each request.</p>
  </>
}

function HostingTab({ stack, result, onHost, onOpen }: { stack: Stack; result: Result; onHost: Host; onOpen: (id: string) => void }) {
  const { place } = stack.scenario
  const host = findHost(stack, stack.scenario.host)
  const places = groups(stack, result)
  const price = cost(stack, result)
  const up = uptime(stack, result)
  const free = functions(stack, result)
  const main = places.find(group => group.main)
  const size = serverSize(stack, result)
  const hardware = host && host.kind !== 'serverless' ? hardwareOf(stack, host) : undefined
  const memory = stack.nodes.map(node => ({ node, mb: memoryOf(stack, node) })).filter(item => item.mb > 0).sort((a, b) => b.mb - a.mb)
  const mb = (value: number) => (value >= 1024 ? `${(value / 1024).toFixed(1)} GB` : `${Math.round(value)} MB`)
  const fits = !!size?.enough && !!hardware && hardware.cores >= size.cores && hardware.ramGb >= size.ramGb
  const checks = useMemo(() => readiness(stack, result), [stack, result])
  const ready = checks.filter(item => item.state === 'good').length
  return <>
    <button type="button" className="row w-full text-left" onClick={() => onHost()}><HostLogo host={host} size={30} /><span className="min-w-0 flex-1"><span className="block font-semibold">{host ? `${host.name}${place ? `, ${cityOf(place)}` : ''}` : 'Choose where it runs'}</span><span className="block text-sm text-zinc-400">{host ? `${HOST_KINDS[host.kind].label}, ${hostPrice(host, place)}` : 'Your own cores and RAM, a cloud, serverless or bare metal'}</span></span><ChevronRight size={20} className="shrink-0 text-zinc-400" aria-hidden /></button>
    <dl className="rows mt-4 text-[0.9375rem]">
      <div><dt>Cost a month</dt><dd className="tabular-nums">{price.known ? costText(price) : price.lines.length ? `${costText(price)} without the parts that have no host` : 'Choose a host first'}{price.lines.length > 1 && price.lines.map((line, i) => <span key={i} className="block text-sm text-zinc-400">{line.name}: {costText(line)}</span>)}</dd></div>
      <div><dt>Uptime</dt><dd className="tabular-nums">{(up.share * 100).toFixed(2)}%<span className="block text-sm text-zinc-400">about {downtime(up.minutesPerYear)} down a year</span></dd></div>
      {up.single.length > 0 && <div><dt>Takes it all down</dt><dd>{up.single.map(nodeName).join(', ')}<span className="block text-sm text-zinc-400">Two copies on two servers fix that.</span></dd></div>}
    </dl>
    <details className="group mt-4"><summary className="flex min-h-14 items-center gap-3 border-y border-surface-750"><Rocket size={20} className="shrink-0 text-zinc-400" aria-hidden /><span className="flex-1"><span className="block font-semibold">Ready for production?</span><span className="block text-sm text-zinc-400 tabular-nums">{ready} of {checks.length} points are fine</span></span><ChevronRight size={20} className="text-zinc-400 group-open:rotate-90" aria-hidden /></summary>
      <ul>{checks.map(item => <li key={item.id} className="border-b border-surface-750 py-3"><span className="flex items-center justify-between gap-3"><b>{item.name}</b><Mark state={item.state} label={STATE[item.state]} /></span><span className="mt-0.5 flex items-center gap-3"><span className="flex-1 text-sm text-zinc-400 tabular-nums">{item.text}</span><FixButton fix={item.fix} onHost={onHost} onOpen={onOpen} /></span></li>)}</ul>
      <button type="button" className="btn mt-3 w-full" onClick={() => onHost(true)}>Compare complete setups</button>
    </details>
    {main?.hardware && hardware && host && <>
      <H>Servers</H>
      <Stepper label="How many" value={main.servers} max={1000} onChange={value => patchScenario({ servers: value })} />
      <p className="text-sm text-zinc-400 tabular-nums">This traffic needs {main.needed === 1 ? 'one' : main.needed}. It keeps {main.busy < 10 ? +main.busy.toPrecision(2) : Math.round(main.busy)} core{main.busy === 1 ? '' : 's'} busy and needs {mb(main.memoryMb)} of memory.</p>
      {size && <div className="mt-3 flex items-center gap-3 border-y border-surface-750 py-3"><p className="flex-1"><span className="block font-semibold">{size.enough ? `One server with ${size.cores} core${size.cores === 1 ? '' : 's'} and ${size.ramGb} GB` : 'One server is not enough'}</span><span className="block text-sm text-zinc-400">{!size.enough ? 'Use several, or make each request cheaper.' : fits ? 'The smallest size that keeps it under 70% busy. Yours is large enough.' : 'The smallest size that keeps it under 70% busy.'}</span></p>{size.enough && (hardware.cores !== size.cores || hardware.ramGb !== size.ramGb) && <button type="button" className="btn shrink-0" onClick={() => { const { cost: price } = resize(hardware, size.cores, size.ramGb); patchHardware(host.id, { cores: size.cores, ramGb: size.ramGb, ...(host.kind === 'custom' ? {} : { cost: price }) }, 'size'); patchScenario({ servers: undefined }, 'size'); endMerge() }}>Use it</button>}</div>}
      <details className="group mt-2" open={host.kind === 'self' || host.kind === 'custom'}><summary className="flex min-h-12 items-center justify-between font-semibold">Size of each server<ChevronRight size={20} className="text-zinc-400 group-open:rotate-90" aria-hidden /></summary>
        <HardwareFields id={host.id} hardware={hardware} />
        {stack.scenario.hardware && <button type="button" className="btn mt-2 w-full" onClick={() => patchScenario({ hardware: undefined })}>Back to the usual size</button>}
      </details>
    </>}
    {free.length > 0 && <><H>At the busiest time</H>{free.map(item => <div key={item.node.id} className="border-b border-surface-750 py-2"><p className="font-semibold">{nodeName(item.node)}</p><p className="text-sm text-zinc-400 tabular-nums">{item.copies} {item.copies === 1 ? 'copy runs' : 'copies run'} at once with {item.memoryMb} MB each, if one copy takes one request at a time. A cold start takes about {time(item.coldMs)}.</p></div>)}</>}
    {memory.length > 0 && <><H>Memory</H><ul className="mt-1">{memory.map(({ node, mb: value }) => <Bar key={node.id} name={nodeName(node)} value={mb(value)} share={value / memory[0].mb} />)}</ul></>}
    <Places stack={stack} onOpen={onOpen} />
    <p className="mt-5 text-sm text-zinc-400"><BasisTag basis="assumed" /> Prices, memory and uptime are rough estimates, not measurements. Uptime counts one copy as up 99.5% of the time and one server 99.9%.</p>
  </>
}
/** What runs where, with the provider's own databases named as such. */
function Places({ stack, onOpen }: { stack: Stack; onOpen: (id: string) => void }) {
  const provided = (node: Stack['nodes'][number]) => node.kind === 'db' && serviceOf(node.ref).managed
  const list = stack.nodes.filter(node => provided(node) || findHost(stack, node.host))
  if (!list.length) return null
  return <><H>Somewhere else</H>{list.map(node => { const host = provided(node) ? undefined : findHost(stack, node.host)!; return <button key={node.id} type="button" className="row w-full text-left" onClick={() => onOpen(node.id)}>{host ? <HostLogo host={host} size={22} /> : <Logo id={node.ref} kind="db" size={22} />}<span className="min-w-0 flex-1"><span className="block truncate font-semibold">{nodeName(node)}</span><span className="block truncate text-sm text-zinc-400">{host ? hostAndCity(stack, node, host) : 'run by its provider'}</span></span><ChevronRight size={18} className="shrink-0 text-zinc-500" aria-hidden /></button> })}</>
}

const RATING: Record<Rating, string> = { good: 'Good', fair: 'Needs work', poor: 'Slow' }
function DevicesTab({ stack, result }: { stack: Stack; result: Result }) {
  const list = devices(stack, result)
  const nets = stack.nodes.filter(node => node.kind === 'net')
  return <>
    {!nets.length && <><p className="font-semibold">What are your users on?</p><p className="text-sm text-zinc-400">Without a network, pages count as a laptop on broadband and apps as a phone on mobile data.</p><div className="mt-2 flex flex-wrap gap-2">{([['4g', '4G'], ['wifi', 'Wi-Fi'], ['5g', '5G'], ['mix', 'Mixed']] as const).map(([id, label]) => <button key={id} type="button" className="chip flex items-center gap-1.5" onClick={() => addPart({ kind: 'net', ref: id })}><Plus size={16} aria-hidden />{label}</button>)}</div></>}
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
      {item.views.length > 1 && <ul className="mt-1">{item.views.map(view => <li key={view.id} className="flex items-center gap-3 border-b border-surface-750 py-2"><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{view.who}</span><span className="block truncate text-sm text-zinc-400 tabular-nums">{view.on ? `${view.on}, ` : ''}{Number.isFinite(view.loadMs) ? time(view.loadMs) : 'overloaded'}</span></span><Mark state={view.rating} label={RATING[view.rating]} /></li>)}</ul>}
    </section>)}
    {list.length > 0 && <p className="mt-5 text-sm text-zinc-400"><BasisTag basis="assumed" /> A first visit with nothing stored yet, 90 KB of your own code and 120 KB of styles, fonts and images. The limits for pages are Google’s Web Vitals.</p>}
  </>
}

const VERDICT: Record<Verdict, ['good' | 'fair' | 'poor', string]> = { met: ['good', 'Met'], risk: ['fair', 'At risk'], missed: ['poor', 'Missed'] }
function PlanTab({ stack, result, onHost, onOpen }: { stack: Stack; result: Result; onHost: Host; onOpen: (id: string) => void }) {
  const wanted = stack.scenario.goals ?? {}
  const range = useMemo(() => ranges(stack, result), [stack, result])
  const checks = goals(stack, result, range)
  const work = effort(stack, result)
  const tips = advice(stack, result)
  const notes = warnings(stack, result)
  const around = useMemo(() => effects(stack, result), [stack, result])
  const saved = useMemo(savedStacks, [])
  const [other, setOther] = useState('')
  const versus = saved.find(item => item.id === other)
  const rows = useMemo(() => (versus ? compare(stack, versus.stack, { rate, time }) : []), [stack, versus])
  const set = (patch: Goals) => patchScenario({ goals: { ...wanted, ...patch } }, 'goals')
  const goalField = (label: string, key: keyof Goals, max: number) => <Field label={label}><NumberField label={label} className="w-28" placeholder="none" value={wanted[key]} min={1} max={max} onChange={value => set({ [key]: value })} onDone={endMerge} /></Field>
  return <>
    <h3 className="font-bold">Your goals</h3>
    <div className="divide-y divide-surface-750">{goalField('Dollars a month, at most', 'cost', 1e7)}{goalField('p95 within (ms)', 'p95', 60000)}{goalField('p99 within (ms)', 'p99', 60000)}{goalField('Built within (weeks)', 'weeks', 520)}</div>
    {checks.length > 0 && <ul className="mt-2" aria-live="polite">{checks.map(goal => <li key={goal.key} className="flex items-center gap-3 border-b border-surface-750 py-2"><span className="min-w-0 flex-1"><span className="block font-semibold">{goal.name}</span><span className="block text-sm text-zinc-400 tabular-nums">{goal.actual}</span></span><Mark state={VERDICT[goal.verdict][0]} label={VERDICT[goal.verdict][1]} /></li>)}</ul>}
    <H>What to expect</H>
    {around.length ? <ul>{around.map(item => <li key={item.id} className="border-b border-surface-750 py-3"><button type="button" className="flex w-full items-center gap-3 text-left" onClick={() => onOpen(item.id)}><Logo id={item.ref} kind="env" size={20} /><b className="min-w-0 flex-1 truncate">{item.name}</b><Mark state={item.state} label={item.brief} /></button><span className="mt-1 flex items-center gap-3"><span className="flex-1 text-sm text-zinc-400 tabular-nums">{item.text}</span><FixButton fix={item.fix} onHost={onHost} onOpen={onOpen} /></span></li>)}</ul>
      : <><p className="mt-1 text-sm text-zinc-400">A sale day, power cuts, personal data: add what applies and see what it does to this stack.</p><div className="mt-2 flex flex-wrap gap-2">{([['sale', 'Sale day'], ['growth', 'Growth'], ['power', 'Power cuts'], ['night', 'Nobody on call']] as const).map(([id, label]) => <button key={id} type="button" className="chip flex items-center gap-1.5" onClick={() => addPart({ kind: 'env', ref: id })}><Plus size={16} aria-hidden />{label}</button>)}</div></>}
    <H>Building it</H>
    <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Team">{(Object.keys(TEAMS) as Array<keyof typeof TEAMS>).map(id => <button key={id} type="button" className="chip" aria-pressed={(stack.scenario.team ?? 'solo') === id} onClick={() => patchScenario({ team: id })}>{TEAMS[id].label}</button>)}</div>
    <dl className="rows mt-3 text-[0.9375rem]">
      <div><dt>First version</dt><dd className="tabular-nums">about {Math.max(1, Math.round(work.weeks))} week{Math.round(work.weeks) > 1 ? 's' : ''}<span className="block text-sm text-zinc-400">{Math.round(work.days)} working days, before design and testing with users</span></dd></div>
      <div><dt>Ease of coding</dt><dd className="tabular-nums">{work.comfort.toFixed(1)} of 10</dd></div>
      <div><dt>Upkeep</dt><dd className="tabular-nums">{work.upkeep.toFixed(1)} of 10<span className="block text-sm text-zinc-400">{work.services} service{work.services === 1 ? '' : 's'}, {work.containers} container{work.containers === 1 ? '' : 's'}</span></dd></div>
    </dl>
    {tips.length > 0 && <><H>Advice</H><ul>{tips.map(tip => <li key={tip.text} className="flex items-center gap-3 border-b border-surface-750 py-3 text-[0.9375rem]"><span className="flex-1">{tip.text}</span>{tip.fix && (tip.fix.place ? <button type="button" className="btn shrink-0" onClick={() => setPlace(tip.fix!.place)}>{tip.fix.label}</button> : <FixButton fix={tip.fix} onHost={onHost} onOpen={onOpen} />)}</li>)}</ul></>}
    {notes.length > 0 && <><H>Worth knowing</H><ul className="ticks text-[0.9375rem] text-zinc-300">{notes.map(note => <li key={note}>{note}</li>)}</ul></>}
    <H>Compare</H>
    {saved.length ? <select className="field mt-2 w-full" aria-label="Compare with a saved stack" value={other} onChange={event => setOther(event.target.value)}><option value="">Compare with a saved stack…</option>{saved.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select> : <p className="mt-1 text-zinc-400">Save a stack first, then change this one and compare the two here.</p>}
    {versus && <table className="mt-3 w-full text-left text-[0.9375rem] tabular-nums"><thead><tr className="text-sm text-zinc-400"><th className="py-2 font-medium">Same traffic</th><th className="py-2 font-medium">This one</th><th className="py-2 font-medium">{versus.name}</th></tr></thead><tbody>{rows.map(row => <tr key={row.name} className="border-t border-surface-750 align-top"><th className="py-2 pr-2 font-semibold">{row.name}</th>{(['a', 'b'] as const).map(side => <td key={side} className={`py-2 pr-2 ${row.better === side ? 'font-bold' : 'text-zinc-400'}`}><span className="flex items-start gap-1">{row[side]}{row.better === side && <Check size={15} className="mt-1 shrink-0" aria-label="better" />}</span></td>)}</tr>)}</tbody></table>}
    <H>How it is worked out</H>
    <ol>{working(stack, result).map((step, i) => <li key={i} className="border-b border-surface-750 py-2 text-sm"><span className="flex justify-between gap-3"><b>{step.name}</b><b className="shrink-0 tabular-nums">{step.value}</b></span><span className="text-zinc-400 tabular-nums">{step.how}</span></li>)}</ol>
    <p className="mt-5 text-sm text-zinc-400"><BasisTag basis="assumed" /> Build time, ease and upkeep are judgements. Use them to compare stacks, not to promise a date.</p>
  </>
}

const LINES: Array<['p50' | 'p95' | 'p99', string, string | undefined]> = [['p50', 'var(--text-primary)', undefined], ['p95', 'var(--text-secondary)', '6 4'], ['p99', 'var(--text-muted)', '1.5 4']]
function LoadChart({ stack, result, people }: { stack: Stack; result: Result; people: boolean }) {
  const [W, H0, L, R, T, B] = [340, 180, 48, 14, 14, 28]
  const max = result.capacity
  const points = useMemo(() => Array.from({ length: 40 }, (_, i) => { const rps = (max * (i + 0.5)) / 40; const { p50, p95, p99 } = evaluate(stack, rps); return { rps, p50, p95, p99 } }).filter(point => Number.isFinite(point.p99)), [stack, max])
  if (points.length < 3) return null
  const top = Math.min(points[Math.floor(points.length * 0.85)].p99 * 1.4, points.at(-1)!.p99)
  const x = (rps: number) => L + (rps / max) * (W - L - R)
  const y = (ms: number) => T + (1 - Math.min(1, ms / top)) * (H0 - T - B)
  const path = (key: 'p50' | 'p95' | 'p99') => points.map(point => `${x(point.rps).toFixed(1)},${y(point[key]).toFixed(1)}`).join(' ')
  const here = stack.scenario.rps
  const at = (value: number) => (people ? short(peopleAtOnce(stack, value)) : `${short(value)}/s`)
  return <>
    <p className="mb-1 flex gap-5 text-sm text-zinc-300" aria-hidden>{LINES.map(([label, color, dash]) => <span key={label} className="flex items-center gap-2"><svg width="24" height="6"><line x1="0" x2="24" y1="3" y2="3" stroke={color} strokeWidth="2.5" strokeDasharray={dash} /></svg>{label}</span>)}</p>
    <svg viewBox={`0 0 ${W} ${H0}`} className="w-full" role="img" aria-label={`Half of the answers take ${time(points[0].p50)} at first, and the times climb as load nears ${people ? `${at(max)} people at once` : `${short(max)} requests per second`}`}>
      {[0, top / 2, top].map(value => <g key={value}><line x1={L} x2={W - R} y1={y(value)} y2={y(value)} stroke="var(--surface-750)" /><text x={L - 6} y={y(value) + 4} fontSize="11" textAnchor="end" fill="var(--text-muted)">{value ? time(value) : 0}</text></g>)}
      {[0, 0.5, 1].map(part => <text key={part} x={x(max * part)} y={H0 - 8} fontSize="11" textAnchor={part === 1 ? 'end' : part ? 'middle' : 'start'} fill="var(--text-muted)">{part ? at(max * part) : '0'}</text>)}
      {here < max && <g><line x1={x(here)} x2={x(here)} y1={T} y2={H0 - B} stroke="var(--text-muted)" /><text x={x(here) + (here > max * 0.75 ? -5 : 5)} y={T + 8} fontSize="11" textAnchor={here > max * 0.75 ? 'end' : 'start'} fill="var(--text-secondary)">now</text></g>}
      {[...LINES].reverse().map(([key, color, dash]) => <polyline key={key} fill="none" stroke={color} strokeWidth="2" strokeDasharray={dash} points={path(key)} />)}
    </svg>
  </>
}
