import { useMemo, useState } from 'react'
import { crowds, habitsOf, nodeName, type Percentiles, type Result, type Stack } from '../../../src/planner/engine'
import { PHASES, journey, sumOf, type Phase, type Step } from '../../../src/planner/journey'
import { Segments, time } from '../ui'

/** p50, p95 and p99 of one or more things, side by side. */
export function PercentileTable({ rows }: { rows: Array<{ name: string; hint?: string; value: Percentiles }> }) {
  return <table className="mt-2 w-full text-left text-[0.9375rem] tabular-nums">
    <thead><tr className="text-sm text-zinc-400"><th className="py-1.5 font-medium"><span className="sr-only">What</span></th>{['p50', 'p95', 'p99'].map(name => <th key={name} className="w-[4.75rem] py-1.5 text-right font-medium">{name}</th>)}</tr></thead>
    <tbody>{rows.map(({ name, hint, value }) => <tr key={name} className="border-t border-surface-750 align-top"><th className="py-2 pr-2 font-semibold">{name}{hint && <span className="block text-sm font-normal text-zinc-400">{hint}</span>}</th>{[value.p50, value.p95, value.p99].map((ms, i) => <td key={i} className="py-2 text-right font-semibold">{time(ms)}</td>)}</tr>)}</tbody>
  </table>
}
/** What the three mean, with an example from this traffic, or from one group. */
export function percentileNote(stack: Stack, user?: string): string {
  const crowd = crowds(stack).find(item => item.node.id === user) ?? [...crowds(stack)].sort((a, b) => b.asks - a.asks)[0]
  const calls = crowd ? crowd.talk.api.calls(habitsOf(stack, crowd.node).requests) : 1
  return `Half of the answers are faster than p50, 95 of 100 are faster than p95, and 99 of 100 faster than p99.${calls >= 2 ? ` With ${+calls.toPrecision(2)} requests for each action, ${Math.round((1 - 0.95 ** calls) * 100)} of 100 actions meet at least one of the slowest 5%.` : ''}`
}

const NEVER: Partial<Record<Step['id'], string>> = { edge: 'No CDN here', cache: 'No cache here', db: 'No database here', broker: 'Nobody waits for one', service: 'None is called', proxy: 'None in front', cold: 'Your copies are always on', travel: 'Say where users and servers are', net: 'No network was added' }
/** Each step of a request with its time and its part of the whole. */
export function Journey({ stack, result, user }: { stack: Stack; result: Result; user?: string }) {
  const [first, setFirst] = useState(false)
  const [who, setWho] = useState('')
  const groups = stack.nodes.filter(node => node.kind === 'users' && result.people[node.id])
  const chosen = user ?? (groups.some(node => node.id === who) ? who : undefined)
  const steps = useMemo(() => journey(stack, result, chosen, first), [stack, result, chosen, first])
  const total = sumOf(steps)
  if (!Number.isFinite(total) || !total) return null
  const loads = steps.some(step => step.phase === 'load' && step.ms > 0)
  const has = (id: Step['id']) => steps.some(step => step.id === id && step.ms > 0)
  // What cannot happen here is left out; what is only missing stays, with nothing behind it.
  const shown = steps.filter(step => step.ms > 0 || !(step.phase === 'connect' || step.phase === 'load' || ['query', 'parse', 'draw', 'line', 'inside', 'pack', 'down'].includes(step.id)))
  const phases = (Object.keys(PHASES) as Phase[]).filter(phase => shown.some(step => step.phase === phase))
  // The download comes last on the way, after everything in the stack.
  const answer = sumOf(steps, 'connect', 'load', 'way', 'stack')
  return <section>
    <div className="mt-6 flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Step by step</h3><Segments label="Which request" value={first ? 'first' : 'later'} options={[['later', 'Later requests'], ['first', 'First visit']]} onChange={value => setFirst(value === 'first')} /></div>
    {!user && groups.length > 1 && <select className="field mt-2 w-full" aria-label="Whose request" value={chosen ?? ''} onChange={event => setWho(event.target.value)}><option value="">All users, on average</option>{groups.map(node => <option key={node.id} value={node.id}>{nodeName(node)}</option>)}</select>}
    <p className="mt-2 text-zinc-300 tabular-nums">{first ? <><b className="text-zinc-100">{time(total)}</b> from the first tap to {loads || has('draw') ? 'a screen with data' : 'the answer'}, with nothing stored yet.</> : <><b className="text-zinc-100">{time(answer)}</b> on average until the answer is there{has('draw') ? <>, and <b className="text-zinc-100">{time(total)}</b> until it is on the screen</> : ''}. The connection is open already.</>}</p>
    {phases.map(phase => { const list = shown.filter(step => step.phase === phase); const part = list.reduce((sum, step) => sum + step.ms, 0); return <div key={phase} className="mt-3">
      <h4 className="flex justify-between gap-3 border-b border-surface-750 pb-1 text-sm text-zinc-400"><span>{PHASES[phase]}</span><span className="tabular-nums">{time(part)}</span></h4>
      <ul>{list.map(step => <li key={step.id} className="bar-row">
        <span className="min-w-0"><span className={`block font-semibold ${step.ms ? '' : 'text-zinc-400'}`}>{step.name}</span>{(step.who.length > 0 || (!step.ms && NEVER[step.id])) && <span className="block truncate text-sm text-zinc-400">{step.ms ? step.who.slice(0, 3).join(', ') : NEVER[step.id]}</span>}</span>
        <span className={`flex items-baseline gap-2 tabular-nums ${step.ms ? '' : 'text-zinc-400'}`}><span className="font-semibold">{step.ms ? time(step.ms) : '0 ms'}</span><span className="w-9 text-right text-sm text-zinc-400">{Math.round((step.ms / total) * 100)}%</span></span>
        {step.ms > 0 && <span className="bar" style={{ width: `${Math.max(0.6, (step.ms / total) * 100)}%` }} />}
      </li>)}</ul>
    </div> })}
  </section>
}
