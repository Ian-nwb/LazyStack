/** What follows from the capacity model: servers, cost, uptime, what users see, effort and advice. Pure functions, no UI. */
import { averageRps, coreSpeed, dailyUsers, evaluate, hardwareOf, hopMs, hostOf, isServerless, nodeName, peakRps, roleOf, shortName, solve, techById, techSpeed, DEFAULT_JOB_MS, DEFAULT_TRAFFIC, DEFAULT_WORK_MS, type Result, type Stack, type StackNode } from './engine'
import { DATABASE_NOTES } from './data/databases'
import { APP_JS_KB, CORE_SIZES, EGRESS_USD_PER_GB, LAPTOP, LIMITS, NETWORKS, OS_MB, PAGE_KB, PHONE, RAM_HEADROOM, RAM_SIZES, RPS_PER_PERSON, TEAMS, UPTIME, effortOf, hostById, nativeApp, pageWeight, serviceOf, type Hardware, type Host, type Link } from './data/planning'

/** Above this the wait grows quickly. */
export const TARGET = 0.7
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
const managed = (node: StackNode) => node.kind === 'db' && serviceOf(node.ref).managed
const runs = (node: StackNode) => !['users', 'client'].includes(roleOf(node))
const isFile = (node: StackNode) => node.ref === 'sqlite' || node.ref === 'pocketbase'
const callersOf = (stack: Stack, node: StackNode) => stack.edges.filter(edge => edge.to === node.id).map(edge => stack.nodes.find(item => item.id === edge.from)!)

// ---------------------------------------------------------------- where the time goes
export interface Stage { id: string; name: string; ms: number }
/** Splits the response time of an average request over the parts it passes. The parts add up to `result.ms`. */
export function stages(stack: Stack, result: Result): Stage[] {
  if (!Number.isFinite(result.ms)) return []
  const visits = new Map<string, number>()
  const byId = new Map(stack.nodes.map(node => [node.id, node]))
  const time = new Map<string, number>()
  let network = 0
  const add = (id: string, count: number) => {
    const node = byId.get(id)!
    visits.set(id, (visits.get(id) ?? 0) + count)
    const info = result.nodes[id]
    const role = roleOf(node)
    let below = 0
    if (info.arriving) for (const edge of role === 'queue' ? [] : stack.edges.filter(item => item.from === id)) {
      const target = byId.get(edge.to)!
      const kind = roleOf(target)
      const calls = (result.flow[edge.id] ?? 0) / info.arriving
      if (!calls || kind === 'tool' || kind === 'job') continue
      const hop = role === 'users' || role === 'client' ? 0 : hopMs(stack, node, target)
      below += calls * (result.nodes[edge.to].ms + hop)
      network += count * calls * hop
      add(edge.to, count * calls)
    }
    time.set(id, (time.get(id) ?? 0) + count * Math.max(0, info.ms - below))
  }
  const users = stack.nodes.find(node => node.kind === 'users')
  if (users) add(users.id, 1)
  return [...stack.nodes.filter(node => (time.get(node.id) ?? 0) > 1e-6).map(node => ({ id: node.id, name: shortName(node), ms: time.get(node.id)! })), ...(network ? [{ id: 'network', name: 'Between the parts', ms: network }] : [])].sort((a, b) => b.ms - a.ms)
}

