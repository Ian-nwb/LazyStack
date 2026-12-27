import { useMemo, useState } from 'react'
import { Check, ChevronRight, Plus, Rocket, Trash2 } from 'lucide-react'
import { dollars, groups } from '../../../src/planner/analysis'
import { addServer, cityFor, commit, endMerge, patchHardware, patchNode, patchScenario, patchServer, removeServer, setHost, setPlace } from '../builder/store'
import { CPU_GENERATIONS, EDGE_MS, HOSTS, HOST_KINDS, hostById, ownHost, placesFor, priceAt, away, type Audience, type Hardware, type Host, type HostKind } from '../../../src/planner/data/hosts'
import { PLACES, WORLD, cityOf, countryOf } from '../../../src/planner/data/places'
import { audienceOf, evaluate, findHost, hardwareOf, nodeName, placeOf, roleOf, runsSomewhere, type Result, type Stack, type StackNode } from '../../../src/planner/engine'
import { offers } from '../../../src/planner/outlook'
import { Bar, Field, H, HostLogo, NumberField, Sheet, SizeField, Stepper, time } from '../ui'

const CORES = [1, 2, 3, 4, 6, 8, 10, 12, 16, 20, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512]
const RAM = [0.5, 1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512, 768, 1024, 2048, 4096, 8192]
const gb = (value: number) => `${+value.toPrecision(3)} GB`
const mb = (value: number) => (value >= 1024 ? `${(value / 1024).toFixed(1)} GB` : `${Math.round(value)} MB`)
const cores = (count: number) => `${count} core${count === 1 ? '' : 's'}`
/** What a host costs in this city. */
export function hostPrice(host: Host, place?: string): string {
  const [low, high] = priceAt(host, place)
  return host.home && host.kind === 'self' ? `about ${dollars(low)} of power a month` : Math.round(low) === Math.round(high) ? `${dollars(low)} a month` : `${dollars(low)} to ${dollars(high)} a month`
}

// ---------------------------------------------------------------- cities
const AREAS = [...new Set(PLACES.map(place => place.area))]
const fullName = (city: string, country: string) => (city === country ? city : `${city}, ${country}`)
export function PlaceSelect({ label, value, world, empty = 'Not said', className = '', onChange }: { label: string; value: string | undefined; world?: boolean; empty?: string; className?: string; onChange: (place: string | undefined) => void }) {
  return <select className={`field ${className}`} aria-label={label} value={value ?? ''} onChange={event => onChange(event.target.value || undefined)}>
    <option value="">{empty}</option>{world && <option value={WORLD}>All over the world</option>}
    {AREAS.map(area => <optgroup key={area} label={area}>{PLACES.filter(place => place.area === area).map(place => <option key={place.id} value={place.id}>{fullName(place.city, place.country)}</option>)}</optgroup>)}
  </select>
}
/** The cities a host or a service has, closest first, with what each costs when that differs. */
export function Cities({ at, value, from, whose, price, onPick }: { at: Host['at']; value: string | undefined; from: Audience; whose: string; price?: (place: string) => [number, number]; onPick: (place: string) => void }) {
  const [all, setAll] = useState(false)
  const list = placesFor({ at }, from)
  const shown = list.filter((item, i) => all || list.length <= 6 || i < 5 || item.id === value)
  return <>
    {shown.map(item => <button key={item.id} type="button" className="row w-full text-left" aria-pressed={item.id === value} onClick={() => onPick(item.id)}>
      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{cityOf(item.id)}</span><span className="block truncate text-sm text-zinc-400 tabular-nums">{item.ms === undefined ? countryOf(item.id) : item.ms < 1 ? `right where ${whose}` : `${Math.round(item.ms)} ms from ${whose.replace(/ (are|is)$/, '')}`}</span></span>
      {price && <span className="shrink-0 text-right text-sm text-zinc-300 tabular-nums">{(([low, high]) => (Math.round(low) === Math.round(high) ? dollars(low) : `${dollars(low)} to ${dollars(high)}`))(price(item.id))}</span>}
      <span className="grid w-5 shrink-0 place-items-center">{item.id === value && <Check size={20} aria-label="Chosen" />}</span>
    </button>)}
    {shown.length < list.length && <button type="button" className="btn mt-3 w-full" onClick={() => setAll(true)}>All {list.length} cities</button>}
  </>
}

