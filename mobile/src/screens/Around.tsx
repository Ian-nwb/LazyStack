import { useMemo, useState } from 'react'
import { ChevronRight, Trash2 } from 'lucide-react'
import { devices } from '../../../src/planner/analysis'
import { HABITS, canLink, endMerge, link, netsOf, patchNode, patchTraffic, patchUser, removeEdge, removeNode, setNet } from '../builder/store'
import { CONDITIONS, DEFAULT_MIX, DEVICES, GROUPS, NETS, conditionById, groupById, netById, netParts, type DeviceId } from '../../../src/planner/data/environment'
import { delay, cityOf } from '../../../src/planner/data/places'
import { APIS, FORMATS, HTTPS, LIVES, type ApiId, type FormatId, type HttpId, type LiveId } from '../../../src/planner/data/protocols'
import { crowds, habitsOf, netTime, nodeName, talkOf, trafficOf, valueOf, type Crowd, type Result, type Stack, type StackNode } from '../../../src/planner/engine'
import { askChoices, feel, liveChoices, monthly, onNetwork, journey, type Choice } from '../../../src/planner/journey'
import { effects, needs } from '../../../src/planner/outlook'
import { Chips, Field, H, Logo, Mark, NumberField, Range, Segments, Sheet, percent, short, time } from '../ui'
import { Journey, PercentileTable, percentileNote } from './Journey'
import { CrowdLine, FixButton, STATE, TrafficInput } from './Plan'
import { PlaceSelect } from './Where'

const RATING = { good: 'Good', fair: 'Needs work', poor: 'Slow' }

/** The links of a part, with a way to add and remove them. */
export function Links({ node, stack }: { node: StackNode; stack: Stack }) {
  const links = stack.edges.filter(edge => edge.from === node.id || edge.to === node.id)
  const targets = stack.nodes.filter(item => item.id !== node.id && canLink(node.id, item.id))
  return <>
    <h3 className="mt-5 font-bold">Links</h3>
    {links.map(edge => { const other = stack.nodes.find(item => item.id === (edge.from === node.id ? edge.to : edge.from))!; return <div key={edge.id} className="flex min-h-12 items-center gap-3 border-b border-surface-750"><span className="flex-1 truncate">{edge.from === node.id ? 'Calls' : 'Called by'} {nodeName(other)}</span><button type="button" className="btn btn-quiet px-3" onClick={() => removeEdge(edge.id)}>Unlink</button></div> })}
    {targets.length > 0 && <select className="field mt-3 w-full" value="" aria-label={`Link ${nodeName(node)} to`} onChange={event => { if (event.target.value) link(node.id, event.target.value) }}><option value="">Link to…</option>{targets.map(item => <option key={item.id} value={item.id}>{nodeName(item)}</option>)}</select>}
    {!links.length && !targets.length && <p className="text-zinc-400">There is nothing to link it to yet.</p>}
  </>
}
const Title = ({ node }: { node: StackNode }) => <span className="flex items-center gap-3"><Logo id={node.ref} kind={node.kind} size={26} /><span className="truncate">{nodeName(node)}</span></span>
const Remove = ({ node, onClose }: { node: StackNode; onClose: () => void }) => <button type="button" className="btn min-h-11 w-full" onClick={() => { removeNode(node.id); onClose() }}><Trash2 size={18} />Remove</button>
const NameField = ({ node, placeholder }: { node: StackNode; placeholder: string }) => <Field label="Your name for it"><input className="field w-40" type="text" maxLength={40} aria-label="Your name for it" placeholder={placeholder} value={node.name ?? ''} onChange={event => patchNode(node.id, { name: event.target.value || undefined }, `name-${node.id}`)} /></Field>