// ---------------------------------------------------------------- servers, memory and cost
export const memoryOf = (stack: Stack, node: StackNode): number => {
  if (!runs(node)) return 0
  const one = node.kind === 'tech' ? effortOf(node.ref).mb : serviceOf(node.ref).mb
  return one * (isServerless(stack, node) ? 1 : node.copies)
}
/** Cores kept busy, on the reference core of this host. */
function busyCores(stack: Stack, result: Result, node: StackNode): number {
  const info = result.nodes[node.id]
  if (!info?.arriving || managed(node) || isServerless(stack, node)) return 0
  const role = roleOf(node)
  if (role === 'server' || role === 'proxy') return (info.arriving * ((1000 / (info.speed?.perCore ?? 5000) + (role === 'server' ? node.work ?? DEFAULT_WORK_MS : 0)) / coreSpeed(stack, node))) / 1000
  if (role === 'job') return (info.arriving * (node.work ?? DEFAULT_JOB_MS)) / coreSpeed(stack, node) / 1000
  const cores = DATABASE_NOTES[node.ref]?.cap?.per === 'core' ? node.cores : 1
  return info.load * cores * node.copies
}
export interface Group {
  host?: Host
  hardware?: Hardware
  parts: StackNode[]
  busy: number
  memoryMb: number
  /** Servers the load needs, and the servers counted for the price. */
  needed: number
  servers: number
  low: number
  high: number
  /** Databases on a platform that cannot run them. */
  stranded: StackNode[]
}
const usable = (hardware: Hardware) => hardware.cores
/** Parts grouped by the host they run on. Hosted databases are not in here. */
export function groups(stack: Stack, result: Result): Group[] {
  const map = new Map<string, StackNode[]>()
  for (const node of stack.nodes) if (!managed(node) && (runs(node) || (roleOf(node) === 'client' && !nativeApp(node.ref)))) { const id = hostOf(stack, node)?.id ?? ''; map.set(id, [...(map.get(id) ?? []), node]) }
  return [...map].map(([id, parts]) => {
    const host = hostById.get(id)
    const hardware = host && host.kind !== 'serverless' ? hardwareOf(stack, host) : undefined
    const busy = sum(parts.map(node => busyCores(stack, result, node)))
    const memoryMb = sum(parts.map(node => memoryOf(stack, node)))
    const needed = !hardware ? 1 : Math.max(1, Math.ceil(busy / TARGET / usable(hardware) - 1e-9), Math.ceil((memoryMb * RAM_HEADROOM) / Math.max(128, hardware.ramGb * 1024 - OS_MB)))
    const main = id === stack.scenario.host
    const servers = Math.max(needed, host?.min ?? 1, main ? stack.scenario.servers ?? 1 : 1)
    const fixed = main && stack.scenario.hardware || host?.hardware
    const [low, high] = !host ? [0, 0] : !hardware ? [host.low, host.high] : fixed ? [hardware.cost * servers, hardware.cost * servers] : [host.low * servers, host.high * servers]
    return { host, hardware, parts, busy, memoryMb, needed, servers, low, high, stranded: host?.kind === 'serverless' ? parts.filter(node => !['server', 'job', 'client', 'proxy'].includes(roleOf(node))) : [] }
  })
}
export interface Cost { low: number; high: number; lines: Array<{ name: string; low: number; high: number }>; known: boolean }
export function cost(stack: Stack, result: Result): Cost {
  const lines = groups(stack, result).filter(group => group.host).map(group => ({ name: `${group.host!.name}${group.hardware && group.servers > 1 ? `, ${group.servers} servers` : ''}`, low: group.low, high: group.high }))
  for (const node of stack.nodes) if (managed(node)) { const price = serviceOf(node.ref); lines.push({ name: nodeName(node), low: price.low * node.copies, high: price.high * node.copies }) }
  const byId = new Map(stack.nodes.map(node => [node.id, node]))
  const crossing = sum(stack.edges.map(edge => { const [a, b] = [hostOf(stack, byId.get(edge.from)!), hostOf(stack, byId.get(edge.to)!)]; return a && b && a.id !== b.id && runs(byId.get(edge.from)!) ? result.flow[edge.id] ?? 0 : 0 }))
  // The busiest time is not all day: without people to go by, a quarter of it is the average.
  const { traffic, rps, payloadKb = 12 } = stack.scenario
  const average = traffic?.by === 'users' ? averageRps(traffic) / Math.max(rps, 1e-9) : 0.25
  const transfer = Math.round(((crossing * average * payloadKb * 1024 * 2_592_000) / 1e9) * EGRESS_USD_PER_GB)
  if (transfer) lines.push({ name: 'Traffic between hosts', low: transfer, high: transfer })
  return { low: sum(lines.map(line => line.low)), high: sum(lines.map(line => line.high)), lines, known: groups(stack, result).every(group => group.host) }
}
export const dollars = (value: number) => `$${Math.round(value).toLocaleString('en')}`
export const costText = ({ low, high }: { low: number; high: number }) => (Math.round(low) === Math.round(high) ? dollars(low) : `${dollars(low)} to ${dollars(high)}`)