// ---------------------------------------------------------------- the size of a server
/** Clock, processor and price. Cores and memory stand above, because they matter most. */
export function HardwareFields({ id, hardware }: { id: string; hardware: Hardware }) {
  const set = (patch: Partial<Hardware>, merge = '') => patchHardware(id, patch, merge)
  return <>
    <div className="mt-3 grid grid-cols-2 gap-3">
      <SizeField label="Cores" value={hardware.cores} sizes={CORES} min={1} max={512} onChange={value => set({ cores: Math.round(value) }, 'cores')} onDone={endMerge} />
      <SizeField label="Memory (GB)" value={hardware.ramGb} sizes={RAM} min={0.25} max={8192} onChange={value => set({ ramGb: value }, 'ram')} onDone={endMerge} />
    </div>
    <div className="mt-2 divide-y divide-surface-750">
      <Field label="Cost a month ($)" hint="For each server."><NumberField label="Cost of each server in dollars a month" className="w-24" value={hardware.cost} min={0} max={1e6} onChange={next => { if (next !== undefined) set({ cost: next }, 'cost') }} onDone={endMerge} /></Field>
      <Field label="Clock speed (GHz)" hint="With all cores busy."><NumberField label="Clock speed in GHz" className="w-24" value={hardware.ghz} min={0.5} max={8} onChange={next => { if (next) set({ ghz: next }, 'ghz') }} onDone={endMerge} /></Field>
      <label className="block py-3"><span className="font-semibold">Processor</span><select className="field mt-1 w-full" value={CPU_GENERATIONS.reduce((best, item) => (Math.abs(item.ipc - hardware.ipc) < Math.abs(best.ipc - hardware.ipc) ? item : best)).ipc} onChange={event => set({ ipc: +event.target.value })}>{CPU_GENERATIONS.map(item => <option key={item.ipc} value={item.ipc}>{item.label}</option>)}</select></label>
      <label className="flex min-h-14 items-center justify-between gap-3"><span><span className="block font-semibold">Two threads per core</span><span className="block text-sm text-zinc-400">Adds about a quarter. Leave it off when you count threads as cores.</span></span><input type="checkbox" className="size-6 shrink-0 accent-current" checked={hardware.smt} onChange={event => set({ smt: event.target.checked })} /></label>
    </div>
  </>
}
/** How much of these servers the traffic uses. */
export function Fullness({ stack, host, place }: { stack: Stack; host: Host; place?: string }) {
  const group = groups(stack, evaluate(stack) as Result).find(item => item.host?.id === host.id && (item.place ?? '') === (place ?? ''))
  if (!group?.hardware || !group.busy) return null
  const all = group.hardware.cores * group.servers
  const memory = group.hardware.ramGb * 1024 * group.servers
  const hot = (share: number) => (share >= 1 ? 'full' : share > 0.7 ? 'warm' : undefined)
  const few = (value: number) => (value < 10 ? +value.toPrecision(2) : Math.round(value))
  return <><ul className="mt-3"><Bar name="Processor" value={`${few(group.busy)} of ${cores(all)} busy`} share={group.busy / all} hot={hot(group.busy / all)} /><Bar name="Memory" value={`${mb(group.memoryMb)} of ${mb(memory)}`} share={group.memoryMb / memory} hot={hot(group.memoryMb / memory)} /></ul>
    {group.servers < group.needed || group.busy / all > 0.7 ? <p className="mt-1 text-sm text-amber-300">This traffic needs {group.needed} of them, to keep each under 70%.</p> : null}</>
}

