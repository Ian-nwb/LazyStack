/**
 * Estimates what a stack can carry. Pure functions, no UI.
 *
 * Every part is a queue with some servers: load = arriving work ÷ capacity. Waiting time follows the M/M/c queue
 * (Erlang C), and requests in progress follow Little's law. Speeds come from the data files, which say whether a
 * number was measured, published or assumed. When it is known where the users and the servers are, the way between
 * them counts too, and so does the network the users are on. Each group of users has its own way to talk, so a request
 * can be one row over REST or a whole screen over GraphQL. p50, p95 and p99 come from every way a request can go.
 */
import { TECH_CATALOG } from '../data/frameworks'
import { DATABASE_CATALOG } from '../data/databases'
import bench from './data/bench.json'
import { DATABASE_NOTES, PROXIES } from './data/databases'
import { FRAMEWORK_NOTES } from './data/frameworks'
import { conditionById, groupById, netById, netParts, type DeviceId } from './data/environment'
import { EDGE_MS, REF_GHZ, SMT_GAIN, closest, hostById, offers, ownHost, priceAt, type Audience, type Hardware, type Host, type OwnServer } from './data/hosts'
import { delay } from './data/places'
import { DISTANCES, OTHER_HOST_MS, OTHER_PROVIDER_MS, effortOf, serviceOf, type Distance, type Team } from './data/planning'
import { APIS, DEFAULT_EVERY, DEFAULT_MINUTES, DEFAULT_UPDATES, FORMATS, HOLDERS, HOLD_S, HTTPS, LIVES, PACK_MS, RECONNECT_S, type Api, type ApiId, type Format, type FormatId, type Http, type HttpId, type Live, type LiveId } from './data/protocols'
import { RUNTIMES, type Runtime } from './data/runtimes'
import { DEFAULT_STORED, serviceById } from './data/services'
import { either, measure, shift, sure, then, whole, type Part, type Percentiles } from './spread'

/** `net` is a connection such as 4G, `env` a condition such as power cuts, and `svc` a service that someone else runs. */
export type NodeKind = 'users' | 'net' | 'env' | 'tech' | 'db' | 'proxy' | 'svc'
export interface StackNode {
  id: string
  kind: NodeKind
  /** Catalog id; empty for plain users. */
  ref: string
  x: number
  y: number
  copies: number
  cores: number
  /** CPU time of your own code per request (servers) or per job (workers), in ms. For a service, the time of one call. */
  work?: number
  /** Caches and CDNs: how much they answer themselves, 0 to 1. */
  hit?: number
  /** Your own measured requests per second and core; replaces the built-in number. */
  perCore?: number
  /** Your own limit of requests in progress per copy. */
  slots?: number
  /** Your own name for it, such as "orders". */
  name?: string
  /** Where it runs, when that is not the stack's own host. */
  host?: string
  /** The city: where a group of users is, or where a service or a part with its own host runs. */
  place?: string
  /** Users only: their number next to the other groups, and what they hold in their hands. */
  share?: number
  device?: DeviceId
  /** Users only: how they talk to the app. */
  api?: ApiId
  live?: LiveId
  format?: FormatId
  http?: HttpId
  /** Users only: what one of them does in a day. Without a number here, the one of the scenario counts. */
  actions?: number
  requests?: number
  minutes?: number
  /** Users only: updates that each gets in a minute, and seconds between two questions when they poll. */
  updates?: number
  every?: number
  /** Users only: size of an answer in KB. */
  kb?: number
  /** Mixed networks only: percent on each. */
  mix?: Record<string, number>
  /** Conditions: the number that belongs to it, and the percent something else takes over. File storage: the GB kept. */
  value?: number
  cover?: number
}
/** `calls`: queries or calls per request. From users, clients and proxies it is the share of the traffic instead. */
export interface StackEdge { id: string; from: string; to: string; calls: number }
/** The sum behind `rps` when it starts from people. `daily` counts all groups; `actions` and `requests` are for those without their own. */
export interface Traffic { by: 'users' | 'rps'; daily: number; actions: number; requests: number; peak: number }
export interface Goals { cost?: number; p95?: number; p99?: number; weeks?: number }
export interface Scenario {
  /** Requests per second at the busiest time. With `traffic.by` users it is worked out from them. */
  rps: number
  reads: number
  weight: number
  traffic?: Traffic
  distance?: Distance
  /** Size of a typical answer. */
  payloadKb?: number
  host?: string
  /** The city everything runs in, unless a part has its own host. */
  place?: string
  /** The user's own size for a host from the list. A custom server keeps its size in `mine`. */
  hardware?: Hardware
  /** Custom servers. Their ids can be used wherever a host id can. */
  mine?: OwnServer[]
  /** Servers you run; at least what the load needs when empty. */
  servers?: number
  team?: Team
  goals?: Goals
}
export const DEFAULT_TRAFFIC: Traffic = { by: 'users', daily: 50000, actions: 20, requests: 3, peak: 4 }
export const averageRps = (t: Traffic) => (t.daily * t.actions * t.requests) / 86400
export const MAX_RPS = 1e7
/** People a day to requests per second at the busiest time. */
export const peakRps = (t: Traffic) => Math.min(MAX_RPS, Math.max(1, Math.round(averageRps(t) * t.peak)))
/** The other way round: people a day that this many requests per second is enough for. */
export const dailyUsers = (rps: number, t: Traffic) => (rps * 86400) / Math.max(1e-9, t.actions * t.requests * t.peak)
export interface Stack { nodes: StackNode[]; edges: StackEdge[]; scenario: Scenario }

export type Basis = 'measured' | 'published' | 'borrowed' | 'assumed' | 'yours'
export interface Speed { perCore: number; basis: Basis; why: string }

export interface BenchRow { json: number; db: number; html: number; queries: number; updates: number; curve: { c: number; rps: number; ms: number | null; bad: number }[]; entry: string; dbEntry: string; dbName: string; oneProcess?: boolean }
export const BENCH = bench.rows as unknown as Record<string, BenchRow>
export const BENCH_CORES = bench.cores

export const techById = new Map(TECH_CATALOG.map(tech => [tech.id, tech]))
export const dbById = new Map(DATABASE_CATALOG.map(db => [db.id as string, db]))
export const proxyById = new Map(PROXIES.map(proxy => [proxy.id as string, proxy]))
export const DEFAULT_WORK_MS = 1
export const DEFAULT_JOB_MS = 50
const CLIENTS = new Set(['browser', 'device', 'static'])