/** Smallest single server that keeps everything on the main host under 70% busy. */
export function serverSize(stack: Stack, result: Result): { cores: number; ramGb: number; enough: boolean } | null {
  const group = groups(stack, result).find(item => item.host?.id === stack.scenario.host && item.hardware)
  if (!group?.hardware) return null
  const cores = CORE_SIZES.find(size => size * TARGET >= group.busy)
  const ramGb = RAM_SIZES.find(size => size * 1024 >= group.memoryMb * RAM_HEADROOM + OS_MB)
  if (!cores || !ramGb) return { cores: CORE_SIZES.at(-1)!, ramGb: ramGb ?? RAM_SIZES.at(-1)!, enough: false }
  return { cores, ramGb, enough: true }
}
/** Price of another size: in proportion to whichever of cores and memory grew more. */
export const resize = (from: Hardware, cores: number, ramGb: number): Hardware => ({ ...from, cores, ramGb, cost: Math.max(1, Math.round(from.cost * Math.max(cores / from.cores, ramGb / from.ramGb))) })

/** Copies a serverless platform runs at the busiest time (Little's law), memory for each, and the cold start. */
export function functions(stack: Stack, result: Result) {
  return stack.nodes.filter(node => isServerless(stack, node) && result.nodes[node.id]?.arriving).map(node => {
    const info = result.nodes[node.id]
    const { mb, coldMs } = effortOf(node.ref)
    return { node, copies: Math.max(1, Math.ceil(info.inFlight)), memoryMb: [128, 256, 512, 1024, 2048, 4096, 8192].find(size => size >= mb * RAM_HEADROOM) ?? 8192, coldMs, limitMb: hostOf(stack, node)!.ramMb }
  })
}

// ---------------------------------------------------------------- uptime
export interface Uptime { share: number; minutesPerYear: number; single: StackNode[] }
export function uptime(stack: Stack, result: Result): Uptime {
  const places = groups(stack, result)
  const serversFor = (node: StackNode) => (hostOf(stack, node) ? places.find(group => group.parts.includes(node))?.servers ?? 1 : Infinity)
  let share = 1
  const single: StackNode[] = []
  for (const node of stack.nodes) {
    const role = roleOf(node)
    const info = result.nodes[node.id]
    if (!info?.arriving || info.background || ['users', 'client', 'cache', 'tool', 'job'].includes(role) || (role === 'queue' && stack.scenario.reads > 0.5)) continue
    if (managed(node) || isServerless(stack, node)) { share *= managed(node) ? UPTIME.managed : UPTIME.serverless; continue }
    // Copies on the same server fall together.
    const apart = isFile(node) ? 1 : Math.min(node.copies, serversFor(node))
    const one = isFile(node) ? UPTIME.file : role === 'proxy' ? UPTIME.proxy : role === 'queue' ? UPTIME.queue : role === 'server' ? UPTIME.app : UPTIME.data
    share *= 1 - (1 - one) ** apart
    if (apart === 1) single.push(node)
  }
  for (const group of places) if (!group.host || group.hardware) share *= 1 - (1 - UPTIME.server) ** Math.min(3, group.servers)
  return { share, minutesPerYear: Math.round((1 - share) * 525600), single }
}
export const downtime = (minutes: number) => (minutes < 90 ? `${minutes} minutes` : minutes < 2880 ? `${Math.round(minutes / 60)} hours` : `${Math.round(minutes / 1440)} days`)

