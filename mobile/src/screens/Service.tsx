import { Check, Trash2 } from 'lucide-react'
import { dollars, servicePrice, useOf } from '../../../src/planner/analysis'
import { endMerge, patchEdge, patchNode, removeNode } from '../builder/store'
import { EDGE_MS, away } from '../../../src/planner/data/hosts'
import { cityOf } from '../../../src/planner/data/places'
import { SERVICE_GROUPS, serviceById, type Service } from '../../../src/planner/data/services'
import { audienceOf, hopMs, nearOf, nodeName, placeOf, roleOf, storedOf, type Stack, type StackNode } from '../../../src/planner/engine'
import { Field, H, Logo, NumberField, Range, Sheet, short, time } from '../ui'
import { Links, type Sheeted } from './Around'
import { Cities, PlaceSelect } from './Where'

/** What it comes to in a month, with the traffic of this stack. */
export function monthlyPrice(service: Service, usd: number): string {
  if (service.group === 'money') return 'A part of each payment'
  return usd <= 0 ? 'Free at this size' : usd < 1 ? 'Less than $1 a month' : `About ${dollars(usd)} a month`
}

/** A service that someone else runs: what it does here, what it costs, and in which city it is. */
export function ServiceSheet({ node, stack, calm, result, onClose }: Sheeted) {
  const service = serviceById.get(node.ref)!
  const role = roleOf(node)
  const info = result.nodes[node.id]
  const use = useOf(calm, result, node)
  const callers = stack.edges.filter(edge => edge.to === node.id).map(edge => ({ edge, from: stack.nodes.find(item => item.id === edge.from)! }))
  const arriving = info?.arriving ?? 0
  const stored = storedOf(node)
  const way = role === 'api' && callers.length ? Math.max(...callers.map(({ from }) => hopMs(stack, from, node))) : 0
  const own = node.work ?? service.ms
  return (
    <Sheet title={<span className="flex items-center gap-3"><Logo id={node.ref} kind="svc" size={26} /><span className="truncate">{nodeName(node)}</span></span>} onClose={onClose} footer={<button type="button" className="btn min-h-11 w-full" onClick={() => { removeNode(node.id); onClose() }}><Trash2 size={18} />Remove</button>}>
      <p className="text-zinc-400">{service.about}</p>
      <dl className="rows mt-3 text-[0.9375rem] tabular-nums">
        {arriving > 0 && role === 'cdn' && <div><dt>Requests</dt><dd>{short(arriving)} per second<span className="block text-sm text-zinc-400">{short(arriving * stored)} answered here, {short(arriving * (1 - stored))} passed on</span></dd></div>}
        {arriving > 0 && (role === 'proxy' || role === 'api') && <div><dt>{role === 'api' ? 'Calls' : 'Requests'}</dt><dd>{short(arriving)} per second<span className="block text-sm text-zinc-400">at the busiest time, {short(use.calls)} in a month</span>{service.limit ? <span className={`block text-sm ${arriving > service.limit ? 'text-rose-300' : 'text-zinc-400'}`}>It takes about {short(service.limit)} from a new account.</span> : null}</dd></div>}
        {info?.open >= 1 && <div><dt>Holds</dt><dd>{short(info.open)} open connections{info.push >= 0.01 ? <span className="block text-sm text-zinc-400">and sends {short(info.push)} updates per second</span> : null}</dd></div>}
        {role === 'api' && <div><dt>Time</dt><dd>{time(own + way)} for each call<span className="block text-sm text-zinc-400">{time(own)} at the service, {time(way)} on the way</span></dd></div>}
        <div><dt>Price</dt><dd>{monthlyPrice(service, servicePrice(calm, result, node))}<span className="block text-sm text-zinc-400">{service.priced}</span></dd></div>
        {role !== 'tool' && use.gb >= 1 && role !== 'api' && <div><dt>Data</dt><dd>{use.gb >= 1000 ? `${+(use.gb / 1000).toPrecision(2)} TB` : `${Math.round(use.gb)} GB`} a month</dd></div>}
        <div><dt>Uptime promise</dt><dd>{service.sla ? `${service.sla}%` : 'None is listed'}</dd></div>
      </dl>
      {role === 'tool' && <p className="mt-3 text-sm text-zinc-400">No request waits for it.</p>}
      <div className="mt-2 divide-y divide-surface-750">
        {role === 'cdn' && <Range label="Answers from its store" hint="Pages and pictures that are the same for everybody. An API with personal data comes close to 0." value={Math.round(stored * 100)} min={0} max={99} text={`${Math.round(stored * 100)}%`} onChange={value => patchNode(node.id, { hit: value / 100 }, `hit-${node.id}`)} onDone={endMerge} />}
        {role === 'api' && callers.map(({ edge, from }) => <Field key={edge.id} label={callers.length > 1 ? `Used by ${nodeName(from)}` : 'Used by'} hint={roleOf(from) === 'job' ? 'of 1,000 jobs' : 'of 1,000 requests'}><NumberField label={`How many of 1,000 use it, from ${nodeName(from)}`} className="w-24" value={+(edge.calls * 1000).toPrecision(4)} min={0} max={100000} onChange={value => { if (value !== undefined) patchEdge(edge.id, value / 1000) }} onDone={endMerge} /></Field>)}
        {(role === 'api' || role === 'proxy') && <Field label="Its own time (ms)" hint={node.work === undefined ? 'Typical. Your own number is better.' : 'Your number.'}><NumberField label="Its own time for one call in ms" className="w-24" placeholder={String(service.ms)} value={node.work} min={0} max={60000} onChange={value => patchNode(node.id, { work: value }, `work-${node.id}`)} onDone={endMerge} /></Field>}
        {service.keeps && <Field label="Files you keep (GB)" hint="It sets most of the price."><NumberField label="Files you keep in GB" className="w-24" value={use.kept} min={0} max={1e9} onChange={value => { if (value !== undefined) patchNode(node.id, { value }, `value-${node.id}`) }} onDone={endMerge} /></Field>}
      </div>
      <Location node={node} stack={stack} service={service} />
      <Field label="Your name for it"><input className="field w-40" type="text" maxLength={40} aria-label="Your name for it" placeholder={service.short} value={node.name ?? ''} onChange={event => patchNode(node.id, { name: event.target.value || undefined }, `name-${node.id}`)} onBlur={endMerge} /></Field>
      <Links node={node} stack={stack} />
      <p className="mt-4 text-sm text-zinc-400">{SERVICE_GROUPS[service.group].about} Prices were read in December 2026 and are rough, as are the times.</p>
    </Sheet>
  )
}