// ---------------------------------------------------------------- the sheet
type Page = 'now' | 'list' | 'setups'
/** Choose where everything runs, or where one part runs. */
export function HostSheet({ stack, node, setups, onClose }: { stack: Stack; node?: StackNode; setups?: boolean; onClose: () => void }) {
  const host = findHost(stack, node ? node.host : stack.scenario.host)
  const [wanted, setPage] = useState<Page>(setups ? 'setups' : host ? 'now' : 'list')
  const page = wanted === 'now' && !host ? 'list' : wanted
  const pick = (id: string | undefined, place?: string) => { setHost(id, node?.id, place); if (id) setPage('now'); else if (node) onClose() }
  return (
    <Sheet title={page === 'setups' ? 'Ready for production' : node ? `Where ${nodeName(node)} runs` : 'Where it runs'} page={page} onClose={onClose}
      footer={page === 'now' ? <div className="flex gap-2"><button type="button" className="btn min-h-11 flex-1" onClick={() => setPage('list')}>Choose another</button><button type="button" className="btn btn-primary min-h-11 flex-1" onClick={onClose}>Done</button></div> : host || page === 'setups' ? <button type="button" className="btn min-h-11 w-full" onClick={() => setPage(host ? 'now' : 'list')}>{host ? `Back to ${host.name}` : 'All hosts'}</button> : undefined}>
      {page === 'setups' ? <Setups stack={stack} onUse={() => setPage('now')} /> : page === 'now' ? <Chosen stack={stack} node={node} host={host!} /> : <Hosts stack={stack} node={node} chosen={host?.id} onPick={pick} onNew={() => { addServer(node?.id); setPage('now') }} onSetups={() => setPage('setups')} />}
    </Sheet>
  )
}

/** Where calls to this part come from: the rest of the stack for a part, otherwise the users. */
function around(stack: Stack, node?: StackNode): { from: Audience; whose: string } {
  const { place } = stack.scenario
  if (node && place) return { from: [[place, 1]], whose: 'the rest is' }
  return { from: audienceOf(stack), whose: 'your users are' }
}

function Chosen({ stack, node, host }: { stack: Stack; node?: StackNode; host: Host }) {
  const place = node ? node.place : stack.scenario.place
  const { from, whose } = around(stack, node)
  const own = stack.scenario.mine?.find(server => server.id === host.id)
  const users = stack.nodes.filter(item => item.kind === 'users')
  const pick = (next: string | undefined) => setPlace(next, node?.id)
  const hardware = host.kind === 'serverless' || host.kind === 'managed' ? undefined : hardwareOf(stack, host)
  const group = !node && groups(stack, evaluate(stack) as Result).find(item => item.main)
  return <>
    <div className="flex items-center gap-3"><HostLogo host={host} size={32} /><div className="min-w-0 flex-1"><p className="truncate text-lg font-bold">{host.name}</p><p className="text-sm text-zinc-400">{HOST_KINDS[host.kind].label}{place ? `, ${cityOf(place)}` : ''}</p></div></div>
    {own ? <>
      <label className="mt-3 block"><span className="font-semibold">Name</span><input className="field mt-1 w-full" type="text" maxLength={40} value={own.name} onChange={event => patchServer(own.id, { name: event.target.value }, 'server-name')} onBlur={() => { if (!own.name.trim()) patchServer(own.id, { name: 'My server' }); endMerge() }} /></label>
      <HardwareFields id={own.id} hardware={own.hardware} />
      {group && <Stepper label="How many of them" value={group.servers} max={1000} onChange={value => patchScenario({ servers: value })} />}
      <Fullness stack={stack} host={host} place={place} />
      <H>Where it stands</H>
      <PlaceSelect label="City of this server" className="mt-2 w-full" value={place} empty="Choose a city" onChange={pick} />
      {place && from.length > 0 && <p className="mt-2 text-sm text-zinc-400 tabular-nums">{away(from, place) < 1 ? `Right where ${whose}.` : `${Math.round(away(from, place))} ms from ${whose.replace(/ (are|is)$/, '')}, there and back.`}</p>}
      <label className="mt-1 flex min-h-14 items-center justify-between gap-3"><span><span className="block font-semibold">At home or in the office</span><span className="block text-sm text-zinc-400">Then power cuts and your internet line reach it.</span></span><input type="checkbox" className="size-6 shrink-0 accent-current" checked={own.home} onChange={event => patchServer(own.id, { home: event.target.checked })} /></label>
      <button type="button" className="btn mt-4 w-full" onClick={() => removeServer(own.id)}><Trash2 size={18} />Delete this server</button>
    </> : <>
      <p className="mt-2 text-sm text-zinc-400">{HOST_KINDS[host.kind].about}</p>
      <dl className="rows mt-3 text-[0.9375rem]">
        <div><dt>Price</dt><dd className="tabular-nums">{stack.scenario.hardware && !node ? `${dollars(stack.scenario.hardware.cost)} a month for your size` : hostPrice(host, place)}{host.kind !== 'serverless' && host.kind !== 'managed' && host.kind !== 'self' && !(stack.scenario.hardware && !node) ? ' for each server' : ''}{host.fee ? <span className="block text-sm text-zinc-400">and {dollars(host.fee)} for the {host.feeFor}</span> : null}</dd></div>
        <div><dt>Size</dt><dd>{host.kind === 'serverless' ? `Up to ${gb(host.ramMb / 1024)} for each copy. It grows by itself.` : `${cores(hardware?.cores ?? host.cores)} and ${gb(hardware?.ramGb ?? host.ramMb / 1024)}${host.min > 1 ? `, at least ${host.min} of them` : ''}${host.grows ? '. It adds more by itself.' : ''}`}</dd></div>
        <div><dt>Uptime promise</dt><dd>{host.sla ? `${host.sla}%${host.slaFor ? ` ${host.slaFor}` : ''}` : host.home ? 'None but your own' : 'None is listed'}</dd></div>
        {host.cdn && <div><dt>Files</dt><dd>Sent from a city near each reader</dd></div>}
        {host.runs && host.runs.length > 1 && <div><dt>Also runs</dt><dd>{host.runs.filter(id => id !== node?.ref).map(id => nodeName({ kind: 'db', ref: id } as StackNode)).join(', ')}</dd></div>}
      </dl>
      <H>City</H>
      {users.length === 1 && !users[0].place && <Field label="Your users are in"><PlaceSelect label="Where your users are" className="w-40" world value={undefined} onChange={next => patchNode(users[0].id, { place: next })} /></Field>}
      {host.at === 'edge' ? <p className="mt-1 text-zinc-400">It runs in hundreds of cities at once, so it is about {EDGE_MS} ms from everybody. A database in one city is still far from most of them.</p>
        : host.at === 'any' ? <PlaceSelect label="City it runs in" className="mt-2 w-full" value={place} empty="Choose a city" onChange={pick} />
        : <Cities at={host.at} value={place} from={from} whose={whose} price={id => priceAt(host, id)} onPick={pick} />}
      {hardware && !node && host.kind !== 'containers' && <details className="group mt-4" open={host.kind === 'self'}><summary className="flex min-h-12 items-center justify-between font-semibold">Set cores and memory<ChevronRight size={20} className="text-zinc-400 group-open:rotate-90" aria-hidden /></summary><HardwareFields id={host.id} hardware={hardware} />{stack.scenario.hardware && <button type="button" className="btn mt-2 w-full" onClick={() => patchScenario({ hardware: undefined })}>Back to the usual size</button>}</details>}
      {hardware && <Fullness stack={stack} host={host} place={place} />}
    </>}
  </>
}