// ---------------------------------------------------------------- what people see
export type Rating = 'good' | 'fair' | 'poor'
export interface Device { id: string; ref: string; name: string; kind: 'page' | 'app'; how: string; share: number; loadMs: number; tapMs: number; kb: number; appMb: number; most: string; rating: Rating }
const STATIC = /^(hugo|jekyll|eleventy|docusaurus|vitepress|mkdocs|astro-starlight|gatsby)/
/** First view on a first visit, for each app and full-stack site. */
export function devices(stack: Stack, result: Result): Device[] {
  const { network = 'mix', payloadKb = 12 } = stack.scenario
  const clients = stack.nodes.filter(node => roleOf(node) === 'client' && !/^(rust-bevy|wxt-extension)$/.test(node.ref))
  const full = stack.nodes.filter(node => techById.get(node.ref)?.role === 'fullstack' && !callersOf(stack, node).some(caller => roleOf(caller) === 'client') && result.nodes[node.id]?.arriving)
  const rate = (value: number, [good, poor]: readonly [number, number]): Rating => (value <= good ? 'good' : value <= poor ? 'fair' : 'poor')
  const total = sum([...clients, ...full].map(node => result.nodes[node.id]?.arriving ?? 0)) || 1
  return [...clients, ...full].map(node => {
    const info = result.nodes[node.id]
    const native = nativeApp(node.ref)
    const link: Link = NETWORKS[network]?.link ?? (native ? PHONE : LAPTOP)
    const down = (kb: number) => (kb * 8) / link.mbps
    const connect = link.rtt * 3 // look up the name, connect, agree on a key
    const server = info?.ms ?? 0
    const api = info?.arriving ? link.rtt + server + down(payloadKb) : 0
    const common = { id: node.id, ref: node.ref, name: nodeName(node), share: (info?.arriving ?? 0) / total }
    if (native) {
      const loadMs = native.launchMs + connect + api + 70
      return { ...common, kind: 'app', how: 'Installed app', loadMs, tapMs: 0, kb: 0, appMb: native.appMb, most: native.launchMs > connect + api ? 'starting the app' : 'network and server', rating: rate(loadMs, LIMITS.launch) }
    }
    const how = STATIC.test(node.ref) ? 'Static pages' : full.includes(node) ? 'Drawn on the server' : 'Drawn in the browser'
    const weight = pageWeight(node.ref, full.includes(node))
    const kb = weight.kb + (how === 'Static pages' ? 15 : APP_JS_KB)
    const script = down(kb) + kb * link.cpu
    const page = connect + link.rtt + down(PAGE_KB)
    const loadMs = page + weight.drawMs + (how === 'Drawn on the server' ? server : how === 'Static pages' ? 40 : 40 + link.rtt + script + api)
    const tapMs = 40 + kb * link.cpu * 0.6
    const [a, b] = [rate(loadMs, LIMITS.load), rate(tapMs, LIMITS.tap)]
    return { ...common, kind: 'page', how, loadMs, tapMs, kb, appMb: 0, most: how === 'Drawn in the browser' && script > page ? 'JavaScript' : how !== 'Static pages' && server > page ? 'the server' : 'network and page weight', rating: a === 'poor' || b === 'poor' ? 'poor' : a === 'fair' || b === 'fair' ? 'fair' : 'good' }
  })
}

// ---------------------------------------------------------------- effort
export interface Effort { days: number; weeks: number; comfort: number; upkeep: number; containers: number; services: number }
export function effort(stack: Stack, result: Result): Effort {
  const team = TEAMS[stack.scenario.team ?? 'solo']
  const techs = stack.nodes.filter(node => node.kind === 'tech')
  const backends = techs.filter(node => roleOf(node) === 'server').sort((a, b) => Number(techById.get(a.ref)?.role === 'fullstack') - Number(techById.get(b.ref)?.role === 'fullstack'))
  const clients = techs.filter(node => roleOf(node) === 'client')
  const jobs = techs.filter(node => roleOf(node) === 'job')
  const others = stack.nodes.filter(node => node.kind === 'db' || node.kind === 'proxy')
  const code = (list: StackNode[], first: number, next: number) => sum(list.map((node, i) => effortOf(node.ref).code * (i ? next : first)))
  const containers = sum(others.map(node => serviceOf(node.ref).containers * node.copies)) + sum([...backends, ...jobs].map(node => (isServerless(stack, node) ? 1 : node.copies)))
  const services = backends.length + jobs.length
  const places = groups(stack, result).filter(group => group.host)
  const setup = sum(clients.map(node => (nativeApp(node.ref) ? 4 : 0))) + sum(others.map(node => serviceOf(node.ref).days)) + sum(places.map(group => group.host!.days + (group.hardware ? (group.servers - 1) * 0.5 : 0))) + containers * 0.3 + Math.max(0, places.length - 1) * 2 + Math.max(0, services - 1) * 2.5
  const days = (code(backends, 12, 7) + code(clients, 8, 6) + code(jobs, 3, 3) + setup) * team.times * (1 + containers * team.perContainer) * (1 + Math.max(0, services - 1) * team.extra)
  const comfort = techs.length ? Math.max(1, Math.min(10, sum(techs.map(node => effortOf(node.ref).dx)) / techs.length - Math.max(0, containers - 6) * 0.2 - Math.max(0, services - 3) * 0.3)) : 0
  return { days, weeks: days / 5, comfort, upkeep: Math.min(10, containers * 0.5 + setup * 0.12 + Math.max(0, places.length - 1) * 1.2), containers, services }
}