type UserTab = 'who' | 'talk' | 'feel'
let lastTab: UserTab = 'who'
/** The next group opens there, instead of where you were last. */
export const openUsersAt = (tab: UserTab) => { lastTab = tab }
/** `stack` is what you see and change. `calm` follows a moment later, and `result` belongs to it. */
export interface Sheeted { node: StackNode; stack: Stack; calm: Stack; result: Result; onClose: () => void }
/** A group of users that you make yourself: who they are, how their app talks to yours, and what they feel. */
export function UsersSheet({ node, stack, calm, result, onHost, onOpen, onClose }: Sheeted & { onHost: () => void; onOpen: (id: string) => void }) {
  const [tab, setTab] = useState(lastTab)
  const show = (next: UserTab) => { lastTab = next; setTab(next) }
  const several = stack.nodes.filter(item => item.kind === 'users').length > 1
  const crowd = crowds(calm).find(item => item.node.id === node.id)
  return (
    <Sheet title={<Title node={node} />} page={tab} onClose={onClose} footer={several && <Remove node={node} onClose={onClose} />}>
      <div className="sticky -top-1 z-10 mb-2 bg-surface-900 py-1"><Segments label="About these users" value={tab} options={[['who', 'Who they are'], ['talk', 'Protocols'], ['feel', 'What they feel']]} onChange={show} /></div>
      {tab === 'who' ? <Who node={node} stack={stack} /> : tab === 'talk' ? <Talking node={node} stack={stack} calm={calm} result={result} crowd={crowd} onHost={onHost} onOpen={onOpen} /> : crowd && <Feeling stack={calm} result={result} crowd={crowd} />}
    </Sheet>
  )
}

/** A number about what one person does. Emptied, it goes back to the usual one. */
function Habit({ node, stack, name, label, hint, unit }: { node: StackNode; stack: Stack; name: keyof typeof HABITS; label: string; hint: string; unit?: string }) {
  const [min, max] = HABITS[name]
  return <Field label={label} hint={hint}><span className="flex shrink-0 items-center gap-2"><NumberField label={label} className="w-24" value={+habitsOf(stack, node)[name].toPrecision(4)} min={min} max={max} onChange={value => { if (value !== undefined) patchUser(node.id, { [name]: value }, `${name}-${node.id}`) }} onDone={endMerge} />{unit && <span className="w-8 text-sm text-zinc-400" aria-hidden>{unit}</span>}</span></Field>
}
function Who({ node, stack }: { node: StackNode; stack: Stack }) {
  const type = groupById.get(node.ref)
  const { place } = stack.scenario
  const { by, peak } = trafficOf(stack)
  const nets = netsOf(stack, node.id)
  const { api, live } = talkOf(node)
  const example = (id: string) => { const group = groupById.get(id); patchUser(node.id, { ref: id, device: undefined, minutes: undefined, name: undefined, ...(group?.place ? { place: group.place } : {}) }) }
  return <>
    <label className="block py-2"><span className="font-semibold">Name</span><input className="field mt-1 w-full" type="text" maxLength={40} placeholder={type?.name ?? 'Users'} value={node.name ?? ''} onChange={event => patchNode(node.id, { name: event.target.value || undefined }, `name-${node.id}`)} onBlur={endMerge} /></label>
    <H>How many</H>
    <div className="mt-2"><TrafficInput stack={stack} node={node} /></div>
    <CrowdLine stack={stack} user={node.id} />
    <div className="mt-2 divide-y divide-surface-750">
      <Habit node={node} stack={stack} name="actions" label="Actions each" hint="Taps, page views and messages in a day." />
      <Habit node={node} stack={stack} name="requests" label="Requests for each action" hint={api.id === 'rest' || api.id === 'grpc' ? 'Often 2 to 5.' : `What REST would need. ${api.id === 'link' ? live.name : api.name} fetches it in one.`} />
      <Habit node={node} stack={stack} name="minutes" label="Minutes in the app" hint="In a day. It says how many are online at once." />
      <Habit node={node} stack={stack} name="kb" label="Size of an answer" hint="For one request in JSON, as sent." unit="KB" />
      {by === 'users' && <Field label="Busiest time" hint="Times the average, the same for all groups."><span className="flex shrink-0 items-center gap-2"><NumberField label="Busiest time" className="w-24" value={peak} min={1} max={100} onChange={next => patchTraffic({ peak: next }, undefined, 'peak')} onDone={endMerge} /><span className="w-8 text-sm text-zinc-400" aria-hidden>×</span></span></Field>}
    </div>
    <H>Where and on what</H>
    <div className="divide-y divide-surface-750">
      <Field label="Where they are" hint={place && node.place ? `${Math.round(delay(node.place, place))} ms to ${cityOf(place)} and back` : undefined}><PlaceSelect label="Where they are" className="w-44" world value={node.place} onChange={next => patchNode(node.id, { place: next })} /></Field>
      <Field label="Network" hint={nets.length > 1 ? 'They use several.' : nets[0] ? `Adds ${time(netTime(nets[0]).mean)}` : 'Not counted yet'}><select className="field w-44" aria-label="Network" value={nets.length > 1 ? 'several' : nets[0]?.ref ?? ''} onChange={event => { if (event.target.value !== 'several') setNet(node.id, event.target.value || undefined) }}>{nets.length > 1 && <option value="several">Several</option>}<option value="">None</option>{NETS.map(net => <option key={net.id} value={net.id}>{net.name}</option>)}</select></Field>
      <Field label="What they use"><select className="field w-44" aria-label="What they use" value={node.device ?? ''} onChange={event => patchNode(node.id, { device: (event.target.value || undefined) as DeviceId | undefined })}><option value="">{type?.device ? `${DEVICES[type.device].label} (usual)` : 'Depends on the network'}</option>{(Object.keys(DEVICES) as DeviceId[]).filter(id => id !== type?.device).map(id => <option key={id} value={id}>{DEVICES[id].label}</option>)}</select></Field>
    </div>
    <details className="group mt-3"><summary className="flex min-h-12 items-center justify-between font-semibold">Fill in an example<ChevronRight size={20} className="text-zinc-400 group-open:rotate-90" aria-hidden /></summary>
      <p className="text-sm text-zinc-400">It sets the name, the device and sometimes the place. You can change all of it afterwards.</p>
      <Chips label="Examples" value={node.ref || undefined} options={GROUPS.map(group => [group.id, group.name] as const)} onChange={example} />
    </details>
    <Links node={node} stack={stack} />
  </>
}