type Filter = HostKind | '' | 'production'
const KINDS = Object.keys(HOST_KINDS) as HostKind[]
const PRODUCTION = 'Providers that promise at least 99.9% uptime and give money back when it is less. Run two copies to get the most from it.'
let lastSort: 'kind' | 'price' | 'near' = 'kind'
function Hosts({ stack, node, chosen, onPick, onNew, onSetups }: { stack: Stack; node?: StackNode; chosen: string | undefined; onPick: (id: string | undefined, place?: string) => void; onNew: () => void; onSetups: () => void }) {
  const [filter, setFilter] = useState<Filter>('')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(lastSort)
  const { from, whose } = around(stack, node)
  // A database or proxy cannot live on a platform that only runs functions, and a managed one runs only what it knows.
  const possible = useMemo(() => HOSTS.filter(host => (host.runs ? !!node && host.runs.includes(node.ref) : !node || host.kind !== 'serverless' || ['server', 'job', 'client'].includes(roleOf(node)))), [node?.ref, node?.kind])
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const list = useMemo(() => possible.filter(host => (!filter || (filter === 'production' ? (host.sla ?? 0) >= 99.9 : host.kind === filter)) && words.every(word => `${host.name} ${HOST_KINDS[host.kind].label} ${HOST_KINDS[host.kind].short} ${typeof host.at === 'object' ? Object.keys(host.at).map(cityOf).join(' ') : ''}`.toLowerCase().includes(word))).map(host => {
    // A search for a city shows, and picks, that city.
    const asked = words.length && typeof host.at === 'object' ? Object.keys(host.at).find(id => words.some(word => word.length > 2 && cityOf(id).toLowerCase().includes(word))) : undefined
    const place = cityFor(stack, host.id, asked ?? stack.scenario.place, from)
    return { host, asked, place, ms: host.at === 'edge' ? EDGE_MS : place && from.length ? away(from, place) : undefined, price: priceAt(host, place)[0] + priceAt(host, place)[1] }
  }), [possible, filter, query, stack])
  const sections = sort === 'kind' ? [...(node ? (['managed'] as HostKind[]) : []), ...KINDS.filter(kind => kind !== 'managed')].map(kind => [kind, list.filter(item => item.host.kind === kind)] as const).filter(([, items]) => items.length) : [['', [...list].sort((a, b) => (sort === 'price' ? a.price - b.price : (a.ms ?? 1e4) - (b.ms ?? 1e4) || a.price - b.price))] as const]
  const mine = stack.scenario.mine ?? []
  const users = stack.nodes.filter(item => item.kind === 'users')
  const custom = (!filter || filter === 'custom') && (!words.length || words.every(word => 'custom server own cores ram memory my'.includes(word)))
  const main = findHost(stack, stack.scenario.host)
  const parts = stack.nodes.some(item => runsSomewhere(item))
  return <>
    <input className="field w-full" type="search" placeholder={`Search ${possible.length} hosts or a city`} aria-label="Search hosts" value={query} onChange={event => setQuery(event.target.value)} />
    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Kind of hosting">{([['', 'All'], ['production', 'Production'], ...KINDS.filter(kind => kind === 'custom' || possible.some(host => host.kind === kind)).map(kind => [kind, HOST_KINDS[kind].short])] as Array<[Filter, string]>).map(([id, label]) => <button key={id} type="button" className="chip" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}</div>
    {!node && users.length === 1 && !users[0].place && <div className="mt-2 border-b border-surface-750"><Field label="Your users are in" hint="Then the closest city comes first."><PlaceSelect label="Where your users are" className="w-40" world value={undefined} onChange={next => patchNode(users[0].id, { place: next })} /></Field></div>}
    {node && !filter && !words.length && <button type="button" className="row mt-2 w-full text-left" aria-pressed={!chosen} onClick={() => onPick(undefined)}><HostLogo host={main} size={26} /><span className="flex-1"><span className="block font-semibold">Same as the rest</span><span className="block text-sm text-zinc-400">{main ? `${main.name}${stack.scenario.place ? `, ${cityOf(stack.scenario.place)}` : ''}` : 'Nothing chosen yet'}</span></span>{!chosen && <Check size={20} aria-label="Chosen" />}</button>}
    {custom && <section className="mt-4">
      <h3 className="font-bold">Custom server</h3>
      {mine.map(server => { const host = ownHost(server); return <button key={server.id} type="button" className="row w-full text-left" aria-pressed={chosen === server.id} onClick={() => onPick(server.id)}><HostLogo host={host} size={26} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{server.name}</span><span className="block text-sm text-zinc-400">{cores(server.hardware.cores)}, {gb(server.hardware.ramGb)}, {hostPrice(host)}</span></span>{chosen === server.id && <Check size={20} aria-label="Chosen" />}</button> })}
      <button type="button" className="row w-full text-left" onClick={onNew}><span className="grid size-[26px] shrink-0 place-items-center"><Plus size={22} aria-hidden /></span><span className="min-w-0 flex-1"><span className="block font-semibold">{mine.length ? 'Another custom server' : 'Set your own cores and RAM'}</span><span className="block text-sm text-zinc-400">With your price, processor and city</span></span><ChevronRight size={18} className="shrink-0 text-zinc-500" aria-hidden /></button>
    </section>}
    {!node && parts && !words.length && (!filter || filter === 'production') && <button type="button" className="row w-full text-left" onClick={onSetups}><span className="grid size-[26px] shrink-0 place-items-center"><Rocket size={22} aria-hidden /></span><span className="min-w-0 flex-1"><span className="block font-semibold">Set everything up for production</span><span className="block text-sm text-zinc-400">Your whole stack at five providers, with price and uptime</span></span><ChevronRight size={18} className="shrink-0 text-zinc-500" aria-hidden /></button>}
    {filter !== 'custom' && list.length > 0 && <div className="mt-4 flex items-center justify-between gap-3"><span className="text-sm text-zinc-400">{list.length} host{list.length === 1 ? '' : 's'}</span><select className="field" aria-label="Order of the hosts" value={sort} onChange={event => { lastSort = event.target.value as typeof sort; setSort(lastSort) }}><option value="kind">By kind</option><option value="price">Cheapest first</option><option value="near">Closest first</option></select></div>}
    {filter === 'production' && <p className="mt-2 text-sm text-zinc-400">{PRODUCTION}</p>}
    {sections.map(([kind, items]) => <section key={kind} className="mt-4">
      {kind && <><h3 className="font-bold">{HOST_KINDS[kind].label}</h3><p className="mt-0.5 text-sm text-zinc-400">{filter === kind ? `${HOST_KINDS[kind].about} ` : ''}Good for {HOST_KINDS[kind].good}.</p></>}
      {items.map(({ host, asked, place, ms }) => <button key={host.id} type="button" className="row w-full text-left" aria-pressed={chosen === host.id} onClick={() => onPick(host.id, asked)}><HostLogo host={host} size={26} /><span className="min-w-0 flex-1"><span className="block font-semibold">{host.name}</span><span className="block text-sm text-zinc-400 tabular-nums">{host.kind === 'serverless' ? 'Grows by itself' : `${cores(host.cores)}, ${gb(host.ramMb / 1024)}`}, {hostPrice(host, place)}</span>{(place || host.at === 'edge' || host.sla) && <span className="block text-sm text-zinc-400 tabular-nums">{[place && host.at !== 'any' ? `${cityOf(place)}${ms === undefined ? '' : ms < 1 ? ', right there' : `, ${Math.round(ms)} ms`}` : host.at === 'edge' ? `Every city, ${EDGE_MS} ms` : '', host.sla ? `promises ${host.sla}%` : ''].filter(Boolean).join(' · ')}</span>}</span>{chosen === host.id && <Check size={20} aria-label="Chosen" />}</button>)}
    </section>)}
    {!list.length && filter !== 'custom' && <p className="py-8 text-center text-zinc-400">No host matches. Try a provider, a kind or a city.</p>}
    {!node && chosen && !filter && !words.length && <button type="button" className="btn mt-5 w-full" onClick={() => onPick(undefined)}>No host yet</button>}
    <p className="mt-4 text-sm text-zinc-400">Prices are rough. Those of servers were compared in December 2026; app platforms, serverless and hosted databases are estimates. {from.length ? `The city shown is the closest to where ${whose}, or the one you have now.` : 'Say where your users are, and the closest city is shown.'} Look at the provider’s own page before you decide. Names and logos belong to their owners.</p>
  </>
}