// ---------------------------------------------------------------- how sure
/** Normal quantiles spread evenly, so a few samples cover the range. */
const SPREAD = [-1.96, -1.44, -1.15, -0.93, -0.75, -0.59, -0.45, -0.32, -0.19, -0.06, 0.06, 0.19, 0.32, 0.45, 0.59, 0.75, 0.93, 1.15, 1.44, 1.96]
function shuffled(key: string): number[] {
  let seed = 2166136261
  for (const char of key) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619)
  const next = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const list = [...SPREAD]
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [list[i], list[j]] = [list[j], list[i]] }
  return list
}
export interface Ranges { capacity: [number, number]; ms: [number, number]; p95: [number, number] }
/** Solves the stack 20 times with every speed off by a plausible amount and keeps the middle 80%. Measured speeds vary less than assumed ones. */
export function ranges(stack: Stack, result: Result): Ranges {
  const luck = new Map(stack.nodes.map(node => [node.id, shuffled(node.kind + node.ref)]))
  const runsOf = SPREAD.map((_, i) => solve({ ...stack, nodes: stack.nodes.map(node => {
    const speed = result.nodes[node.id]?.speed
    const role = roleOf(node)
    const off = Math.exp(luck.get(node.id)![i] * (speed?.basis === 'yours' ? 0.05 : speed?.basis === 'measured' || speed?.basis === 'published' ? 0.25 : 0.4))
    const work = role === 'server' ? { work: (node.work ?? DEFAULT_WORK_MS) / off } : role === 'job' ? { work: (node.work ?? DEFAULT_JOB_MS) / off } : {}
    return { ...node, ...work, ...(speed ? { perCore: speed.perCore * off } : {}) }
  }) }))
  const middle = (value: number, list: number[]): [number, number] => { const sorted = list.sort((a, b) => a - b); return [Math.min(value, sorted[2]), Math.max(value, sorted[17])] }
  return { capacity: middle(result.capacity, runsOf.map(run => run.capacity)), ms: middle(result.ms, runsOf.map(run => run.ms)), p95: middle(result.p95, runsOf.map(run => run.p95)) }
}

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D'
export const GRADES: Array<[Grade, number, number]> = [['S', 60, 20000], ['A', 120, 8000], ['B', 250, 2000], ['C', 600, 500]]
/** Response time with a user on broadband, and capacity. Both have to reach the mark. */
export const grade = (result: Result): Grade => GRADES.find(([, ms, rps]) => result.p95 + LAPTOP.rtt < ms && result.capacity >= rps)?.[0] ?? 'D'