const ids = <T extends string>(items: Record<T, { name: string }>) => (Object.keys(items) as T[]).map(id => [id, items[id].name] as const)
function Talking({ node, stack, calm, result, crowd, onHost, onOpen }: { node: StackNode; stack: Stack; calm: Stack; result: Result; crowd: Crowd | undefined; onHost: () => void; onOpen: (id: string) => void }) {
  const { api, live, format, http } = talkOf(node)
  const list = useMemo(() => (crowd ? needs(calm, result, crowd) : []), [calm, result, crowd])
  const note = 'mt-2 text-sm text-zinc-400'
  return <>
    <H>Requests</H>
    <Chips label="Requests" value={api.id} options={ids<ApiId>(APIS).filter(([id]) => id !== 'link' || live.both).map(([id, name]) => [id, id === 'link' ? `All over ${live.name}` : name] as const)} onChange={id => patchUser(node.id, { api: id })} />
    <p className={note}>{api.about}</p>
    <H>Live updates</H>
    <Chips label="Live updates" value={live.id} options={ids<LiveId>(LIVES)} onChange={id => patchUser(node.id, { live: id, ...(node.api === 'link' && !LIVES[id].both ? { api: 'rest' } : {}) })} />
    <p className={note}>{live.about}</p>
    {live.id !== 'none' && <div className="mt-1 divide-y divide-surface-750">
      {live.id === 'poll' ? <Habit node={node} stack={stack} name="every" label="Asks again every" hint="News waits half of this on average." unit="s" /> : live.id !== 'webrtc' && <Habit node={node} stack={stack} name="updates" label="Updates for each" hint="How many arrive while someone is online." unit="/min" />}
      <Habit node={node} stack={stack} name="minutes" label="Minutes online" hint="In a day, with the connection open." />
    </div>}
    <H>Format</H>
    <Chips label="Format" value={format.id} options={ids<FormatId>(FORMATS).filter(([id]) => api.id !== 'grpc' || id === 'protobuf')} onChange={id => patchUser(node.id, { format: id })} />
    <p className={note}>{api.id === 'grpc' ? 'gRPC always uses Protocol Buffers.' : format.about}</p>
    <H>Connection</H>
    <Chips label="Connection" value={http.id} options={ids<HttpId>(HTTPS).filter(([id]) => api.id !== 'grpc' || id !== 'h1')} onChange={id => patchUser(node.id, { http: id })} />
    <p className={note}>{http.about}</p>
    <H>What it needs</H>
    {list.length ? <ul>{list.map(item => <li key={item.id} className="border-b border-surface-750 py-3"><span className="flex items-center justify-between gap-3"><b>{item.name}</b><Mark state={item.state} label={STATE[item.state]} /></span><span className="mt-0.5 flex items-center gap-3"><span className="flex-1 text-sm text-zinc-400 tabular-nums">{item.text}</span><FixButton fix={item.fix} onHost={onHost} onOpen={onOpen} /></span></li>)}</ul> : <p className={note}>Nothing extra. Every backend speaks REST with JSON.</p>}
  </>
}