function Setups({ stack, onUse }: { stack: Stack; onUse: () => void }) {
  const list = useMemo(() => offers(stack), [stack])
  const files = stack.nodes.filter(node => ['sqlite', 'pocketbase'].includes(node.ref))
  return <>
    <p className="text-zinc-400">Your apps run at one provider, each database moves to a service that keeps backups and a standby, and what is left gets a second copy. Undo brings the old setup back.</p>
    {list.map(({ setup, stack: next, cost, down, ms, city, upkeep, rest }) => <section key={setup.id} className="flex items-start gap-3 border-b border-surface-750 py-4">
      <span className="mt-0.5"><HostLogo host={hostById.get(setup.app)} size={26} /></span>
      <div className="min-w-0 flex-1"><h3 className="font-bold">{setup.name}</h3><p className="text-sm text-zinc-400">{setup.about}</p>
        <p className="mt-1 font-semibold tabular-nums">{cost} a month</p><p className="text-sm text-zinc-400 tabular-nums">{city}, answers in {time(ms)}, down {down} a year, upkeep {upkeep.toFixed(1)} of 10</p>
        {rest && <p className="mt-0.5 text-sm text-zinc-400">{rest}</p>}</div>
      <button type="button" className="btn shrink-0" onClick={() => { commit(next); onUse() }}>Use it</button>
    </section>)}
    {files.length > 0 && <p className="mt-4 text-sm text-amber-300">{files.map(nodeName).join(', ')} keeps its data in one file, so it cannot have a standby. PostgreSQL can.</p>}
    <p className="mt-4 text-sm text-zinc-400">These are starting points for the traffic you set. Prices are rough and leave out backups, support plans and most of the data you send.</p>
  </>
}
/** For a badge or a button: "Hetzner Cloud, Singapore". */
export const hostAndCity = (stack: Stack, node: StackNode, host: Host) => { const place = placeOf(stack, node); return place ? `${host.name}, ${cityOf(place)}` : host.name }