export type Verdict = 'met' | 'risk' | 'missed'
export interface Goal { key: 'cost' | 'p95' | 'weeks'; name: string; actual: string; verdict: Verdict }
const judge = (value: number, high: number, limit: number): Verdict => (high <= limit ? 'met' : value <= limit ? 'risk' : 'missed')
export function goals(stack: Stack, result: Result, range: Ranges): Goal[] {
  const { goals: wanted = {} } = stack.scenario
  const list: Goal[] = []
  const price = cost(stack, result)
  const { weeks } = effort(stack, result)
  if (wanted.cost) list.push({ key: 'cost', name: `At most ${dollars(wanted.cost)} a month`, actual: price.known ? costText(price) : 'Choose where it runs first', verdict: price.known ? judge(price.low, price.high, wanted.cost) : 'risk' })
  if (wanted.p95) list.push({ key: 'p95', name: `95 of 100 answers within ${wanted.p95} ms`, actual: Number.isFinite(result.p95) ? `${Math.round(result.p95)} ms` : 'overloaded', verdict: judge(result.p95, range.p95[1], wanted.p95) })
  if (wanted.weeks) list.push({ key: 'weeks', name: `Built within ${wanted.weeks} weeks`, actual: `about ${Math.max(1, Math.round(weeks))} weeks`, verdict: judge(weeks, weeks * 1.4, wanted.weeks) })
  return list
}

// ---------------------------------------------------------------- one-tap changes
/** Adds copies and cores until every part is at most 70% busy. `stuck` names a part that more machines do not help. */
export function autoSize(stack: Stack): { stack: Stack; changes: string[]; stuck?: string } {
  let next = stack
  let stuck: string | undefined
  for (let round = 0; round < 80; round++) {
    const now = evaluate(next)
    const over = next.nodes.filter(node => (now.nodes[node.id]?.load ?? 0) > TARGET + 1e-6).sort((a, b) => {
      // The back first: a slow part at the back keeps the ones before it waiting.
      const deep = (node: StackNode) => (['store', 'cache', 'queue'].includes(roleOf(node)) ? 0 : 1)
      return deep(a) - deep(b) || now.nodes[b.id].load - now.nodes[a.id].load
    })
    const node = over[0]
    if (!node) return { stack: next, changes: changes(stack, next) }
    const cap = DATABASE_NOTES[node.ref]?.cap
    const role = roleOf(node)
    const store = role === 'store' || role === 'cache' || role === 'queue'
    const load = Math.min(8, now.nodes[node.id].load / TARGET)
    const more = (value: number, max: number) => Math.min(max, Math.max(value + 1, Math.ceil(value * load - 1e-6)))
    const patch: Partial<StackNode> | null = store && cap?.per === 'core' && node.cores < 32 ? { cores: more(node.cores, 32) } : isFile(node) || (cap?.primary && now.nodes[node.id].limit === 'writes') ? (cap?.per === 'core' && node.cores < 256 ? { cores: more(node.cores, 256) } : null) : node.copies < 1024 ? { copies: more(node.copies, 1024) } : null
    if (!patch) { stuck = nodeName(node); break }
    next = { ...next, nodes: next.nodes.map(item => (item.id === node.id ? { ...item, ...patch } : item)) }
  }
  return { stack: next, changes: changes(stack, next), stuck }
}
const changes = (before: Stack, after: Stack) => after.nodes.flatMap((node, i) => { const old = before.nodes[i]; return [node.copies !== old.copies ? `${nodeName(node)}: ${node.copies} copies` : '', node.cores !== old.cores ? `${nodeName(node)}: ${node.cores} cores` : ''].filter(Boolean) })