/** The same choice as for a server: the cities of its provider, closest first. */
function Location({ node, stack, service }: { node: StackNode; stack: Stack; service: Service }) {
  const role = roleOf(node)
  const users = audienceOf(stack)
  const { from, app } = role === 'cdn' ? { from: users, app: false } : nearOf(stack, node)
  const whose = app ? 'your app is' : 'your users are'
  const set = (place: string | undefined) => patchNode(node.id, { place })
  const choice = (name: string, about: string) => <button type="button" className="row w-full text-left" aria-pressed={!node.place} onClick={() => set(undefined)}><span className="min-w-0 flex-1"><span className="block font-semibold">{name}</span><span className="block text-sm text-zinc-400 tabular-nums">{about}</span></span><span className="grid w-5 shrink-0 place-items-center">{!node.place && <Check size={20} aria-label="Chosen" />}</span></button>
  if (service.at === 'edge') {
    if (role === 'tool') return <><H>City</H><p className="mt-1 text-sm text-zinc-400">It runs close to every user, so there is no city to choose.</p></>
    const far = node.place && from.length ? away(from, node.place) : undefined
    return <><H>City</H>
      {choice('Close to every user', `Hundreds of cities, about ${EDGE_MS} ms from everybody`)}
      <Field label="Only in one city" hint={far === undefined ? 'To see what the network saves you.' : `${Math.round(far)} ms from ${app ? 'your app' : 'your users'}`}><PlaceSelect label="The one city it runs in" className="w-44" value={node.place} empty="All of them" onChange={set} /></Field>
    </>
  }
  const now = cityOf(placeOf(stack, { ...node, place: undefined }))
  return <><H>City</H>
    {service.guess && <p className="mt-1 text-sm text-zinc-400">Its provider does not say where it runs, so this is a guess. Choose the city you measured, if you did.</p>}
    {choice(app ? 'Closest to your app' : 'Closest to your users', now ? `${now} for now. It moves along with ${app ? 'your app' : 'them'}.` : 'As soon as you say where your users or your app are')}
    <Cities at={service.at} value={node.place} from={from} whose={whose} onPick={set} />
    {service.guess && <Field label="Another city"><PlaceSelect label="Another city" className="w-44" value={node.place} empty="Not chosen" onChange={set} /></Field>}
  </>
}