const NOW = ''
function Feeling({ stack, result, crowd }: { stack: Stack; result: Result; crowd: Crowd }) {
  const { node } = crowd
  const [net, setNetwork] = useState(NOW)
  const feels = useMemo(() => (result.people[node.id] && Number.isFinite(result.people[node.id].p50) ? feel(stack, result, crowd) : undefined), [stack, result, crowd, node.id])
  const looks = useMemo(() => (result.connected ? devices(stack, result).flatMap(item => item.views.filter(view => view.id.startsWith(`${node.id} `)).map(view => ({ ...view, key: `${item.id} ${view.id}`, app: item.name, kind: item.kind }))) : []), [stack, result, node.id])
  const other = useMemo(() => (net ? onNetwork(stack, node.id, net) : stack), [stack, node.id, net])
  const [asks, lives] = useMemo(() => (feels ? [askChoices(other, node.id), liveChoices(other, node.id)] : [[], []]), [other, node.id, !feels])
  if (!result.connected || !result.people[node.id]) return <p className="mt-4 text-zinc-400">Link these users to an app or a backend to see what they feel.</p>
  if (!feels) return <p className="mt-4">More arrives than your stack can take, so the wait keeps growing. Open the estimate and tap Auto-size.</p>
  const { api, live } = crowd.talk
  const { requests } = habitsOf(stack, node)
  const count = api.calls(requests)
  return <>
    {!netsOf(stack, node.id).length && <><p className="mt-1 text-sm text-zinc-400">Their connection is not counted yet. What are they on?</p><Chips label="Their network" value={undefined} options={(['4g', 'wifi', '5g', 'mix', 'fibre'] as const).map(id => [id, netById.get(id)!.short ?? netById.get(id)!.name] as const)} onChange={id => setNet(node.id, id)} /></>}
    <PercentileTable rows={[{ name: api.id === 'link' ? 'A message' : api.id === 'graphql' ? 'A query' : 'A request', value: feels.request }, ...(api.rounds(requests) > 1 ? [{ name: 'An action', hint: `${+count.toPrecision(2)} requests`, value: feels.action }] : []), ...(feels.update ? [{ name: 'A live update', hint: 'from your server to them', value: feels.update }] : [])]} />
    <p className="mt-2 text-sm text-zinc-400">{percentileNote(stack, node.id)}</p>
    <dl className="rows mt-4 text-[0.9375rem] tabular-nums">
      <div><dt>Busiest time</dt><dd>{short(crowd.load.calls)} {api.id === 'link' ? 'messages' : 'requests'} per second{crowd.load.calls > crowd.asks * 1.05 && crowd.asks > 0 ? <span className="block text-sm text-zinc-400">{short(crowd.asks)} for what they do, the rest to hear news</span> : null}</dd></div>
      <div><dt>Online at once</dt><dd>{short(crowd.online)} people{crowd.load.open ? <span className="block text-sm text-zinc-400">{short(crowd.load.open)} open connections{crowd.load.push ? `, ${short(crowd.load.push)} updates per second` : ''}</span> : null}</dd></div>
      <div><dt>Data</dt><dd>{((mb: number) => (mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${+mb.toPrecision(2)} MB`))(monthly(stack, crowd))} a month for each</dd></div>
      {looks.map(look => <div key={look.key}><dt>{look.kind === 'app' ? 'App start' : 'First view'}</dt><dd className="flex items-start justify-between gap-2"><span>{time(look.loadMs)}<span className="block text-sm text-zinc-400">{look.app}{look.on ? `, on ${look.on}` : ''}</span></span><Mark state={look.rating} label={RATING[look.rating]} /></dd></div>)}
    </dl>
    <H>Compare</H>
    <p className="mt-1 text-sm text-zinc-400">The same people, doing the same things. Choose a network, then tap a row to use it.</p>
    <Chips label="On which network" value={net} options={[[NOW, 'As it is'] as const, ...NETS.filter(item => item.id !== 'mix').map(item => [item.id, item.short ?? item.name] as const)]} onChange={setNetwork} />
    <Choices title="An action" list={asks} chosen={api.id} pick={item => item.feel?.action} onPick={id => patchUser(node.id, { api: id })} />
    <Choices title="A live update" list={lives} chosen={live.id} pick={item => item.feel?.update} onPick={id => patchUser(node.id, { live: id, ...(node.api === 'link' && !LIVES[id].both ? { api: 'rest' } : {}) })} />
    <Journey stack={stack} result={result} user={node.id} />
  </>
}
/** One row for each way to talk, with its times and what it costs your servers. */
function Choices<T extends string>({ title, list, chosen, pick, onPick }: { title: string; list: Array<Choice<T>>; chosen: string; pick: (item: Choice<T>) => { p50: number; p95: number; p99: number } | undefined; onPick: (id: T) => void }) {
  return <div className="mt-4">
    <div className="choice border-b border-surface-750 pb-1 text-sm text-zinc-400"><span>{title}</span><span>p50</span><span>p95</span><span>p99</span></div>
    {list.map(item => { const value = pick(item); return <button key={item.id} type="button" className="choice w-full border-b border-surface-750 py-2.5 text-left active:bg-surface-850" aria-pressed={chosen === item.id} onClick={() => onPick(item.id)}>
      <span className="flex min-w-0 items-center gap-2 font-semibold"><i className="dot" data-on={chosen === item.id} aria-hidden /><span className="min-w-0">{item.name}</span></span>
      {(['p50', 'p95', 'p99'] as const).map(key => <span key={key} className="font-semibold">{value ? time(value[key]) : ''}</span>)}
      <span className="text-sm text-zinc-400">{short(item.calls)}/s{item.open ? `, ${short(item.open)} connections` : ''}, {item.mb >= 1024 ? `${(item.mb / 1024).toFixed(1)} GB` : `${+item.mb.toPrecision(2)} MB`} a month{item.busy >= 0.7 ? <b className={item.busy >= 1 ? 'text-rose-300' : 'text-amber-300'}>, {percent(item.busy)} busy</b> : ''}</span>
    </button> })}
    <p className="mt-1.5 text-sm text-zinc-400">Under each name: requests at the busiest time, open connections, and the data of one person.</p>
  </div>
}

export function NetSheet({ node, stack, calm, result, onClose }: Sheeted) {
  const net = netById.get(node.ref)!
  const { mean, variance } = netTime(node)
  const mix = node.mix ?? DEFAULT_MIX
  const parts = new Map(netParts('mix', mix).map(([item, part]) => [item.id, part]))
  // Its part of an average answer, over the groups that come in here.
  const share = useMemo(() => { const steps = journey(calm, result); return Number.isFinite(result.ms) && result.ms ? steps.filter(step => step.id === 'net').reduce((sum, step) => sum + step.ms, 0) / result.ms : 0 }, [calm, result])
  const alone = stack.nodes.filter(item => item.kind === 'net').length === 1
  return (
    <Sheet title={<Title node={node} />} onClose={onClose} footer={<Remove node={node} onClose={onClose} />}>
      <Field label="Network"><select className="field w-52" aria-label="Network" value={node.ref} onChange={event => patchNode(node.id, { ref: event.target.value, mix: undefined })}>{NETS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
      <p className="pb-1 text-sm text-zinc-400">{net.about}</p>
      <dl className="rows mt-2 text-[0.9375rem]">
        <div><dt>Adds</dt><dd className="tabular-nums">{time(mean)} to each answer, give or take {time(Math.sqrt(variance))}<span className="block text-sm text-zinc-400">without the download and the way to your server</span></dd></div>
        {node.ref !== 'mix' && <div><dt>Download</dt><dd className="tabular-nums">{net.mbps} Mbps</dd></div>}
        {result.connected && share > 0 && <div><dt>{alone ? 'Its part' : 'All networks'}</dt><dd className="tabular-nums">{Math.round(share * 100)}% of an average answer</dd></div>}
      </dl>
      {node.ref === 'mix' && <section className="mt-3">{NETS.filter(item => item.id !== 'mix').map(item => <Range key={item.id} label={item.name} value={mix[item.id] ?? 0} min={0} max={100} step={5} text={`${Math.round((parts.get(item.id) ?? 0) * 100)}%`} onChange={value => patchNode(node.id, { mix: { ...mix, [item.id]: value } }, `mix-${node.id}-${item.id}`)} onDone={endMerge} />)}<p className="text-sm text-zinc-400">Slide each one compared with the others. The percentages always add up to 100.</p></section>}
      <NameField node={node} placeholder={net.name} />
      <Links node={node} stack={stack} />
      <p className="mt-4 text-sm text-zinc-400">Typical values, not measurements. Your own numbers come from real users.</p>
    </Sheet>
  )
}

export function EnvSheet({ node, calm, result, onHost, onOpen, onClose }: Omit<Sheeted, 'stack'> & { onHost: () => void; onOpen: (id: string) => void }) {
  const item = conditionById.get(node.ref)!
  const { field, cover } = item
  const effect = useMemo(() => effects(calm, result).find(entry => entry.id === node.id), [calm, result, node.id])
  return (
    <Sheet title={<Title node={node} />} onClose={onClose} footer={<Remove node={node} onClose={onClose} />}>
      <p className="text-zinc-400">{item.about}</p>
      <div className="mt-2 divide-y divide-surface-750">
        {field && <Field label={field.label} hint={field.hint}><span className="flex items-center gap-2"><NumberField label={field.label} className="w-24" value={valueOf(node)} min={field.min} max={field.max} onChange={value => { if (value !== undefined) patchNode(node.id, { value }, `value-${node.id}`) }} onDone={endMerge} /><span className="w-4 text-zinc-400" aria-hidden>{field.unit}</span></span></Field>}
        {cover && <Range label={cover.label} hint={cover.hint} value={node.cover ?? 0} min={0} max={100} step={5} text={`${node.cover ?? 0}%`} onChange={value => patchNode(node.id, { cover: value || undefined }, `cover-${node.id}`)} onDone={endMerge} />}
      </div>
      {effect && <section className="mt-4" aria-live="polite">
        <div className="flex items-center justify-between gap-3"><h3 className="font-bold">What it means here</h3><Mark state={effect.state} label={STATE[effect.state]} /></div>
        <p className="mt-2">{effect.text}</p>
        <div className="mt-3 empty:hidden"><FixButton fix={effect.fix} onHost={onHost} onOpen={onOpen} /></div>
      </section>}
      {effect?.more && <><H>What helps</H><ul className="ticks text-[0.9375rem] text-zinc-300">{effect.more.map(line => <li key={line}>{line}</li>)}</ul></>}
      <NameField node={node} placeholder={item.name} />
    </Sheet>
  )
}
/** Everything that can stand around a stack, in the order of the "Add parts" sheet. The groups in GROUPS are only examples to fill in. */
export const AROUND = [
  { title: 'Users', about: 'Make your own. You set how many, where, on what network, and REST, GraphQL, WebSocket or another protocol.', kind: 'users' as const, items: [{ id: '', name: 'Your own users', about: 'Everything about them is yours to set.', icon: 'users' as const }] },
  { title: 'Connection', about: 'It stands between the users and your apps, and adds its delay.', kind: 'net' as const, items: NETS },
  { title: 'Conditions', about: 'They need no links. Tap one to see what it does to your stack.', kind: 'env' as const, items: CONDITIONS }
]