export interface Advice { text: string; fix?: { label: string; part?: { kind: 'tech' | 'db' | 'proxy'; ref: string }; size?: true; host?: true } }
/** Advice beyond speed: hosting, clients and running it. */
export function advice(stack: Stack, result: Result): Advice[] {
  const list: Advice[] = []
  const of = (...roles: string[]) => stack.nodes.filter(node => roles.includes(roleOf(node)))
  const servers = of('server').filter(node => result.nodes[node.id]?.arriving)
  if (!servers.length) return list
  const { reads, distance, team = 'solo' } = stack.scenario
  const stores = of('store')
  const places = groups(stack, result)
  if (!stack.scenario.host) list.push({ text: 'No host is chosen, so cost and uptime are incomplete.', fix: { label: 'Choose a host', host: true } })
  for (const group of places) {
    if (group.stranded.length) list.push({ text: `${group.host!.name} cannot run ${group.stranded.map(nodeName).join(' or ')}. Put it on a server, or use a hosted database.` })
    if (group.hardware && group.host!.id === stack.scenario.host && stack.scenario.servers && stack.scenario.servers < group.needed) list.push({ text: `This traffic needs ${group.needed} servers at ${group.host!.name}, not ${stack.scenario.servers}.` })
    for (const node of group.hardware ? group.parts : []) if (runs(node) && node.cores > group.hardware!.cores) list.push({ text: `${nodeName(node)} has ${node.cores} cores, but one ${group.host!.name} server has ${group.hardware!.cores}. Choose a larger server or use more copies.` })
  }
  for (const node of servers) if (node.copies > 1 && !isServerless(stack, node) && hostOf(stack, node) && !hostOf(stack, node)!.balances && !callersOf(stack, node).some(caller => roleOf(caller) === 'proxy' || roleOf(caller) === 'server')) list.push({ text: `Nothing shares the traffic between the ${node.copies} copies of ${nodeName(node)}. ${hostOf(stack, node)!.name} has no load balancer built in.`, fix: { label: 'Add Caddy', part: { kind: 'proxy', ref: 'caddy' } } })
  for (const item of functions(stack, result)) {
    if (item.coldMs > 500) list.push({ text: `${nodeName(item.node)} needs about ${(item.coldMs / 1000).toFixed(1)} s to start on ${hostOf(stack, item.node)!.name} after a quiet time. Someone waits for that.` })
    if (item.memoryMb > item.limitMb) list.push({ text: `${nodeName(item.node)} needs about ${item.memoryMb} MB, and ${hostOf(stack, item.node)!.name} gives ${item.limitMb} MB.` })
  }
  if (reads >= 0.9 && stores.length && !of('cache').length) list.push({ text: 'Almost everything is a read and there is no cache, so each one goes to the database.', fix: { label: 'Add Valkey', part: { kind: 'db', ref: 'valkey' } } })
  if (reads <= 0.4 && stores.length && !of('queue').length) list.push({ text: 'Most requests write. A queue takes bursts, so users do not wait for the database.', fix: { label: 'Add NATS', part: { kind: 'db', ref: 'nats' } } })
  if (distance === 'regions' && stores.length) list.push({ text: 'Your parts are in different regions, which adds about 40 ms to every call between them. Keep the database next to the app.' })
  const cache = of('cache')[0]
  if (cache) { const without = evaluate({ ...stack, nodes: stack.nodes.map(node => (node.id === cache.id ? { ...node, hit: 0 } : node)) }); for (const node of stores) if ((without.nodes[node.id]?.load ?? 0) >= 1 && result.nodes[node.id].load < 1) list.push({ text: `If ${nodeName(cache)} is empty or down, the reads alone fill up ${nodeName(node)} (${Math.round(without.nodes[node.id].load * 100)}% busy).` }) }
  const services = servers.length + of('job').length
  if (services > 3 && !stack.nodes.some(node => node.ref === 'otel-lgtm')) list.push({ text: `With ${services} services you need to see where a request goes.`, fix: { label: 'Add Grafana', part: { kind: 'db', ref: 'otel-lgtm' } } })
  if (services > 2 && team === 'solo') list.push({ text: `${services} services are a lot for one person. One well-organised app ships faster.` })
  if (stores.length > 1 && servers.length === 1) list.push({ text: `${stores.length} databases mean ${stores.length} backups, upgrades and things to learn. Check that you need each of them.` })
  if (of('client').some(node => nativeApp(node.ref) && techById.get(node.ref)?.requires?.length !== 0 && /flutter|react-native|swiftui|android|ionic|capacitor/.test(node.ref))) list.push({ text: 'Old versions of a mobile app stay installed for months. Give the API a version, such as /v1, and keep it working.' })
  return list
}

