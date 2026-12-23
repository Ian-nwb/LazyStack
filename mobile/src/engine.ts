/**
 * Estimates what a stack can carry. Pure functions, no UI.
 *
 * Every part is a queue with some servers: load = arriving work ÷ capacity. Waiting time follows the M/M/c queue
 * (Erlang C), and requests in progress follow Little's law. Speeds come from the data files, which say whether a
 * number was measured, published or assumed. When it is known where the users and the servers are, the way between
 * them counts too, and so does the network the users are on.
 */
import { TECH_CATALOG } from '../../src/data/frameworks'
import { DATABASE_CATALOG } from '../../src/data/databases'
import bench from './data/bench.json'
import { DATABASE_NOTES, PROXIES } from './data/databases'
import { FRAMEWORK_NOTES } from './data/frameworks'
import { conditionById, groupById, netById, netParts, type DeviceId } from './data/environment'
import { EDGE_MS, REF_GHZ, SMT_GAIN, hostById, ownHost, priceAt, type Audience, type Hardware, type Host, type OwnServer } from './data/hosts'
import { delay } from './data/places'
import { DISTANCES, OTHER_HOST_MS, OTHER_PROVIDER_MS, serviceOf, type Distance, type Team } from './data/planning'
import { RUNTIMES, type Runtime } from './data/runtimes'

