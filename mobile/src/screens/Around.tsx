import { useMemo } from 'react'
import { Trash2 } from 'lucide-react'
import { devices, stages } from '../analysis'
import { canLink, endMerge, link, patchNode, removeEdge, removeNode } from '../builder/store'
import { CONDITIONS, DEFAULT_MIX, DEVICES, GROUPS, NETS, conditionById, groupById, netById, netParts, type DeviceId } from '../data/environment'
import { delay, cityOf } from '../data/places'
import { deviceOf, netTime, nodeName, shareOf, valueOf, type Result, type Stack, type StackNode } from '../engine'
import { effects } from '../outlook'
import { Field, H, Logo, Mark, NumberField, Range, Sheet, short, time } from '../ui'
import { FixButton, STATE, TrafficInput } from './Plan'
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

export function UsersSheet({ node, stack, result, onClose }: { node: StackNode; stack: Stack; result: Result; onClose: () => void }) {
  const groups = stack.nodes.filter(item => item.kind === 'users')
  const others = groups.reduce((sum, item) => sum + (item.id === node.id ? 0 : shareOf(item)), 0)
  const part = Math.round((shareOf(node) / (others + shareOf(node))) * 100)
  const type = groupById.get(node.ref)
  const machine = deviceOf(node) === 'machine'
  const { place } = stack.scenario
  const looks = useMemo(() => (result.connected ? devices(stack, result).flatMap(item => item.views.filter(view => view.id.startsWith(`${node.id} `)).map(view => ({ ...view, key: `${item.id} ${view.id}`, app: item.name, kind: item.kind }))) : []), [stack, result, node.id])
  const info = result.nodes[node.id]
  return (
    <Sheet title={<Title node={node} />} onClose={onClose} footer={groups.length > 1 && <Remove node={node} onClose={onClose} />}>
      <Field label="Who they are"><select className="field w-44" aria-label="Who they are" value={node.ref} onChange={event => { const next = groupById.get(event.target.value); patchNode(node.id, { ref: event.target.value, device: undefined, share: groups.length > 1 ? shareOf(node) : undefined, ...(next?.place ? { place: next.place } : {}) }) }}><option value="">Users</option>{GROUPS.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</select></Field>
      {type && <p className="pb-1 text-sm text-zinc-400">{type.about}</p>}
      <Field label="Where they are" hint={place && node.place ? `${Math.round(delay(node.place, place))} ms to ${cityOf(place)} and back` : undefined}><PlaceSelect label="Where they are" className="w-44" world value={node.place} onChange={next => patchNode(node.id, { place: next })} /></Field>
      <Field label="What they use"><select className="field w-44" aria-label="What they use" value={node.device ?? ''} onChange={event => patchNode(node.id, { device: (event.target.value || undefined) as DeviceId | undefined })}><option value="">{type?.device ? `${DEVICES[type.device].label} (usual)` : 'Depends on the network'}</option>{(Object.keys(DEVICES) as DeviceId[]).filter(id => id !== type?.device).map(id => <option key={id} value={id}>{DEVICES[id].label}</option>)}</select></Field>
      {groups.length > 1 && <Range label="Their part of the traffic" hint={info ? `${short(info.arriving)} requests per second.` : undefined} value={part} min={1} max={99} text={`${part}%`} onChange={value => patchNode(node.id, { share: +((value / (100 - value)) * others).toPrecision(4) }, `share-${node.id}`)} onDone={endMerge} />}
      {result.connected && !result.overloaded && info?.arriving > 0 && <>
        <H>What they feel</H>
        <dl className="rows mt-2 text-[0.9375rem]">
          <div><dt>An answer</dt><dd className="tabular-nums">{time(info.ms)}, slowest 5% over {time(info.p95)}</dd></div>
          {looks.map(look => <div key={look.key}><dt>{look.kind === 'app' ? 'App start' : 'First view'}</dt><dd className="flex items-start justify-between gap-2 tabular-nums"><span>{time(look.loadMs)}<span className="block text-sm text-zinc-400">{look.app}{look.on ? `, on ${look.on}` : ''}</span></span><Mark state={look.rating} label={RATING[look.rating]} /></dd></div>)}
        </dl>
        {machine && <p className="mt-2 text-sm text-zinc-400">Machines wait for answers, not for screens.</p>}
      </>}
      <H>{groups.length > 1 ? 'Traffic of all groups together' : 'Traffic'}</H>
      <div className="mt-2"><TrafficInput stack={stack} full /></div>
      <NameField node={node} placeholder={type?.name ?? 'Users'} />
      <Links node={node} stack={stack} />
    </Sheet>
  )
}

export function NetSheet({ node, stack, result, onClose }: { node: StackNode; stack: Stack; result: Result; onClose: () => void }) {
  const net = netById.get(node.ref)!
  const { mean, variance } = netTime(node)
  const mix = node.mix ?? DEFAULT_MIX
  const parts = new Map(netParts('mix', mix).map(([item, part]) => [item.id, part]))
  const time0 = useMemo(() => stages(stack, result).find(stage => stage.id === node.id)?.ms ?? 0, [stack, result, node.id])
  return (
    <Sheet title={<Title node={node} />} onClose={onClose} footer={<Remove node={node} onClose={onClose} />}>
      <Field label="Network"><select className="field w-52" aria-label="Network" value={node.ref} onChange={event => patchNode(node.id, { ref: event.target.value, mix: undefined })}>{NETS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
      <p className="pb-1 text-sm text-zinc-400">{net.about}</p>
      <dl className="rows mt-2 text-[0.9375rem]">
        <div><dt>Adds</dt><dd className="tabular-nums">{time(mean)} to each answer, give or take {time(Math.sqrt(variance))}<span className="block text-sm text-zinc-400">before the way to your server</span></dd></div>
        {node.ref !== 'mix' && <div><dt>Download</dt><dd className="tabular-nums">{net.mbps} Mbps</dd></div>}
        {result.connected && time0 > 0 && Number.isFinite(result.ms) && <div><dt>Its part</dt><dd className="tabular-nums">{Math.round((time0 / result.ms) * 100)}% of a typical answer</dd></div>}
      </dl>
      {node.ref === 'mix' && <section className="mt-3">{NETS.filter(item => item.id !== 'mix').map(item => <Range key={item.id} label={item.name} value={mix[item.id] ?? 0} min={0} max={100} step={5} text={`${Math.round((parts.get(item.id) ?? 0) * 100)}%`} onChange={value => patchNode(node.id, { mix: { ...mix, [item.id]: value } }, `mix-${node.id}-${item.id}`)} onDone={endMerge} />)}<p className="text-sm text-zinc-400">Slide each one compared with the others. The percentages always add up to 100.</p></section>}
      <NameField node={node} placeholder={net.name} />
      <Links node={node} stack={stack} />
      <p className="mt-4 text-sm text-zinc-400">Typical values, not measurements. Your own numbers come from real users.</p>
    </Sheet>
  )
}

export function EnvSheet({ node, stack, result, onHost, onOpen, onClose }: { node: StackNode; stack: Stack; result: Result; onHost: () => void; onOpen: (id: string) => void; onClose: () => void }) {
  const item = conditionById.get(node.ref)!
  const { field, cover } = item
  const effect = useMemo(() => effects(stack, result).find(entry => entry.id === node.id)!, [stack, result, node.id])
  return (
    <Sheet title={<Title node={node} />} onClose={onClose} footer={<Remove node={node} onClose={onClose} />}>
      <p className="text-zinc-400">{item.about}</p>
      <div className="mt-2 divide-y divide-surface-750">
        {field && <Field label={field.label} hint={field.hint}><span className="flex items-center gap-2"><NumberField label={field.label} className="w-24" value={valueOf(node)} min={field.min} max={field.max} onChange={value => { if (value !== undefined) patchNode(node.id, { value }, `value-${node.id}`) }} onDone={endMerge} /><span className="w-4 text-zinc-400" aria-hidden>{field.unit}</span></span></Field>}
        {cover && <Range label={cover.label} hint={cover.hint} value={node.cover ?? 0} min={0} max={100} step={5} text={`${node.cover ?? 0}%`} onChange={value => patchNode(node.id, { cover: value || undefined }, `cover-${node.id}`)} onDone={endMerge} />}
      </div>
      <section className="mt-4" aria-live="polite">
        <div className="flex items-center justify-between gap-3"><h3 className="font-bold">What it means here</h3><Mark state={effect.state} label={STATE[effect.state]} /></div>
        <p className="mt-2">{effect.text}</p>
        <div className="mt-3 empty:hidden"><FixButton fix={effect.fix} onHost={onHost} onOpen={onOpen} /></div>
      </section>
      {effect.more && <><H>What helps</H><ul className="ticks text-[0.9375rem] text-zinc-300">{effect.more.map(line => <li key={line}>{line}</li>)}</ul></>}
      <NameField node={node} placeholder={item.name} />
    </Sheet>
  )
}
/** Everything that can stand around a stack, in the order of the "Add parts" sheet. */
export const AROUND = [
  { title: 'People', about: 'Each group gets a part of the traffic, a place and a device.', kind: 'users' as const, items: GROUPS },
  { title: 'Connection', about: 'It stands between the users and your apps, and adds its delay.', kind: 'net' as const, items: NETS },
  { title: 'Conditions', about: 'They need no links. Tap one to see what it does to your stack.', kind: 'env' as const, items: CONDITIONS }
]