// ---------------------------------------------------------------- the working, in words
export interface Step { name: string; how: string; value: string }
export function working(stack: Stack, result: Result): Step[] {
  const n = (value: number) => (value >= 100 ? Math.round(value).toLocaleString('en') : String(+value.toPrecision(2)))
  const { traffic, rps } = stack.scenario
  const list: Step[] = []
  if (traffic?.by === 'users') list.push({ name: 'Busiest traffic', how: `${n(traffic.daily)} users a day × ${n(traffic.actions)} actions × ${n(traffic.requests)} requests ÷ 86,400 seconds × ${n(traffic.peak)} for the busiest time`, value: `${n(peakRps(traffic))} per second` })
  for (const node of stack.nodes) {
    const info = result.nodes[node.id]
    if (roleOf(node) !== 'server' || !info?.arriving) continue
    if (isServerless(stack, node)) { list.push({ name: nodeName(node), how: 'The platform adds copies as needed', value: 'no fixed limit' }); continue }
    const speed = info.speed ?? techSpeed(node.ref)
    const work = node.work ?? DEFAULT_WORK_MS
    const core = coreSpeed(stack, node)
    list.push({ name: nodeName(node), how: `1 ÷ (${n(1000 / speed.perCore)} ms framework + ${n(work)} ms your code) × ${node.copies * node.cores} core${node.copies * node.cores === 1 ? '' : 's'}${core !== 1 ? ` × ${n(core)} for this processor` : ''}`, value: `${n((node.copies * node.cores * 1000 * core) / (1000 / speed.perCore + work))} per second` })
  }
  const slow = stack.nodes.find(node => node.id === result.bottleneck)
  if (slow) list.push({ name: 'The whole stack', how: `Traffic at which ${nodeName(slow)}, the first to fill up, is 100% busy`, value: `${n(result.capacity)} per second` })
  if (Number.isFinite(result.inFlight)) list.push({ name: 'Requests in progress', how: `${n(rps)} per second × ${n(result.ms / 1000)} seconds each (Little’s law)`, value: n(result.inFlight) })
  const up = uptime(stack, result)
  list.push({ name: 'Uptime', how: 'Chance that every part on the way, and its server, works at the same moment', value: `${(up.share * 100).toFixed(2)}%` })
  return list
}
/** People a day this stack is enough for, keeping 30% free. */
export const peopleADay = (stack: Stack, result: Result) => dailyUsers(result.capacity * TARGET, stack.scenario.traffic ?? DEFAULT_TRAFFIC)
export const peopleAtOnce = (rps: number) => rps / RPS_PER_PERSON

// ---------------------------------------------------------------- compare
export interface Row { name: string; a: string; b: string; better: 'a' | 'b' | null }
export function compare(a: Stack, b: Stack, format: { rate: (value: number) => string; time: (value: number) => string }): Row[] {
  // The same traffic for both; otherwise the response times say nothing.
  const [sa, sb] = [a, { ...b, scenario: { ...b.scenario, rps: a.scenario.rps, reads: a.scenario.reads, weight: a.scenario.weight } }]
  const [ra, rb] = [solve(sa), solve(sb)]
  const row = (name: string, va: number, vb: number, low: boolean, show: (value: number) => string): Row => { const [ta, tb] = [show(va), show(vb)]; return { name, a: ta, b: tb, better: ta === tb ? null : (va < vb) === low ? 'a' : 'b' } }
  const [ca, cb, ea, eb] = [cost(sa, ra), cost(sb, rb), effort(sa, ra), effort(sb, rb)]
  const memory = (stack: Stack) => sum(stack.nodes.map(node => memoryOf(stack, node)))
  const mb = (value: number) => (value >= 1024 ? `${(value / 1024).toFixed(1)} GB` : `${Math.round(value)} MB`)
  const price = { a: ca.known ? costText(ca) : 'no host', b: cb.known ? costText(cb) : 'no host' }
  return [
    row('Can carry', ra.capacity, rb.capacity, false, format.rate), row('Typical time', ra.ms, rb.ms, true, format.time), row('Slowest 5%', ra.p95, rb.p95, true, format.time),
    { name: 'Cost a month', ...price, better: !ca.known || !cb.known || price.a === price.b ? null : ca.low + ca.high < cb.low + cb.high ? 'a' : 'b' },
    row('Uptime', uptime(sa, ra).share, uptime(sb, rb).share, false, value => `${(value * 100).toFixed(2)}%`), row('Memory', memory(sa), memory(sb), true, mb), row('Time to build', ea.weeks, eb.weeks, true, value => `${Math.max(1, Math.round(value))} weeks`)
  ]
}