/** `net` is a connection such as 4G, and `env` a condition such as power cuts. */
export type NodeKind = 'users' | 'net' | 'env' | 'tech' | 'db' | 'proxy'
export interface StackNode {
  id: string
  kind: NodeKind
  /** Catalog id; empty for plain users. */
  ref: string
  x: number
  y: number
  copies: number
  cores: number
  /** CPU time of your own code per request (servers) or per job (workers), in ms. */
  work?: number
  /** Cache only: how many reads it answers, 0 to 1. */
  hit?: number
  /** Your own measured requests per second and core; replaces the built-in number. */
  perCore?: number
  /** Your own limit of requests in progress per copy. */
  slots?: number
  /** Your own name for it, such as "orders". */
  name?: string
  /** Where it runs, when that is not the stack's own host. */
  host?: string
  /** The city: where a group of users is, or where a part with its own host runs. */
  place?: string
  /** Users only: their part of the traffic next to the other groups, and what they hold in their hands. */
  share?: number
  device?: DeviceId
  /** Mixed networks only: percent on each. */
  mix?: Record<string, number>
  /** Conditions only: the number that belongs to it, and the percent something else takes over. */
  value?: number
  cover?: number
}
/** `calls`: queries or calls per request. From users, clients and proxies it is the share of the traffic instead. */
export interface StackEdge { id: string; from: string; to: string; calls: number }
/** The sum behind `rps` when it starts from people. */
export interface Traffic { by: 'users' | 'rps'; daily: number; actions: number; requests: number; peak: number }
export interface Goals { cost?: number; p95?: number; weeks?: number }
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
  return dbById.get(node.ref)?.name.replace(/ \(.*/, '') || node.ref
}
/** For small places: "Python (FastAPI)" is FastAPI, "PostgreSQL 16" is PostgreSQL. */
export function shortName(node: StackNode): string {
  const name = nodeName(node)
  if (node.name) return node.name
  const around = node.kind === 'users' ? groupById : node.kind === 'net' ? netById : node.kind === 'env' ? conditionById : undefined
  if (around) return around.get(node.ref)?.short ?? name
  if (node.kind !== 'tech') return name.replace(/ v?\d[\d.]*( LTS)?$/, '')
  const inner = name.match(/^(?:Python|Java|Rust|Go|PHP|C\+\+|C#|F#|Ruby|Elixir|Erlang|Kotlin|Swift|Scala|Clojure|Dart|Zig|Haskell|Perl|Crystal|Lua|OCaml|Bun|R|Nim|V|Gleam|Groovy) \((.+)\)$/)?.[1]
  return (inner ?? name).replace(/ \(.*|( \+ | \/ ).*/, '').replace(/ \d[\d./]*$/, '')
}
export const runtimeOf = (techId: string): Runtime => RUNTIMES[FRAMEWORK_NOTES[techId]?.runtime ?? 'basic']

export type Role = 'users' | 'net' | 'env' | 'client' | 'server' | 'job' | 'proxy' | 'cache' | 'queue' | 'store' | 'tool'
export function roleOf(node: Pick<StackNode, 'kind' | 'ref'>): Role {
  if (node.kind === 'users' || node.kind === 'net' || node.kind === 'env' || node.kind === 'proxy') return node.kind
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
export const runsSomewhere = (node: Pick<StackNode, 'kind' | 'ref'>) => { const role = roleOf(node); return !FRONT.has(role) && role !== 'env' }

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
  if (node.kind === 'db' && serviceOf(node.ref).managed) return undefined
  return findHost(stack, node.host) ?? findHost(stack, stack.scenario.host)
}
export const isServerless = (stack: Stack, node: StackNode) => (roleOf(node) === 'server' || roleOf(node) === 'job') && hostOf(stack, node)?.kind === 'serverless'
/** The city a part runs in. Undefined when nobody chose one, or when it runs close to every user. */
export function placeOf(stack: Stack, node: StackNode): string | undefined {
  if (node.kind === 'db' && serviceOf(node.ref).managed) return node.place ?? stack.scenario.place
  const host = hostOf(stack, node)
  return !host || host.at === 'edge' ? undefined : findHost(stack, node.host) ? node.place : stack.scenario.place
}
export const shareOf = (node: StackNode) => node.share ?? groupById.get(node.ref)?.share ?? 1
/** The places of all groups of users, with the share of each. Empty when none is known. */
export function audienceOf(stack: Stack): Audience {
  const groups = stack.nodes.filter(node => node.kind === 'users' && node.place)
  const total = groups.reduce((sum, node) => sum + shareOf(node), 0)
  return total ? groups.map(node => [node.place!, shareOf(node) / total]) : []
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
  const [a, b] = [hostOf(stack, from), hostOf(stack, to)]
  // Code that runs close to the users is as far from the database as they are.
  const spots = (node: StackNode, host?: Host): Audience => { const place = placeOf(stack, node); return place ? [[place, 1]] : host?.at === 'edge' ? audienceOf(stack) : [] }
  const [here, there] = [spots(from, a), spots(to, b)]
  if (!here.length || !there.length) return a && b && a.id !== b.id ? Math.max(near, OTHER_HOST_MS) : near
  const way = a && a === b && placeOf(stack, from) === placeOf(stack, to) ? 0 : here.reduce((sum, [p, x]) => sum + there.reduce((part, [q, y]) => part + x * y * delay(p, q), 0), 0)
  // Two cities are known, so the general setting for another region no longer applies.
  return Math.min(near, DISTANCES.zones.ms) + way + (a && b && (a.by ?? a.id) !== (b.by ?? b.id) ? OTHER_PROVIDER_MS : 0)
}

const ways = new WeakMap<Stack, Record<string, number>>()
/** Round trip from the users to your first part, for each link that leaves their side. Nothing without both places. */
export function reaches(stack: Stack): Record<string, number> {
  const before = ways.get(stack)
  if (before) return before
  const out: Record<string, number> = {}
  ways.set(stack, out)
  const byId = new Map(stack.nodes.map(node => [node.id, node]))
  const who = new Map<string, Map<string, number>>()
  for (const node of order(stack)) {
    const role = roleOf(node)
    if (!FRONT.has(role)) continue
    if (role === 'users' && node.place) who.set(node.id, new Map([[node.place, shareOf(node)]]))
    const people = who.get(node.id)
    if (!people) continue
    const edges = stack.edges.filter(edge => edge.from === node.id && roleOf(byId.get(edge.to)!) !== 'tool')
    const total = edges.reduce((sum, edge) => sum + edge.calls, 0) || 1
    const count = [...people.values()].reduce((sum, value) => sum + value, 0) || 1
    for (const edge of edges) {
      const target = byId.get(edge.to)!
      if (FRONT.has(roleOf(target))) {
        const next = who.get(target.id) ?? new Map<string, number>()
        for (const [place, value] of people) next.set(place, (next.get(place) ?? 0) + (value * edge.calls) / total)
        who.set(target.id, next)
        continue
      }
      const place = placeOf(stack, target)
      if (place) out[edge.id] = [...people].reduce((sum, [from, value]) => sum + (value / count) * delay(from, place), 0)
      else if (hostOf(stack, target)?.at === 'edge') out[edge.id] = EDGE_MS
    }
  }
  return out
}
/** A network's average delay and how much it varies, over all parts of a mix. */
export function netTime(node: Pick<StackNode, 'ref' | 'mix'>): { mean: number; variance: number } {
  const parts = netParts(node.ref, node.mix)
  const mean = parts.reduce((sum, [net, part]) => sum + part * net.rtt, 0)
  return { mean, variance: parts.reduce((sum, [net, part]) => sum + part * ((net.rtt * net.jitter) ** 2 + (net.rtt - mean) ** 2), 0) }
}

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

export interface NodeResult {
  id: string
  role: Role
  /** Requests, queries, messages or jobs per second that arrive. */
  arriving: number
  /** What it can take per second with the current mix. Infinity when it is not a limit. */
  capacity: number
  load: number
  /** What sets the capacity. */
  limit: 'cpu' | 'slots' | 'writes' | 'none'
  ms: number
  p95: number
  inFlight: number
  /** The same for work done after the answer (queues and workers). */
  background: boolean
  speed?: Speed
}
export interface Result {
  nodes: Record<string, NodeResult>
  /** Work per second on each link. */
  flow: Record<string, number>
  ms: number
  p95: number
  p99: number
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
/** 95th percentile (or another, by z) of a lognormal with this mean and variance: a fair fit for a sum of queues. */
function p95(mean: number, variance: number, z = 1.6449): number {
  if (!Number.isFinite(mean)) return Infinity
  if (mean <= 0) return 0
  const s2 = Math.log(1 + variance / (mean * mean))
  return Math.exp(Math.log(mean) - s2 / 2 + z * Math.sqrt(s2))
}

/** Parents first. A link that would close a loop is never stored (see canLink). */
function order(stack: Stack): StackNode[] {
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
  if (ra === 'store' || ra === 'cache' || ra === 'tool') return `${nodeName(a)} only answers; it does not call other parts.`
  if (ra === 'queue' && rb !== 'server' && rb !== 'job') return 'A queue leads to a worker or a service.'
  if ((FRONT.has(ra) || ra === 'proxy') && (rb === 'store' || rb === 'cache' || rb === 'queue' || rb === 'job')) return `Put a service between ${nodeName(a)} and ${nodeName(b)}.`
  if (!FRONT.has(ra) && ra !== 'proxy' && rb === 'client') return 'Clients call services, not the other way round.'
  const reaches = (id: string): boolean => id === from || stack.edges.some(edge => edge.from === id && reaches(edge.to))
  return reaches(to) ? 'That would make a loop.' : null
}

interface Service { ms: number; servers: number; capacity: number; speed?: Speed }
/** Time and room of a part that runs your code or forwards requests. */
function serverModel(node: StackNode, role: Role, core = 1): Service {
  const cores = Math.max(1, node.copies * node.cores)
  if (role === 'proxy') {
    const cap = proxyById.get(node.ref)!.cap!
    const speed: Speed = node.perCore ? { perCore: node.perCore, basis: 'yours', why: 'The number you set.' } : { perCore: cap.r, basis: cap.basis, why: cap.why }
    return { ms: 1000 / speed.perCore / core, servers: cores, capacity: cores * speed.perCore * core, speed }
  }
  if (role === 'job') { const ms = (node.work ?? DEFAULT_JOB_MS) / core; return { ms, servers: cores, capacity: (cores * 1000) / ms } }
  const speed: Speed = node.perCore ? { perCore: node.perCore, basis: 'yours', why: 'The number you set.' } : techSpeed(node.ref)
  const ms = (1000 / speed.perCore + (node.work ?? DEFAULT_WORK_MS)) / core
  return { ms, servers: cores, capacity: (cores * 1000) / ms, speed }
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

/** `nets` off leaves out the users' own connection, which no change to the stack makes faster. */
export function evaluate(stack: Stack, rps = stack.scenario.rps, nets = true): Omit<Result, 'capacity' | 'bottleneck'> {
  const { reads, weight } = stack.scenario
  const live = new Map<string, number>() // requests someone waits for
  const later = new Map<string, number>() // work behind a queue
  const store = new Map<string, { r: number; w: number }>()
  const flow: Record<string, number> = {}
  const add = (map: Map<string, number>, id: string, value: number) => map.set(id, (map.get(id) ?? 0) + value)
  const byId = new Map(stack.nodes.map(node => [node.id, node]))
  const sorted = order(stack)
  const out = (id: string) => stack.edges.filter(edge => edge.from === id)
  const reach = reaches(stack)
  const everybody = stack.nodes.reduce((sum, node) => sum + (node.kind === 'users' ? shareOf(node) : 0), 0) || 1
  for (const node of sorted) if (node.kind === 'users') live.set(node.id, (rps * shareOf(node)) / everybody)

  // 1. Where the work goes.
  for (const node of sorted) {
    const role = roleOf(node)
    const edges = out(node.id)
    if (FRONT.has(role) || role === 'proxy') {
      // An admin tool beside the services gets no user traffic.
      const targets = edges.filter(edge => roleOf(byId.get(edge.to)!) !== 'tool')
      const total = targets.reduce((sum, edge) => sum + edge.calls, 0) || 1
      for (const edge of targets) { flow[edge.id] = ((live.get(node.id) ?? 0) * edge.calls) / total; add(live, edge.to, flow[edge.id]) }
    } else if (role === 'server' || role === 'job') {
      const own = (live.get(node.id) ?? 0) + (later.get(node.id) ?? 0)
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
          const load = store.get(edge.to) ?? { r: 0, w: 0 }
          store.set(edge.to, { r: load.r + r * (1 - hit), w: load.w + w })
          flow[edge.id] = r * (1 - hit) + w
        } else if (target === 'queue') { flow[edge.id] = own * edge.calls * (1 - reads); add(later, edge.to, flow[edge.id]) }
        else if (target === 'server') { flow[edge.id] = own * edge.calls; add(live.get(node.id) ? live : later, edge.to, flow[edge.id]) }
        else if (target === 'job') { flow[edge.id] = own * edge.calls; add(later, edge.to, flow[edge.id]) }
        else if (target === 'tool') flow[edge.id] = 0
      }
      if (cache) {
        flow[cache.id] = (lookups || own * reads) * cache.calls
        const load = store.get(cache.to) ?? { r: 0, w: 0 }
        store.set(cache.to, { r: load.r + flow[cache.id], w: load.w })
      }
    } else if (role === 'queue') for (const edge of out(node.id)) { flow[edge.id] = later.get(node.id) ?? 0; add(later, edge.to, flow[edge.id]) }
  }

  // 2. How long each part takes, from the back to the front.
  const nodes: Record<string, NodeResult> = {}
  const mean = new Map<string, number>()
  const variance = new Map<string, number>()
  for (const node of [...sorted].reverse()) {
    const role = roleOf(node)
    const arriving = (live.get(node.id) ?? 0) + (later.get(node.id) ?? 0) + (store.get(node.id)?.r ?? 0) + (store.get(node.id)?.w ?? 0)
    const result: NodeResult = { id: node.id, role, arriving, capacity: Infinity, load: 0, limit: 'none', ms: 0, p95: 0, inFlight: 0, background: !live.get(node.id) && !store.has(node.id) && arriving > 0 }
    let m = 0
    let v = 0
    if (role === 'store' || role === 'cache' || role === 'queue') {
      const note = DATABASE_NOTES[node.ref]
      const cap = note.cap!
      const units = cap.per === 'core' ? node.cores : 1
      const cost = role === 'store' ? weight : 1
      const core = coreSpeed(stack, node)
      const one = { r: ((node.perCore ?? cap.r) * core) / cost, w: ((node.perCore ? (node.perCore * cap.w) / cap.r : cap.w) * core) / cost }
      const r = store.get(node.id)?.r ?? 0
      const w = (store.get(node.id)?.w ?? 0) + (role === 'queue' ? arriving : 0)
      // With one primary, copies share the reads and each repeats every write.
      const load = cap.primary ? r / (one.r * units * node.copies) + w / (one.w * units) : (r / one.r + w / one.w) / (units * node.copies)
      result.load = load
      result.capacity = load > 0 ? arriving / load : one.r * units * node.copies
      result.limit = load > 0 && cap.primary && w / one.w / units > r / (one.r * units * node.copies) ? 'writes' : 'cpu'
      const service = Math.max(((cap.ms ?? 0.3) * (role === 'store' ? 1 + (weight - 1) / 10 : 1)), 1000 / one.r)
      const servers = Math.max(1, Math.round(units * node.copies))
      const [wm, wv] = arriving ? wait(servers, load, 1000 / one.r) : [0, 0]
      m = service + wm
      v = service * service * 0.25 + wv
      result.speed = { perCore: node.perCore ?? cap.r, basis: node.perCore ? 'yours' : cap.basis, why: node.perCore ? 'The number you set.' : cap.why }
    } else if (role === 'server' || role === 'proxy' || role === 'job') {
      const model = serverModel(node, role, coreSpeed(stack, node))
      // A serverless platform starts as many copies as it needs.
      const free = isServerless(stack, node)
      result.speed = model.speed
      let down = 0
      let downV = 0
      for (const edge of out(node.id)) {
        const target = byId.get(edge.to)!
        const kind = roleOf(target)
        if (kind === 'tool' || kind === 'job' || !arriving) continue
        // Average calls to this part for one request here.
        const calls = (flow[edge.id] ?? 0) / arriving
        if (!calls) continue
        down += calls * ((mean.get(edge.to) ?? 0) + hopMs(stack, node, target))
        downV += calls * (variance.get(edge.to) ?? 0)
      }
      const cpu = free ? 0 : arriving / model.capacity
      const slots = slotLimit(node)
      const [wm, wv] = arriving && !free ? wait(model.servers, cpu, model.ms) : [0, 0]
      const hold = model.ms + wm + down
      // With a fixed number of workers, waiting for others uses them up too.
      const slotLoad = Number.isFinite(slots) && role === 'server' && !free ? (arriving * (model.ms + down)) / 1000 / slots : 0
      result.load = Math.max(cpu, slotLoad)
      result.limit = slotLoad > cpu ? 'slots' : 'cpu'
      result.capacity = free ? Infinity : result.load > 0 ? arriving / result.load : model.capacity
      const [sm, sv] = slotLoad > cpu ? wait(slots, slotLoad, model.ms + down) : [0, 0]
      m = hold + sm
      v = model.ms * model.ms * 0.25 + wv + downV + sv
    } else {
      if (role === 'net' && nets) { const own = netTime(node); m = own.mean; v = own.variance }
      const total = arriving || 1
      for (const edge of out(node.id)) {
        const part = (flow[edge.id] ?? 0) / total
        if (part) { m += part * ((mean.get(edge.to) ?? 0) + (reach[edge.id] ?? 0)); v += part * (variance.get(edge.to) ?? 0) }
      }
    }
    if (result.load >= 1) { m = Infinity; v = Infinity }
    mean.set(node.id, m)
    variance.set(node.id, v)
    result.ms = m
    result.p95 = p95(m, v)
    result.inFlight = (arriving * m) / 1000
    nodes[node.id] = result
  }
  // All groups together: the average, and how far apart the groups are from each other.
  const groups = stack.nodes.filter(node => node.kind === 'users' && nodes[node.id].arriving > 0 && out(node.id).length)
  const linked = groups.reduce((sum, node) => sum + nodes[node.id].arriving, 0)
  const part = (node: StackNode) => nodes[node.id].arriving / linked
  const ms = groups.reduce((sum, node) => sum + part(node) * nodes[node.id].ms, 0)
  const spread = Number.isFinite(ms) ? groups.reduce((sum, node) => sum + part(node) * (variance.get(node.id)! + (nodes[node.id].ms - ms) ** 2), 0) : Infinity
  const connected = Object.values(nodes).some(node => (node.role === 'server') && node.arriving > 0)
  return { nodes, flow, ms, p95: p95(ms, spread), p99: p95(ms, spread, 2.3263), inFlight: groups.reduce((sum, node) => sum + nodes[node.id].inFlight, 0), overloaded: Object.values(nodes).some(node => node.load >= 1), connected }
}

export function solve(stack: Stack): Result {
  const now = evaluate(stack)
  if (!now.connected) return { ...now, capacity: 0 }
  // Load rises with traffic, so halving the interval finds the point where the first part is full.
  const full = (rps: number) => evaluate(stack, rps).overloaded
  let low = 0
  let high = 1
  while (!full(high) && high < 1e9) { low = high; high *= 4 }
  for (let i = 0; i < 40; i++) { const mid = (low + high) / 2; if (full(mid)) high = mid; else low = mid }
  const edge = evaluate(stack, low * 0.999)
  const bottleneck = high >= 1e9 ? undefined : Object.values(edge.nodes).sort((a, b) => b.load - a.load)[0]?.id
  return { ...now, capacity: high >= 1e9 ? Infinity : low, bottleneck }
}

export interface Idea { id: string; title: string; why: string; capacity: number; ms: number; stack: Stack }
/** Tries real changes on the slowest part and keeps those that help, best first. */
export function ideas(stack: Stack, result: Result): Idea[] {
  const slow = stack.nodes.find(node => node.id === result.bottleneck)
  if (!slow) return []
  const change = (patch: Partial<StackNode>, id = slow.id): Stack => ({ ...stack, nodes: stack.nodes.map(node => (node.id === id ? { ...node, ...patch } : node)) })
  const tries: Array<Omit<Idea, 'capacity' | 'ms'>> = []
  const name = nodeName(slow)
  const { role, limit } = { role: roleOf(slow), limit: evaluate(stack, result.capacity * 0.999).nodes[slow.id].limit }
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