export function nodeName(node: StackNode): string {
  if (node.name) return node.name
  if (node.kind === 'users') return groupById.get(node.ref)?.name ?? 'Users'
  if (node.kind === 'net') return netById.get(node.ref)?.name ?? node.ref
  if (node.kind === 'env') return conditionById.get(node.ref)?.name ?? node.ref
  if (node.kind === 'tech') return techById.get(node.ref)?.name || node.ref
  if (node.kind === 'proxy') return proxyById.get(node.ref)?.name || node.ref
  if (node.kind === 'svc') return serviceById.get(node.ref)?.name || node.ref
  return dbById.get(node.ref)?.name.replace(/ \(.*/, '') || node.ref
}
/** For small places: "Python (FastAPI)" is FastAPI, "PostgreSQL 16" is PostgreSQL. */
export function shortName(node: StackNode): string {
  const name = nodeName(node)
  if (node.name) return node.name
  const around = node.kind === 'users' ? groupById : node.kind === 'net' ? netById : node.kind === 'env' ? conditionById : undefined
  if (around) return around.get(node.ref)?.short ?? name
  if (node.kind === 'svc') return serviceById.get(node.ref)?.short ?? name
  if (node.kind !== 'tech') return name.replace(/ v?\d[\d.]*( LTS)?$/, '')
  const inner = name.match(/^(?:Python|Java|Rust|Go|PHP|C\+\+|C#|F#|Ruby|Elixir|Erlang|Kotlin|Swift|Scala|Clojure|Dart|Zig|Haskell|Perl|Crystal|Lua|OCaml|Bun|R|Nim|V|Gleam|Groovy) \((.+)\)$/)?.[1]
  return (inner ?? name).replace(/ \(.*|( \+ | \/ ).*/, '').replace(/ \d[\d./]*$/, '')
}
export const runtimeOf = (techId: string): Runtime => RUNTIMES[FRAMEWORK_NOTES[techId]?.runtime ?? 'basic']

/** `cdn` answers what it has stored, and `api` is a service that your app calls. A load balancer at a provider is a proxy. */
export type Role = 'users' | 'net' | 'env' | 'client' | 'cdn' | 'server' | 'job' | 'proxy' | 'cache' | 'queue' | 'store' | 'api' | 'tool'
export function roleOf(node: Pick<StackNode, 'kind' | 'ref'>): Role {
  if (node.kind === 'users' || node.kind === 'net' || node.kind === 'env' || node.kind === 'proxy') return node.kind
  if (node.kind === 'svc') { const role = serviceById.get(node.ref)?.role ?? 'tool'; return role === 'gate' ? 'proxy' : role }
  if (node.kind === 'tech') {
    const runtime = FRAMEWORK_NOTES[node.ref]?.runtime
    return CLIENTS.has(runtime) ? 'client' : runtime === 'job' ? 'job' : 'server'
  }
  const category = dbById.get(node.ref)?.category
  if (!DATABASE_NOTES[node.ref]?.cap) return 'tool'
  return category === 'cache' || node.ref === 'upstash' ? 'cache' : category === 'message-broker' ? 'queue' : 'store'
}

/** What the users bring along: themselves, their connection and the app in their hands. */
const FRONT = new Set<Role>(['users', 'net', 'client'])
/** Parts that run somewhere of yours, or could. */
export const runsSomewhere = (node: Pick<StackNode, 'kind' | 'ref'>) => { const role = roleOf(node); return !FRONT.has(role) && role !== 'env' && node.kind !== 'svc' }
/** Passes requests on without doing the work itself. */
const passesOn = (role: Role) => FRONT.has(role) || role === 'proxy' || role === 'cdn'

// ---------------------------------------------------------------- where things are
export function findHost(stack: Stack, id: string | undefined): Host | undefined {
  if (!id) return undefined
  const own = stack.scenario.mine?.find(server => server.id === id)
  return own ? ownHost(own) : hostById.get(id)
}
/** Someone else runs this database: a hosted one from the catalog, or a managed host such as Amazon RDS. */
export const isManaged = (stack: Stack, node: StackNode) => node.kind === 'db' && (serviceOf(node.ref).managed || findHost(stack, node.host)?.kind === 'managed')
/** A provider runs it, but as one copy without a standby. */
export const lacksStandby = (stack: Stack, node: StackNode) => node.kind === 'db' && node.copies < 2 && !!findHost(stack, node.host)?.pair
/** The host a part runs on. A hosted database from the catalog runs at its provider; without a choice there is no host. */
export function hostOf(stack: Stack, node: StackNode): Host | undefined {
  if (node.kind === 'svc' || (node.kind === 'db' && serviceOf(node.ref).managed)) return undefined
  return findHost(stack, node.host) ?? findHost(stack, stack.scenario.host)
}
export const isServerless = (stack: Stack, node: StackNode) => (roleOf(node) === 'server' || roleOf(node) === 'job') && hostOf(stack, node)?.kind === 'serverless'
/** Close to every user at once: a network with hundreds of cities, unless you tied it to one. */
export const isNear = (stack: Stack, node: StackNode) => (node.kind === 'svc' ? serviceById.get(node.ref)?.at === 'edge' && !node.place : hostOf(stack, node)?.at === 'edge')
/** What a service should be close to: the parts that call it, or those behind a load balancer. As long as they have no city, it is the users. */
export function nearOf(stack: Stack, node: StackNode): { from: Audience; app: boolean } {
  const gate = roleOf(node) === 'proxy'
  const others = stack.edges.filter(edge => (gate ? edge.from : edge.to) === node.id).map(edge => stack.nodes.find(item => item.id === (gate ? edge.to : edge.from))!)
  const places = others.filter(runsSomewhere).flatMap(item => placeOf(stack, item) ?? [])
  if (!places.length && stack.scenario.place) places.push(stack.scenario.place)
  return places.length ? { from: places.map(place => [place, 1 / places.length]), app: true } : { from: audienceOf(stack), app: false }
}
/** The city a part runs in. Undefined when nobody chose one, or when it runs close to every user. A service without a choice is in its city closest to the app. */
export function placeOf(stack: Stack, node: StackNode): string | undefined {
  if (node.kind === 'svc') {
    const service = serviceById.get(node.ref)
    if (node.place || !service || service.at === 'edge') return node.place
    const { from } = nearOf(stack, node)
    return from.length ? closest(service, from) : undefined
  }
  if (node.kind === 'db' && serviceOf(node.ref).managed) return node.place ?? stack.scenario.place
  const host = hostOf(stack, node)
  return !host || host.at === 'edge'
    ? undefined
    : node.place ?? (stack.scenario.place && offers(host, stack.scenario.place) ? stack.scenario.place : undefined)
}
export const shareOf = (node: StackNode) => node.share ?? groupById.get(node.ref)?.share ?? 1
/** The places of all groups of users, with the share of the requests from each. Empty when none is known. */
export function audienceOf(stack: Stack): Audience {
  const groups = crowds(stack).filter(crowd => crowd.node.place)
  const total = groups.reduce((sum, crowd) => sum + crowd.load.calls, 0)
  return total ? groups.map(crowd => [crowd.node.place!, crowd.load.calls / total]) : []
}
/** The size of one server: the user's own numbers for the main host, or the host's usual size and its price there. */
export function hardwareOf(stack: Stack, host: Host, place = stack.scenario.place): Hardware {
  const mine = host.id === stack.scenario.host ? stack.scenario.hardware : undefined
  const [low, high] = priceAt(host, place)
  return host.kind === 'custom' ? host.hardware! : mine ?? host.hardware ?? { cores: host.cores, ghz: REF_GHZ, ipc: 1, smt: false, ramGb: host.ramMb / 1024, cost: Math.round((low + high) / 2) }
}
export const speedOf = ({ ghz, ipc, smt }: Hardware) => (ghz / REF_GHZ) * ipc * (smt ? SMT_GAIN : 1)
/** Speed of one core compared with the reference. */
export function coreSpeed(stack: Stack, node: StackNode): number {
  const host = hostOf(stack, node)
  return host && host.kind !== 'serverless' && host.kind !== 'managed' ? speedOf(hardwareOf(stack, host)) : 1
}
/** The number that belongs to a condition: the user's own, or the usual one. */
export const valueOf = (node: StackNode) => node.value ?? conditionById.get(node.ref)?.field?.value ?? 0
/** Hours a month that a power cut or a broken line really costs, after what a battery or a second line covers. */
export const uncovered = (node: StackNode) => valueOf(node) * (1 - (node.cover ?? 0) / 100)
export const conditionOf = (stack: Stack, ref: string) => stack.nodes.find(node => node.kind === 'env' && node.ref === ref)
export const deviceOf = (user: StackNode | undefined): DeviceId | undefined => user?.device ?? groupById.get(user?.ref ?? '')?.device

const hops = new WeakMap<Stack, Map<string, number>>()
/** Time for one call between two parts, without the work at the other end. */
export function hopMs(stack: Stack, from: StackNode, to: StackNode): number {
  let known = hops.get(stack)
  if (!known) hops.set(stack, known = new Map())
  const key = `${from.id} ${to.id}`
  let ms = known.get(key)
  if (ms === undefined) known.set(key, ms = hop(stack, from, to))
  return ms
}
function hop(stack: Stack, from: StackNode, to: StackNode): number {
  const near = DISTANCES[stack.scenario.distance ?? 'near'].ms
  const same = Math.min(near, DISTANCES.zones.ms)
  if (isNear(stack, to)) return isNear(stack, from) ? same : EDGE_MS
  // Code that runs close to the users is as far from the database as they are.
  const spots = (node: StackNode): Audience => { const place = placeOf(stack, node); return place ? [[place, 1]] : isNear(stack, node) ? audienceOf(stack) : [] }
  const [here, there] = [spots(from), spots(to)]
  const service = from.kind === 'svc' || to.kind === 'svc'
  const [a, b] = [homeOf(stack, from), homeOf(stack, to)]
  if (!here.length || !there.length) return to.kind === 'svc' && roleOf(to) === 'api' ? Math.max(near, OTHER_HOST_MS) : !service && a.id && b.id && a.id !== b.id ? Math.max(near, OTHER_HOST_MS) : near
  const way = a.id === b.id && placeOf(stack, from) === placeOf(stack, to) ? 0 : here.reduce((sum, [p, x]) => sum + there.reduce((part, [q, y]) => part + x * y * delay(p, q), 0), 0)
  // Two cities are known, so the general setting for another region no longer applies.
  return same + way + (a.by && b.by && a.by !== b.by ? OTHER_PROVIDER_MS : 0)
}
/** What a part runs on, and the company behind it. */
function homeOf(stack: Stack, node: StackNode): { id?: string; by?: string } {
  if (node.kind === 'svc') { const service = serviceById.get(node.ref); return { id: node.ref, by: service?.by ?? node.ref } }
  if (node.kind === 'db' && serviceOf(node.ref).managed) return { id: node.ref, by: node.ref }
  const host = hostOf(stack, node)
  return { id: host?.id, by: host?.by ?? host?.id }
}

// ---------------------------------------------------------------- users
export const trafficOf = (stack: Stack): Traffic => stack.scenario.traffic ?? { ...DEFAULT_TRAFFIC, by: 'rps' }
export interface Talk { api: Api; live: Live; format: Format; http: Http }
/** How a group talks to the app. What cannot go together is put right: gRPC is Protocol Buffers over HTTP/2, and a one-way link carries no requests. */
export function talkOf(node: StackNode): Talk {
  const live = LIVES[node.live ?? 'none']
  const api = node.api === 'link' && !live.both ? APIS.rest : APIS[node.api ?? 'rest']
  const grpc = api.id === 'grpc'
  return { api, live, format: FORMATS[grpc ? 'protobuf' : node.format ?? 'json'], http: HTTPS[grpc && node.http !== 'h3' ? 'h2' : node.http ?? 'h2'] }
}
export interface Habits { actions: number; requests: number; minutes: number; updates: number; every: number; kb: number }
/** What one person of a group does in a day. A machine is on all day, unless you say otherwise. */
export function habitsOf(stack: Stack, node: StackNode): Habits {
  const traffic = trafficOf(stack)
  return { actions: node.actions ?? traffic.actions, requests: node.requests ?? traffic.requests, minutes: node.minutes ?? (deviceOf(node) === 'machine' ? 1440 : DEFAULT_MINUTES), updates: node.updates ?? DEFAULT_UPDATES, every: node.every ?? DEFAULT_EVERY, kb: node.kb ?? stack.scenario.payloadKb ?? DEFAULT_KB }
}
export const DEFAULT_KB = 12
/** What one request asks of the parts, next to a plain REST request. */
export interface Call {
  /** The framework's time to take it in, for something that only passes it on and for the app itself. */
  wire: number; head: number
  /** How many REST requests' worth of your code and queries is in it. */
  jobs: number
  /** KB to write, as JSON counts them, and KB on the way back. */
  raw: number; kb: number
}
export function callOf(stack: Stack, node: StackNode, { api, format, http } = talkOf(node)): Call {
  const { requests, kb } = habitsOf(stack, node)
  const jobs = requests / (api.calls(requests) || 1)
  return { wire: api.head, head: api.head + api.part * jobs, jobs, raw: kb * jobs * api.size * format.pack, kb: kb * jobs * api.size * format.size + (api.id === 'link' ? 0 : http.headers) }
}
/** A call from one service to another. */
const plainCall = (stack: Stack): Call => { const kb = stack.scenario.payloadKb ?? DEFAULT_KB; return { wire: 1, head: 1, jobs: 1, raw: kb, kb } }
/** Everything that arrives in a second, added up. `push` counts updates sent, `sends` the work for them in plain requests, `open` the connections. */
export interface Load { calls: number; wire: number; head: number; jobs: number; raw: number; push: number; sends: number; open: number }
const NOTHING: Load = { calls: 0, wire: 0, head: 0, jobs: 0, raw: 0, push: 0, sends: 0, open: 0 }
/** `held` is the part that belongs to open connections, `times` the rest. */
const plus = (a: Load, b: Load, times: number, held = times): Load => ({ calls: a.calls + b.calls * times, wire: a.wire + b.wire * times, head: a.head + b.head * times, jobs: a.jobs + b.jobs * times, raw: a.raw + b.raw * times, push: a.push + b.push * held, sends: a.sends + b.sends * held, open: a.open + b.open * held })
export interface Crowd {
  node: StackNode; talk: Talk; call: Call
  /** People in a day, and those online at the busiest time. */
  daily: number; online: number
  /** Requests a second for what they do, without those that only ask for news. */
  asks: number
  load: Load
}
/** What one person a day adds at the busiest time. */
function unitOf(stack: Stack, node: StackNode): Omit<Crowd, 'node' | 'daily'> {
  const talk = talkOf(node)
  const { live, api } = talk
  const { actions, requests, minutes, updates, every } = habitsOf(stack, node)
  // Those who are always there cannot all come at once.
  const peak = Math.min(trafficOf(stack).peak, 1440 / minutes)
  const online = (minutes / 1440) * peak
  const call = callOf(stack, node, talk)
  const asks = ((actions * peak) / 86400) * api.calls(requests)
  const polls = live.id === 'poll' ? online / every : live.id === 'longpoll' ? online * (updates / 60 + 1 / HOLD_S) : 0
  const extra = polls + (live.open && live.id !== 'longpoll' ? online / RECONNECT_S : 0)
  const push = live.push && live.id !== 'longpoll' ? (online * updates) / 60 : 0
  // Asking for news is a small request: a look into the database when polling, none when the server knows it already.
  return { talk, call, online, asks, load: { calls: asks + extra, wire: asks * call.wire + extra, head: asks * call.head + extra, jobs: asks * call.jobs + (live.id === 'poll' ? polls : 0), raw: asks * call.raw + polls / 2, push, sends: push * live.push, open: live.open ? online : 0 } }
}
const gathered = new WeakMap<Stack, Crowd[]>()
/** Every group of users with what it brings at the planned traffic. */
export function crowds(stack: Stack): Crowd[] {
  let list = gathered.get(stack)
  if (list) return list
  const users = stack.nodes.filter(node => node.kind === 'users')
  const total = users.reduce((sum, node) => sum + shareOf(node), 0) || 1
  const { by, daily } = trafficOf(stack)
  list = users.map(node => {
    const unit = unitOf(stack, node)
    const part = shareOf(node) / total
    // Counted in requests, the number of people follows from them.
    const people = by === 'users' ? daily * part : unit.load.calls ? (stack.scenario.rps * part) / unit.load.calls : 0
    return { node, talk: unit.talk, call: unit.call, daily: people, online: people * unit.online, asks: people * unit.asks, load: plus(NOTHING, unit.load, people) }
  })
  gathered.set(stack, list)
  return list
}
/** Requests a second at the busiest time, from what each group does. */
export const busiestRps = (stack: Stack) => Math.min(MAX_RPS, Math.max(1, Math.round(crowds(stack).reduce((sum, crowd) => sum + crowd.load.calls, 0))))
/** People a day, of all groups, for whom this many requests a second are enough. */
export const peopleFor = (stack: Stack, rps: number) => { const list = crowds(stack); const calls = list.reduce((sum, crowd) => sum + crowd.load.calls, 0); return calls ? (list.reduce((sum, crowd) => sum + crowd.daily, 0) * rps) / calls : 0 }
/** The part that holds a group's open connections instead of the app: a broker or a hosted service on the canvas. */
export const holderOf = (stack: Stack, live: Live) => (live.open ? stack.nodes.find(node => (node.kind === 'svc' ? serviceById.get(node.ref)?.holds : node.kind === 'db' ? HOLDERS[node.ref] : undefined)?.includes(live.id)) : undefined)

/** A network's average delay and how much it varies, over all parts of a mix. `kb` adds the download of an answer. */
export function netTime(node: Pick<StackNode, 'ref' | 'mix'>, kb = 0): { mean: number; variance: number } { const [mean, variance] = whole(netWays(node, kb)); return { mean, variance } }
const netWays = (node: Pick<StackNode, 'ref' | 'mix'>, kb: number): Part[] => netParts(node.ref, node.mix).map(([net, w]) => ({ w, m: net.rtt + (kb * 8) / net.mbps, v: (net.rtt * net.jitter) ** 2 }))
/** Round trip from a city to a part. Nothing when one of the two is not known. */
export function wayTo(stack: Stack, from: string | undefined, to: StackNode): number {
  if (!from) return 0
  const place = placeOf(stack, to)
  return place ? delay(from, place) : isNear(stack, to) ? EDGE_MS : 0
}

/** From a part close to every user, the rest of the way is that of the user who asks. */
export const isWay = (stack: Stack, from: string | undefined, node: StackNode, to: StackNode) => !!from && isNear(stack, node) && !isNear(stack, to)

const ownPerCore = (row: BenchRow) => row.json / (row.oneProcess ? 1 : BENCH_CORES)
const median = (values: number[]) => { const sorted = [...values].sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)] }
const family = (language: string) => (/^(js \/ ts|typescript|javascript|node\.js|bun|deno)/i.test(language) ? 'JavaScript' : language)

/** Requests per second one core gives with an empty handler, and how well we know it. */
export function techSpeed(techId: string): Speed {
  const row = BENCH[techId]
  if (row) return { perCore: ownPerCore(row), basis: 'measured', why: row.oneProcess ? `${row.json.toLocaleString('en')} JSON responses per second from one process (TechEmpower).` : `${row.json.toLocaleString('en')} JSON responses per second on ${BENCH_CORES} cores (TechEmpower), divided by the cores.` }
  const base = FRAMEWORK_NOTES[techId]?.base
  if (base) { const parent = techSpeed(base); return { ...parent, basis: 'borrowed', why: `Not measured itself. It is built on ${techById.get(base)?.name}, so this is its upper limit. ${parent.why}` } }
  const language = family(techById.get(techId)?.language || '')
  const same = Object.keys(BENCH).filter(id => family(techById.get(id)?.language || '') === language && !BENCH[id].oneProcess)
  if (same.length >= 3) return { perCore: median(same.map(id => ownPerCore(BENCH[id]))), basis: 'borrowed', why: `Not measured itself. This is the middle value of the ${same.length} measured ${language} frameworks.` }
  return { perCore: 5000, basis: 'assumed', why: 'No public result was found. 5,000 per second and core is a guess; set your own number after a test.' }
}

/** What is inside the time of a part, for those who want to take it apart. All in ms. */
export interface Inside {
  /** The framework for a plain request, your code for one job, and writing 1 KB of the answer. */
  frame: number; work: number; pack: number
  /** Waiting in line, and how much that varies. */
  line: [number, number]
  /** Chance of a cold start, and how long it takes. */
  cold: [number, number]
  /** Calls to other parts, for one job or for one request that is passed on, and the way there. */
  down: Array<{ edge: string; to: string; per: number; hop: number }>
}
export interface NodeResult extends Percentiles {
  id: string
  role: Role
  /** Requests, queries, messages or jobs per second that arrive. */
  arriving: number
  /** What it can take per second with the current mix. Infinity when it is not a limit. */
  capacity: number
  load: number
  /** What sets the capacity. */
  limit: 'cpu' | 'slots' | 'writes' | 'none'
  inFlight: number
  /** The same for work done after the answer (queues and workers). */
  background: boolean
  speed?: Speed
  /** Connections it holds open, and updates it sends each second. */
  open: number
  push: number
  /** Processor time of one request, of the mix that arrives. */
  cpu: number
  inside: Inside
}
export interface Result extends Percentiles {
  nodes: Record<string, NodeResult>
  /** Work per second on each link. */
  flow: Record<string, number>
  /** One request of each group of users, and every way it can go. */
  people: Record<string, Percentiles & { ways: Part[] }>
  inFlight: number
  /** Highest traffic at which no part is over its limit. */
  capacity: number
  bottleneck?: string
  overloaded: boolean
  connected: boolean
}

/** Erlang C: the chance that a request has to wait, with `servers` servers at `load` (0 to 1). */
export function waitChance(servers: number, load: number): number {
  if (load <= 0) return 0
  if (load >= 1) return 1
  const offered = servers * load
  let blocked = 1 // Erlang B by recursion; stable for many servers
  for (let k = 1; k <= servers; k++) blocked = (offered * blocked) / (k + offered * blocked)
  return blocked / (1 - load * (1 - blocked))
}
/** Mean and variance of the wait before service, in ms. */
function wait(servers: number, load: number, serviceMs: number): [number, number] {
  if (load >= 1) return [Infinity, Infinity]
  const chance = waitChance(servers, load)
  const drain = (servers * (1 - load)) / serviceMs
  return [chance / drain, (chance * (2 - chance)) / (drain * drain)]
}

/** Parents first. A link that would close a loop is never stored (see canLink). */
export function order(stack: Stack): StackNode[] {
  const incoming = new Map(stack.nodes.map(node => [node.id, 0]))
  for (const edge of stack.edges) incoming.set(edge.to, (incoming.get(edge.to) ?? 0) + 1)
  const ready = stack.nodes.filter(node => !incoming.get(node.id))
  const out: StackNode[] = []
  while (ready.length) {
    const node = ready.shift()!
    out.push(node)
    for (const edge of stack.edges) if (edge.from === node.id) {
      const left = incoming.get(edge.to)! - 1
      incoming.set(edge.to, left)
      if (!left) ready.push(stack.nodes.find(item => item.id === edge.to)!)
    }
  }
  return out
}

/** Why two parts cannot be linked in this direction, or null when they can. */
export function linkProblem(stack: Stack, from: string, to: string): string | null {
  const a = stack.nodes.find(node => node.id === from)
  const b = stack.nodes.find(node => node.id === to)
  if (!a || !b || a === b) return 'Choose another part.'
  if (stack.edges.some(edge => edge.from === from && edge.to === to)) return 'These two are linked already.'
  const [ra, rb] = [roleOf(a), roleOf(b)]
  if (ra === 'env' || rb === 'env') return `${nodeName(ra === 'env' ? a : b)} is a condition for the whole stack, so it needs no links.`
  if (rb === 'users') return 'Traffic starts at the users, so nothing can lead to them.'
  if (rb === 'net') return ra === 'users' ? null : 'Only users come in over a network. Link the users to it.'
  if (ra === 'store' || ra === 'cache' || ra === 'tool' || ra === 'api') return `${nodeName(a)} only answers; it does not call other parts.`
  if (ra === 'queue' && rb !== 'server' && rb !== 'job') return 'A queue leads to a worker or a service.'
  if (rb === 'cdn' && !FRONT.has(ra)) return `${nodeName(b)} stands in front of your servers. Link the users or an app to it.`
  // Devices can publish straight to a broker that speaks their language.
  if (passesOn(ra) && (rb === 'store' || rb === 'cache' || rb === 'job' || (rb === 'queue' && !HOLDERS[b.ref]))) return `Put a service between ${nodeName(a)} and ${nodeName(b)}.`
  if (!passesOn(ra) && rb === 'client') return 'Clients call services, not the other way round.'
  const reaches = (id: string): boolean => id === from || stack.edges.some(edge => edge.from === id && reaches(edge.to))
  return reaches(to) ? 'That would make a loop.' : null
}

/** The user's number for a part, or the one from the data files. */
function speedFor(node: StackNode, role: Role): Speed {
  if (node.perCore) return { perCore: node.perCore, basis: 'yours', why: 'The number you set.' }
  if (role !== 'proxy') return techSpeed(node.ref)
  const cap = proxyById.get(node.ref)!.cap!
  return { perCore: cap.r, basis: cap.basis, why: cap.why }
}
/** Requests in progress the part allows at once, or Infinity. */
export function slotLimit(node: StackNode): number {
  if (roleOf(node) !== 'server') return Infinity
  if (node.slots) return node.slots * node.copies
  const { slots } = runtimeOf(node.ref)
  if (slots === null) return Infinity
  // The JVM's pool belongs to one instance; worker processes grow with the cores.
  return slots >= 100 ? slots * node.copies : slots * node.cores * node.copies
}
/** How much a CDN answers from its own store. */
export const storedOf = (node: StackNode) => node.hit ?? DEFAULT_STORED
/** Someone else runs it, and it grows by itself. */
const grows = (stack: Stack, node: StackNode) => node.kind === 'svc' || isServerless(stack, node)
const SLEEPING_DBS = new Set(['neon'])
/** A platform that stops idle copies starts one again now and then: often when hardly anybody comes, and rarely otherwise. */
function coldStart(stack: Stack, node: StackNode, arriving: number): [number, number] {
  if (!arriving) return [0, 0]
  if (roleOf(node) === 'store' && SLEEPING_DBS.has(node.ref)) {
    return [Math.min(0.25, 0.005 + Math.exp((-arriving / trafficOf(stack).peak) * 20)), 500]
  }
  if (!isServerless(stack, node)) return [0, 0]
  return [Math.min(0.9, 0.002 + Math.exp((-arriving / trafficOf(stack).peak) * 600)), hostOf(stack, node)?.at === 'edge' ? 5 : effortOf(node.ref).coldMs]
}

/** `nets` off leaves out the users' own connection, which no change to the stack makes faster. `quick` only finds out how full the parts are. */
export function evaluate(stack: Stack, rps = stack.scenario.rps, { nets = true, quick = false }: { nets?: boolean; quick?: boolean } = {}): Omit<Result, 'capacity' | 'bottleneck'> {
  const { reads, weight } = stack.scenario
  const live = new Map<string, Load>() // requests someone waits for
  const later = new Map<string, number>() // work behind a queue
  const asked = new Map<string, { r: number; w: number }>() // queries, and calls to services
  const held = new Map<string, Load>() // connections that a broker or a service holds for the app
  const flow: Record<string, number> = {}
  const add = (map: Map<string, number>, id: string, value: number) => map.set(id, (map.get(id) ?? 0) + value)
  const give = (id: string, load: Load, times: number, open = times) => live.set(id, plus(live.get(id) ?? NOTHING, load, times, open))
  const ask = (id: string, r: number, w = 0) => { const before = asked.get(id) ?? { r: 0, w: 0 }; asked.set(id, { r: before.r + r, w: before.w + w }) }
  const byId = new Map(stack.nodes.map(node => [node.id, node]))
  const sorted = order(stack)
  const out = (id: string) => stack.edges.filter(edge => edge.from === id)
  const inner = plainCall(stack)
  const one: Load = { ...NOTHING, calls: 1, wire: 1, head: 1, jobs: 1, raw: inner.raw }
  const everyone = crowds(stack)
  const planned = everyone.reduce((sum, crowd) => sum + crowd.load.calls, 0)
  const times = planned ? rps / planned : 0
  for (const { node, talk, load } of everyone) {
    const holder = holderOf(stack, talk.live)
    give(node.id, load, times, holder ? 0 : times)
    if (holder) held.set(holder.id, plus(held.get(holder.id) ?? NOTHING, load, 0, times))
  }

  // 1. Where the work goes. `per` keeps the calls for one job, or for one request that is passed on.
  const per: Record<string, number> = {}
  for (const node of sorted) {
    const role = roleOf(node)
    const edges = out(node.id)
    const mine = live.get(node.id) ?? NOTHING
    if (passesOn(role)) {
      // An admin tool beside the services gets no user traffic.
      const targets = edges.filter(edge => roleOf(byId.get(edge.to)!) !== 'tool')
      const total = targets.reduce((sum, edge) => sum + edge.calls, 0) || 1
      const rest = role === 'cdn' ? 1 - storedOf(node) : 1
      for (const edge of targets) { const part = edge.calls / total; per[edge.id] = part * rest; flow[edge.id] = mine.calls * part * rest; give(edge.to, mine, part * rest, part) }
    } else if (role === 'server' || role === 'job') {
      const own = mine.jobs + (later.get(node.id) ?? 0)
      const cache = edges.find(edge => roleOf(byId.get(edge.to)!) === 'cache')
      const hit = cache ? byId.get(cache.to)!.hit ?? 0.8 : 0
      const queue = edges.find(edge => roleOf(byId.get(edge.to)!) === 'queue')
      /** Stores that a worker behind the queue writes to: this service leaves those writes to it. */
      const handedOver = new Set(queue ? out(queue.to).flatMap(edge => out(edge.to)).map(edge => edge.to) : [])
      let lookups = 0
      for (const edge of edges) {
        const target = roleOf(byId.get(edge.to)!)
        if (target === 'store') {
          // A job writes what it was given; a service has the mix of the scenario.
          const share = role === 'job' ? 0 : reads
          const r = own * edge.calls * share
          const w = handedOver.has(edge.to) ? 0 : own * edge.calls * (1 - share)
          lookups += r
          ask(edge.to, r * (1 - hit), w)
          flow[edge.id] = r * (1 - hit) + w
        } else if (target === 'queue') { flow[edge.id] = own * edge.calls * (1 - reads); add(later, edge.to, flow[edge.id]) }
        else if (target === 'server' || target === 'proxy') { flow[edge.id] = own * edge.calls; if (mine.calls) give(edge.to, one, flow[edge.id], 0); else add(later, edge.to, flow[edge.id]) }
        else if (target === 'job') { flow[edge.id] = own * edge.calls; add(later, edge.to, flow[edge.id]) }
        else if (target === 'api') { flow[edge.id] = own * edge.calls; ask(edge.to, flow[edge.id]) }
        else if (target === 'tool') flow[edge.id] = 0
      }
      if (cache) { flow[cache.id] = (lookups || own * reads) * cache.calls; ask(cache.to, flow[cache.id]) }
      for (const edge of edges) per[edge.id] = own ? (flow[edge.id] ?? 0) / own : 0
    } else if (role === 'queue') { const waiting = (later.get(node.id) ?? 0) + mine.calls; for (const edge of edges) { flow[edge.id] = waiting; add(later, edge.to, waiting) } }
  }

  // 2. How long each part takes, from the back to the front.
  const nodes: Record<string, NodeResult> = {}
  const spread = new Map<string, [number, number]>()
  for (const node of [...sorted].reverse()) {
    const role = roleOf(node)
    const mine = live.get(node.id) ?? NOTHING
    const queries = asked.get(node.id) ?? { r: 0, w: 0 }
    const behind = later.get(node.id) ?? 0
    const holds = held.get(node.id) ?? NOTHING
    const arriving = mine.calls + behind + queries.r + queries.w
    const inside: Inside = { frame: 0, work: 0, pack: 0, line: [0, 0], cold: [0, 0], down: [] }
    const result: NodeResult = { id: node.id, role, arriving, capacity: Infinity, load: 0, limit: 'none', ms: 0, p50: 0, p95: 0, p99: 0, inFlight: 0, background: !mine.calls && !asked.has(node.id) && arriving > 0, open: FRONT.has(role) ? 0 : mine.open + holds.open, push: mine.push + holds.push, cpu: 0, inside }
    nodes[node.id] = result
    if (FRONT.has(role)) inside.down = out(node.id).filter(edge => per[edge.id]).map(edge => ({ edge: edge.id, to: edge.to, per: per[edge.id], hop: 0 }))
    if (FRONT.has(role) || role === 'env') continue
    let m = 0
    let v = 0
    if (role === 'store' || role === 'cache' || role === 'queue') {
      const cap = DATABASE_NOTES[node.ref].cap!
      const units = cap.per === 'core' ? node.cores : 1
      const cost = role === 'store' ? weight : 1
      const core = coreSpeed(stack, node)
      const each = { r: ((node.perCore ?? cap.r) * core) / cost, w: ((node.perCore ? (node.perCore * cap.w) / cap.r : cap.w) * core) / cost }
      // Every update that a broker sends out is one more message.
      const r = queries.r + (role === 'queue' ? holds.push : 0)
      const w = queries.w + (role === 'queue' ? behind + mine.calls : 0)
      // With one primary, copies share the reads and each repeats every write.
      const load = cap.primary ? r / (each.r * units * node.copies) + w / (each.w * units) : (r / each.r + w / each.w) / (units * node.copies)
      result.load = load
      result.capacity = load > 0 && arriving ? arriving / load : each.r * units * node.copies
      result.limit = load > 0 && cap.primary && w / each.w / units > r / (each.r * units * node.copies) ? 'writes' : 'cpu'
      const service = Math.max(((cap.ms ?? 0.3) * (role === 'store' ? 1 + (weight - 1) / 10 : 1)), 1000 / each.r)
      const servers = Math.max(1, Math.round(units * node.copies))
      inside.line = arriving ? wait(servers, load, 1000 / each.r) : [0, 0]
      inside.work = service
      inside.cold = coldStart(stack, node, arriving)
      const [coldChance, coldMs] = inside.cold
      m = service + inside.line[0] + coldChance * coldMs
      v = service * service * 0.25 + inside.line[1] + coldChance * (1 - coldChance) * coldMs * coldMs
      result.speed = { perCore: node.perCore ?? cap.r, basis: node.perCore ? 'yours' : cap.basis, why: node.perCore ? 'The number you set.' : cap.why }
    } else if (role === 'api') {
      inside.work = m = node.work ?? serviceById.get(node.ref)!.ms
      v = (m * 0.5) ** 2
    } else if (role !== 'tool') {
      const forward = role === 'proxy' || role === 'cdn'
      const core = coreSpeed(stack, node)
      if (node.kind === 'svc') inside.work = node.work ?? serviceById.get(node.ref)!.ms
      else if (role === 'job') inside.work = (node.work ?? DEFAULT_JOB_MS) / core
      else { result.speed = speedFor(node, role); inside.frame = 1000 / result.speed.perCore / core; if (!forward) { inside.work = (node.work ?? DEFAULT_WORK_MS) / core; inside.pack = PACK_MS / core } }
      // A request of the mix that arrives. What comes from behind a queue or from another service is plain.
      const mix = arriving ? { head: ((forward ? mine.wire : mine.head) + behind) / arriving, jobs: (forward ? mine.calls + behind : mine.jobs + behind) / arriving, raw: (mine.raw + behind * inner.raw) / arriving, sends: mine.sends / arriving } : { head: 1, jobs: 1, raw: inner.raw, sends: 0 }
      const cpu = inside.frame * mix.head + inside.work * mix.jobs + inside.pack * mix.raw
      // Sending updates takes processor time too, but nobody's request waits for exactly that.
      const busy = cpu + inside.frame * mix.sends
      result.cpu = busy
      let [down, downV] = [0, 0]
      for (const edge of out(node.id)) {
        const target = byId.get(edge.to)!
        const kind = roleOf(target)
        if (kind === 'tool' || kind === 'job' || !per[edge.id]) continue
        const hop = kind === 'client' ? 0 : hopMs(stack, node, target)
        inside.down.push({ edge: edge.id, to: edge.to, per: per[edge.id], hop })
        const calls = per[edge.id] * mix.jobs
        const [tm, tv] = spread.get(edge.to) ?? [0, 0]
        // A call that only some requests make spreads the times: they take it whole or not at all.
        const rest = calls - Math.floor(calls)
        down += calls * (tm + hop)
        downV += calls * tv + rest * (1 - rest) * (tm + hop) ** 2
      }
      const free = grows(stack, node)
      const servers = Math.max(1, node.copies * node.cores)
      const load = free ? 0 : (arriving * busy) / 1000 / servers
      const slots = slotLimit(node)
      const [wm, wv] = arriving && !free ? wait(servers, load, busy) : [0, 0]
      // With a fixed number of workers, waiting for others uses them up too.
      const slotLoad = Number.isFinite(slots) && role === 'server' && !free ? (arriving * (busy + down)) / 1000 / slots : 0
      result.load = Math.max(load, slotLoad)
      result.limit = slotLoad > load ? 'slots' : 'cpu'
      result.capacity = free ? Infinity : result.load > 0 ? arriving / result.load : (servers * 1000) / busy
      const [sm, sv] = slotLoad > load ? wait(slots, slotLoad, busy + down) : [0, 0]
      inside.line = [wm + sm, wv + sv]
      inside.cold = coldStart(stack, node, arriving)
      const [chance, start] = inside.cold
      m = cpu + wm + sm + down + chance * start
      v = cpu * cpu * 0.25 + wv + sv + downV + chance * (1 - chance) * start * start
    }
    if (result.load >= 1) { m = Infinity; v = Infinity; inside.line = [Infinity, Infinity] }
    spread.set(node.id, [m, v])
    result.ms = m
    result.inFlight = (arriving * m) / 1000
    if (!quick && m) Object.assign(result, measure(sure(m, v)))
  }
  const overloaded = Object.values(nodes).some(node => node.load >= 1)
  const connected = Object.values(nodes).some(node => node.role === 'server' && node.arriving > 0)
  if (quick) return { nodes, flow, people: {}, ms: 0, p50: 0, p95: 0, p99: 0, inFlight: 0, overloaded, connected }

  // 3. What each group of users feels: every way its requests can go, with the chance of each.
  const worked = new Map<string, Part[]>()
  const answer = (id: string, call: Call, crowd?: Crowd): Part[] => {
    const node = byId.get(id)!
    const role = roleOf(node)
    if (FRONT.has(role)) return crowd ? way(node, crowd) : sure(0)
    if (!passesOn(role) && role !== 'server') {
      const [m, v] = spread.get(id) ?? [0, 0]
      const [coldChance, coldMs] = nodes[id].inside.cold
      if (coldChance && Number.isFinite(m)) {
        const warmM = m - coldChance * coldMs
        const warmV = Math.max(0, v - coldChance * (1 - coldChance) * coldMs * coldMs)
        const warm = sure(warmM, warmV)
        return either([[1 - coldChance, warm], [coldChance, shift(warm, coldMs, (coldMs * 0.3) ** 2)]])
      }
      return sure(m, v)
    }
    const key = `${id} ${call === inner ? '' : crowd!.node.id}`
    const before = worked.get(key)
    if (before) return before
    const { inside, load } = nodes[id]
    let parts: Part[]
    if (load >= 1) parts = sure(Infinity, Infinity)
    else if (role === 'server') {
      const cpu = inside.frame * call.head + inside.work * call.jobs + inside.pack * call.raw
      parts = sure(cpu + inside.line[0], cpu * cpu * 0.25 + inside.line[1])
      const [chance, start] = inside.cold
      if (chance) parts = either([[1 - chance, parts], [chance, shift(parts, start, (start * 0.3) ** 2)]])
      for (const { to, per, hop } of inside.down) {
        const calls = per * call.jobs
        const every = Math.floor(calls + 1e-9)
        const some = calls - every
        const single = shift(answer(to, inner), hop)
        if (every) { const [m, v] = whole(single); parts = shift(parts, every * m, every * v) }
        if (some > 1e-6) parts = either([[1 - some, parts], [some, then(parts, single)]])
      }
    } else {
      const cpu = inside.frame * call.wire + inside.work
      const base: [number, number] = [cpu + inside.line[0], cpu * cpu * 0.25 + inside.line[1]]
      const targets = out(id).filter(edge => per[edge.id])
      const total = targets.reduce((sum, edge) => sum + per[edge.id], 0)
      const far = (edge: StackEdge) => { const target = byId.get(edge.to)!; return roleOf(target) === 'client' ? 0 : isWay(stack, crowd?.node.place, node, target) ? wayTo(stack, crowd!.node.place, target) : hopMs(stack, node, target) }
      parts = shift(either([...targets.map((edge): [number, Part[]] => [per[edge.id], shift(answer(edge.to, call, crowd), far(edge))]), [1 - total, sure(0)]]), base[0], base[1])
    }
    worked.set(key, parts)
    return parts
  }
  const way = (node: StackNode, crowd: Crowd): Part[] => {
    const targets = out(node.id).filter(edge => per[edge.id])
    const rest = targets.length ? either(targets.map(edge => { const target = byId.get(edge.to)!; return [per[edge.id], FRONT.has(roleOf(target)) ? way(target, crowd) : shift(answer(edge.to, crowd.call, crowd), wayTo(stack, crowd.node.place, target))] })) : sure(0)
    return node.kind === 'net' && nets ? then(netWays(node, crowd.call.kb), rest) : rest
  }
  const people: Result['people'] = {}
  const all: Array<[number, Part[]]> = []
  let inFlight = 0
  for (const crowd of everyone) {
    if (!crowd.load.calls || !out(crowd.node.id).some(edge => flow[edge.id] > 0)) continue
    const ways = way(crowd.node, crowd)
    const calls = (crowd.asks || crowd.load.calls) * times
    people[crowd.node.id] = { ...measure(ways), ways }
    all.push([calls, ways])
    inFlight += (calls * people[crowd.node.id].ms) / 1000
  }
  const calls = all.reduce((sum, [count]) => sum + count, 0)
  return { nodes, flow, people, ...measure(calls ? either(all.map(([count, ways]) => [count / calls, ways])) : sure(0)), inFlight, overloaded, connected }
}

export function solve(stack: Stack): Result {
  const now = evaluate(stack)
  if (!now.connected) return { ...now, capacity: 0 }
  // Load rises with traffic, so halving the interval finds the point where the first part is full.
  const full = (rps: number) => evaluate(stack, rps, { quick: true }).overloaded
  let low = 0
  let high = 1
  while (!full(high) && high < 1e9) { low = high; high *= 4 }
  for (let i = 0; i < 40 && high - low > high * 1e-6; i++) { const mid = (low + high) / 2; if (full(mid)) high = mid; else low = mid }
  const edge = evaluate(stack, low * 0.999, { quick: true })
  const bottleneck = high >= 1e9 ? undefined : Object.values(edge.nodes).sort((a, b) => b.load - a.load)[0]?.id
  return { ...now, capacity: high >= 1e9 ? Infinity : low, bottleneck }
}

export type { Percentiles }
export interface Idea { id: string; title: string; why: string; capacity: number; ms: number; stack: Stack }
/** Tries real changes on the slowest part and keeps those that help, best first. */
export function ideas(stack: Stack, result: Result): Idea[] {
  const slow = stack.nodes.find(node => node.id === result.bottleneck)
  if (!slow) return []
  const change = (patch: Partial<StackNode>, id = slow.id): Stack => ({ ...stack, nodes: stack.nodes.map(node => (node.id === id ? { ...node, ...patch } : node)) })
  const tries: Array<Omit<Idea, 'capacity' | 'ms'>> = []
  const name = nodeName(slow)
  const { role, limit } = { role: roleOf(slow), limit: evaluate(stack, result.capacity * 0.999, { quick: true }).nodes[slow.id].limit }
  const cap = DATABASE_NOTES[slow.ref]?.cap
  if (slow.ref !== 'sqlite' && slow.ref !== 'pocketbase' && !(cap?.primary && limit === 'writes')) tries.push({ id: 'copies', title: `Run ${slow.copies * 2} copies of ${name}`, why: role === 'store' && cap?.primary ? 'Read replicas share the reads. Every write still goes to one primary.' : 'Twice the copies share the work.', stack: change({ copies: slow.copies * 2 }) })
  if (role !== 'store' && role !== 'cache' && role !== 'queue' ? true : cap?.per === 'core') tries.push({ id: 'cores', title: `Give ${name} ${slow.cores * 2} cores`, why: 'A larger machine; nothing in your code changes.', stack: change({ cores: slow.cores * 2 }) })
  if (role === 'server' && (slow.work ?? DEFAULT_WORK_MS) >= 0.5) tries.push({ id: 'work', title: `Halve your own code's time in ${name}`, why: `Your code uses ${slow.work ?? DEFAULT_WORK_MS} ms per request here. Profile it before you buy servers.`, stack: change({ work: (slow.work ?? DEFAULT_WORK_MS) / 2 }) })
  if (role === 'job') tries.push({ id: 'work', title: `Halve the time per job in ${name}`, why: 'Work in batches, or skip what has not changed.', stack: change({ work: (slow.work ?? DEFAULT_JOB_MS) / 2 }) })
  if (role === 'server' && limit === 'slots') tries.push({ id: 'slots', title: `Allow twice the requests at once in ${name}`, why: 'Its workers mostly wait. More workers or threads cost memory, not CPU.', stack: change({ slots: Math.ceil((slotLimit(slow) / slow.copies) * 2) }) })
  if (role === 'store') {
    const callers = stack.edges.filter(edge => edge.to === slow.id).map(edge => edge.from)
    const caches = stack.edges.filter(edge => callers.includes(edge.from)).map(edge => stack.nodes.find(node => node.id === edge.to)!).filter(node => roleOf(node) === 'cache')
    if (!caches.length && stack.scenario.reads > 0) {
      const caller = callers.find(id => roleOf(stack.nodes.find(node => node.id === id)!) === 'server')
      if (caller) { const at = stack.nodes.find(node => node.id === caller)!; tries.push({ id: 'cache', title: 'Add a Redis cache', why: `If it answers 80% of the reads, ${name} gets only the rest.`, stack: { ...stack, nodes: [...stack.nodes, { id: `cache-${stack.nodes.length}-${slow.id}`, kind: 'db', ref: 'redis', x: at.x + 170, y: at.y + 20, copies: 1, cores: 1, hit: 0.8 }], edges: [...stack.edges, { id: `e-cache-${stack.edges.length}-${slow.id}`, from: caller, to: `cache-${stack.nodes.length}-${slow.id}`, calls: 1 }] } }) }
    } else if (caches[0] && (caches[0].hit ?? 0.8) < 0.95) tries.push({ id: 'hit', title: `Raise the ${nodeName(caches[0])} hit rate to 95%`, why: 'Keep entries longer, and refresh them when the data changes.', stack: change({ hit: 0.95 }, caches[0].id) })
    if (stack.scenario.weight > 1) tries.push({ id: 'weight', title: 'Make the queries lighter', why: 'Add the missing index, fetch fewer columns and page the lists.', stack: { ...stack, scenario: { ...stack.scenario, weight: stack.scenario.weight > 10 ? 5 : 1 } } })
  }
  return tries.map(item => { const after = solve(item.stack); return { ...item, capacity: after.capacity, ms: after.ms } }).filter(item => item.capacity > result.capacity * 1.03).sort((a, b) => b.capacity - a.capacity).slice(0, 4)
}

/** Things that go wrong in ways a speed number does not show. */
export function warnings(stack: Stack, result: Result): string[] {
  const list: string[] = []
  for (const node of stack.nodes) {
    const role = roleOf(node)
    const name = nodeName(node)
    const callers = stack.edges.filter(edge => edge.to === node.id).map(edge => stack.nodes.find(item => item.id === edge.from)!)
    if ((node.ref === 'sqlite' || node.ref === 'pocketbase') && (callers.length > 1 || callers.some(caller => caller.copies > 1) || node.copies > 1)) list.push(`${name} keeps its data in a file on one machine. Use Postgres when several copies need it.`)
    if (['postgres', 'pgvector', 'timescaledb'].includes(node.ref)) {
      const pools = callers.reduce((sum, caller) => sum + caller.copies * caller.cores * 10, 0)
      if (pools > 100) list.push(`Pools of 10 per process could open ${pools} connections to ${name}, which allows 100 by default. Add PgBouncer or use smaller pools.`)
    }
    if (role === 'server' && result.nodes[node.id]?.arriving && node.copies === 1 && !isServerless(stack, node)) list.push(`${name} runs as one copy, so a crash or deploy stops it. Two copies fix that.`)
    if (role === 'job' && result.nodes[node.id]?.load >= 1) list.push(`${name} gets more jobs than it finishes, so its queue keeps growing.`)
    if (role === 'queue' && !stack.edges.some(edge => edge.from === node.id)) list.push(`Nothing reads from ${name} yet. Link it to a worker.`)
  }
  const chain = (id: string, depth: number): number => Math.max(depth, ...stack.edges.filter(edge => edge.from === id && roleOf(stack.nodes.find(node => node.id === edge.to)!) === 'server').map(edge => chain(edge.to, depth + 1)))
  const deepest = Math.max(0, ...stack.nodes.filter(node => roleOf(node) === 'server').map(node => chain(node.id, 1)))
  if (deepest > 2) list.push(`One request passes through ${deepest} services in a row. If each is up 99.9% of the time, the chain is up ${(0.999 ** deepest * 100).toFixed(1)}%.`)
  return [...new Set(list)]
}
