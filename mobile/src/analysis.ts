/** What follows from the capacity model: servers, cost, uptime, what users see, effort and advice. Pure functions, no UI. */
import { audienceOf, averageRps, conditionOf, coreSpeed, dailyUsers, deviceOf, evaluate, findHost, hardwareOf, hopMs, hostOf, isManaged, isServerless, lacksStandby, nodeName, peakRps, placeOf, reaches, roleOf, runsSomewhere, shareOf, shortName, solve, techById, techSpeed, uncovered, valueOf, DEFAULT_JOB_MS, DEFAULT_TRAFFIC, DEFAULT_WORK_MS, type Result, type Stack, type StackNode } from './engine'
import { DATABASE_NOTES } from './data/databases'
import { DEVICES, conditionById, netById, netParts } from './data/environment'
import { CORE_SIZES, EDGE_MS, RAM_SIZES, away, placesFor, priceAt, type Hardware, type Host } from './data/hosts'
import { cityOf, delay, isMeasured } from './data/places'
import { APP_JS_KB, EGRESS_USD_PER_GB, LAPTOP, LIMITS, OS_MB, PAGE_KB, PHONE, RAM_HEADROOM, RPS_PER_PERSON, TEAMS, UPTIME, effortOf, nativeApp, pageWeight, serviceOf, type Link } from './data/planning'
import { percent } from './format'

/** Above this the wait grows quickly. */
export const TARGET = 0.7
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
const isFile = (node: StackNode) => node.ref === 'sqlite' || node.ref === 'pocketbase'
const callersOf = (stack: Stack, node: StackNode) => stack.edges.filter(edge => edge.to === node.id).map(edge => stack.nodes.find(item => item.id === edge.from)!)

// ---------------------------------------------------------------- where the time goes
export interface Stage { id: string; name: string; ms: number }
/** Splits the response time of an average request over the parts it passes. The parts add up to `result.ms`. */
export function stages(stack: Stack, result: Result): Stage[] {
  if (!Number.isFinite(result.ms)) return []
  const reach = reaches(stack)
  const visits = new Map<string, number>()
  const byId = new Map(stack.nodes.map(node => [node.id, node]))
  const time = new Map<string, number>()
  let network = 0
  let travel = 0
  const add = (id: string, count: number) => {
    const node = byId.get(id)!
    visits.set(id, (visits.get(id) ?? 0) + count)
    const info = result.nodes[id]
    const role = roleOf(node)
    const front = role === 'users' || role === 'net' || role === 'client'
    let below = 0
    if (info.arriving) for (const edge of role === 'queue' ? [] : stack.edges.filter(item => item.from === id)) {
      const target = byId.get(edge.to)!
      const kind = roleOf(target)
      const calls = (result.flow[edge.id] ?? 0) / info.arriving
      if (!calls || kind === 'tool' || kind === 'job') continue
      const hop = front ? reach[edge.id] ?? 0 : hopMs(stack, node, target)
      below += calls * (result.nodes[edge.to].ms + hop)
      if (front) travel += count * calls * hop
      else network += count * calls * hop
      add(edge.to, count * calls)
    }
    time.set(id, (time.get(id) ?? 0) + count * Math.max(0, info.ms - below))
  }
  const groups = stack.nodes.filter(node => node.kind === 'users' && result.nodes[node.id]?.arriving && stack.edges.some(edge => edge.from === node.id))
  const total = sum(groups.map(node => result.nodes[node.id].arriving))
  for (const node of groups) add(node.id, result.nodes[node.id].arriving / total)
  const city = cityOf(stack.scenario.place)
  return [...stack.nodes.filter(node => (time.get(node.id) ?? 0) > 1e-6).map(node => ({ id: node.id, name: shortName(node), ms: time.get(node.id)! })), ...(network ? [{ id: 'network', name: 'Between the parts', ms: network }] : []), ...(travel ? [{ id: 'travel', name: city ? `The way to ${city} and back` : 'The way there and back', ms: travel }] : [])].sort((a, b) => b.ms - a.ms)
}
/** The part of the time that is not yours: the users' connection and the distance. */
export const outside = (stack: Stack, parts: Stage[]) => sum(parts.filter(part => part.id === 'travel' || stack.nodes.some(node => node.id === part.id && node.kind === 'net')).map(part => part.ms))

// ---------------------------------------------------------------- servers, memory and cost
export const memoryOf = (stack: Stack, node: StackNode): number => {
  if (!runsSomewhere(node) || isManaged(stack, node)) return 0
  const one = node.kind === 'tech' ? effortOf(node.ref).mb : serviceOf(node.ref).mb
  return one * (isServerless(stack, node) ? 1 : node.copies)
}
/** Cores kept busy, on the reference core of this host. */
function busyCores(stack: Stack, result: Result, node: StackNode): number {
  const info = result.nodes[node.id]
  if (!info?.arriving || isManaged(stack, node) || isServerless(stack, node)) return 0
  const role = roleOf(node)
  if (role === 'server' || role === 'proxy') return (info.arriving * ((1000 / (info.speed?.perCore ?? 5000) + (role === 'server' ? node.work ?? DEFAULT_WORK_MS : 0)) / coreSpeed(stack, node))) / 1000
  if (role === 'job') return (info.arriving * (node.work ?? DEFAULT_JOB_MS)) / coreSpeed(stack, node) / 1000
  const cores = DATABASE_NOTES[node.ref]?.cap?.per === 'core' ? node.cores : 1
  return info.load * cores * node.copies
}
export interface Group {
  host?: Host
  /** The city, when one was chosen. */
  place?: string
  main: boolean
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
/** Parts grouped by the host and city they run in. Databases that a provider runs are not in here. */
export function groups(stack: Stack, result: Result): Group[] {
  const map = new Map<string, StackNode[]>()
  for (const node of stack.nodes) if (!isManaged(stack, node) && (runsSomewhere(node) || (roleOf(node) === 'client' && !nativeApp(node.ref)))) { const id = `${hostOf(stack, node)?.id ?? ''}@${placeOf(stack, node) ?? ''}`; map.set(id, [...(map.get(id) ?? []), node]) }
  return [...map].map(([id, parts]) => {
    const [hostId, place = ''] = id.split('@')
    const host = findHost(stack, hostId)
    const main = !!host && host.id === stack.scenario.host && (host.at === 'edge' || place === (stack.scenario.place ?? ''))
    const hardware = host && host.kind !== 'serverless' ? hardwareOf(stack, host, place || undefined) : undefined
    const busy = sum(parts.map(node => busyCores(stack, result, node)))
    const memoryMb = sum(parts.map(node => memoryOf(stack, node)))
    const needed = !hardware ? 1 : Math.max(1, Math.ceil(busy / TARGET / usable(hardware) - 1e-9), Math.ceil((memoryMb * RAM_HEADROOM) / Math.max(128, hardware.ramGb * 1024 - OS_MB)))
    // Two copies on a host of their own are there to replace each other, so they need two servers.
    const twice = Math.min(2, Math.max(1, ...parts.filter(node => runsSomewhere(node)).map(node => node.copies)))
    const servers = Math.max(needed, host?.min ?? 1, main ? stack.scenario.servers ?? 1 : twice)
    const fixed = (main && stack.scenario.hardware) || host?.hardware
    const [one, two] = host ? priceAt(host, place || undefined) : [0, 0]
    const fee = host?.fee ?? 0
    const [low, high] = !host ? [0, 0] : !hardware ? [one, two] : fixed ? [hardware.cost * servers + fee, hardware.cost * servers + fee] : [one * servers + fee, two * servers + fee]
    return { host, place: place || undefined, main, hardware, parts, busy, memoryMb, needed, servers, low, high, stranded: host?.kind === 'serverless' ? parts.filter(node => !['server', 'job', 'client', 'proxy'].includes(roleOf(node))) : [] }
  })
}
/** What a database costs when someone else runs it: by its cores, for every copy. */
function managedPrice(stack: Stack, node: StackNode): { name: string; low: number; high: number } {
  const host = findHost(stack, node.host)
  if (host?.kind !== 'managed') { const { low, high } = serviceOf(node.ref); return { name: nodeName(node), low: low * node.copies, high: high * node.copies } }
  const times = Math.max(node.copies, host.min) * Math.max(1, node.cores / host.cores)
  const [low, high] = priceAt(host, node.place)
  return { name: `${host.name} (${shortName(node)})`, low: low * times, high: high * times }
}
export interface Cost { low: number; high: number; lines: Array<{ name: string; low: number; high: number }>; known: boolean }
export function cost(stack: Stack, result: Result): Cost {
  const lines = groups(stack, result).filter(group => group.host).map(group => ({ name: `${group.host!.name}${group.hardware && group.servers > 1 ? `, ${group.servers} servers` : ''}${group.host!.fee ? ` and ${group.host!.feeFor}` : ''}`, low: group.low, high: group.high }))
  for (const node of stack.nodes) if (isManaged(stack, node)) lines.push(managedPrice(stack, node))
  const byId = new Map(stack.nodes.map(node => [node.id, node]))
  // Inside one provider and one city, traffic stays on its own network.
  const crossing = sum(stack.edges.map(edge => { const [from, to] = [byId.get(edge.from)!, byId.get(edge.to)!]; const [a, b] = [hostOf(stack, from), hostOf(stack, to)]; return a && b && runsSomewhere(from) && ((a.by ?? a.id) !== (b.by ?? b.id) || placeOf(stack, from) !== placeOf(stack, to)) ? result.flow[edge.id] ?? 0 : 0 }))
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
  const group = groups(stack, result).find(item => item.main && item.hardware)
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
/** Copies fail together now and then: a bad release, a full disk, the same bug. Reliability models count up to a tenth of all failures. */
const SHARED = 0.1
const together = (fails: number, copies: number) => (copies > 1 ? fails ** copies + SHARED * fails : fails)
/** Hours in a month, and how often a whole city is lost: once in ten years. */
const MONTH_HOURS = 730
export const CITY_LOST_YEARS = 10
/** How long a failure lasts when someone looks at it soon. */
export const REPAIR_HOURS = 2
/** Parts that every answer needs. */
const needed = (stack: Stack, result: Result) => stack.nodes.filter(node => { const role = roleOf(node); const info = result.nodes[node.id]; return info?.arriving > 0 && !info.background && !['users', 'net', 'client', 'cache', 'tool', 'job'].includes(role) && !(role === 'queue' && stack.scenario.reads > 0.5) })
/** Parts that stand at home or in the office and that every answer needs. */
export const atHome = (stack: Stack, result: Result) => needed(stack, result).filter(node => hostOf(stack, node)?.home)
/** The cities that all have to work. */
export const citiesOf = (stack: Stack, result: Result) => [...new Set(needed(stack, result).map(node => placeOf(stack, node) ?? (hostOf(stack, node)?.home ? 'home' : '')).filter(Boolean))]
export function uptime(stack: Stack, result: Result): Uptime {
  const places = groups(stack, result)
  const serversFor = (node: StackNode) => (hostOf(stack, node) ? places.find(group => group.parts.includes(node))?.servers ?? 1 : Infinity)
  const night = conditionOf(stack, 'night')
  // Half of all failures end with a restart. Three of four of the others start at night or at the weekend, and wait for someone.
  const longer = night ? Math.max(1, 0.5 + 0.5 * (0.24 + (0.76 * valueOf(night)) / REPAIR_HOURS)) : 1
  let share = 1
  const single: StackNode[] = []
  for (const node of needed(stack, result)) {
    const role = roleOf(node)
    const free = isServerless(stack, node) || (role === 'proxy' && hostOf(stack, node)?.kind === 'serverless')
    if (isManaged(stack, node) || free) { share *= free ? UPTIME.serverless : lacksStandby(stack, node) ? UPTIME.managedAlone : UPTIME.managed; continue }
    // Copies on the same server fall together.
    const apart = isFile(node) ? 1 : Math.min(node.copies, serversFor(node))
    const one = isFile(node) ? UPTIME.file : role === 'proxy' ? UPTIME.proxy : role === 'queue' ? UPTIME.queue : role === 'server' ? UPTIME.app : UPTIME.data
    share *= 1 - together(Math.min(0.5, (1 - one) * longer), apart)
    if (apart === 1) single.push(node)
  }
  for (const group of places) if (!group.host || group.hardware) share *= 1 - together(1 - UPTIME.server, Math.min(3, group.servers))
  if (atHome(stack, result).length) for (const ref of ['power', 'line']) { const item = conditionOf(stack, ref); if (item) share *= 1 - Math.min(1, uncovered(item) / MONTH_HOURS) }
  const storm = conditionOf(stack, 'storm')
  if (storm) share *= (1 - Math.min(1, valueOf(storm) / (8760 * CITY_LOST_YEARS))) ** Math.max(1, citiesOf(stack, result).length)
  return { share, minutesPerYear: Math.round((1 - share) * 525600), single }
}
export const downtime = (minutes: number) => (minutes < 90 ? `${minutes} minutes` : minutes < 2880 ? `${Math.round(minutes / 60)} hours` : `${Math.round(minutes / 1440)} days`)

// ---------------------------------------------------------------- what people see
export type Rating = 'good' | 'fair' | 'poor'
/** One group of users on one network. */
export interface View { id: string; who: string; on: string; share: number; loadMs: number; tapMs: number; rating: Rating }
export interface Device { id: string; ref: string; name: string; kind: 'page' | 'app'; how: string; share: number; loadMs: number; tapMs: number; kb: number; appMb: number; most: string; rating: Rating; views: View[] }
const STATIC = /^(hugo|jekyll|eleventy|docusaurus|vitepress|mkdocs|astro-starlight|gatsby)/
/** The ways people reach an app: who, over which network, and their part of all traffic. */
function visits(stack: Stack, id: string): Array<{ user: StackNode; net?: StackNode; share: number }> {
  const byId = new Map(stack.nodes.map(node => [node.id, node]))
  const found: Array<{ user: StackNode; net?: StackNode; share: number }> = []
  const users = stack.nodes.filter(node => node.kind === 'users')
  const everybody = sum(users.map(shareOf)) || 1
  const walk = (from: string, user: StackNode, net: StackNode | undefined, share: number): void => {
    const edges = stack.edges.filter(edge => edge.from === from && roleOf(byId.get(edge.to)!) !== 'tool')
    const total = sum(edges.map(edge => edge.calls)) || 1
    for (const edge of edges) {
      const target = byId.get(edge.to)!
      const part = (share * edge.calls) / total
      if (!part) continue
      if (target.id === id) { const same = found.find(item => item.user === user && item.net === net); if (same) same.share += part; else found.push({ user, net, share: part }) }
      else if (['net', 'client', 'proxy'].includes(roleOf(target))) walk(target.id, user, target.kind === 'net' ? target : net, part)
    }
  }
  for (const user of users) walk(user.id, user, undefined, shareOf(user) / everybody)
  return found
}
/** First view on a first visit, for each app and full-stack site, and for each group that uses it. */
export function devices(stack: Stack, result: Result): Device[] {
  const { payloadKb = 12 } = stack.scenario
  const byId = new Map(stack.nodes.map(node => [node.id, node]))
  const reach = reaches(stack)
  const clients = stack.nodes.filter(node => roleOf(node) === 'client' && !/^(rust-bevy|wxt-extension)$/.test(node.ref))
  const full = stack.nodes.filter(node => techById.get(node.ref)?.role === 'fullstack' && !callersOf(stack, node).some(caller => roleOf(caller) === 'client') && result.nodes[node.id]?.arriving)
  const rate = (value: number, [good, poor]: readonly [number, number]): Rating => (value <= good ? 'good' : value <= poor ? 'fair' : 'poor')
  const total = sum([...clients, ...full].map(node => result.nodes[node.id]?.arriving ?? 0)) || 1
  return [...clients, ...full].flatMap(node => {
    const info = result.nodes[node.id]
    const native = nativeApp(node.ref)
    const drawn = full.includes(node)
    const how = native ? 'Installed app' : STATIC.test(node.ref) ? 'Static pages' : drawn ? 'Drawn on the server' : 'Drawn in the browser'
    const weight = pageWeight(node.ref, drawn)
    const kb = native ? 0 : weight.kb + (how === 'Static pages' ? 15 : APP_JS_KB)
    const host = hostOf(stack, node)
    const calls = stack.edges.filter(edge => edge.from === node.id && result.flow[edge.id] > 0)
    const part = (id: string) => (result.flow[id] ?? 0) / Math.max(info?.arriving ?? 0, 1e-12)
    // The app's own time holds the average way to the server; each group has its own.
    const server = info?.arriving ? Math.max(0, info.ms - (drawn ? 0 : sum(calls.map(edge => part(edge.id) * (reach[edge.id] ?? 0))))) : 0
    const way = (user: StackNode | undefined, target: StackNode): number => { const place = placeOf(stack, target); return !user?.place ? 0 : place ? delay(user.place, place) : hostOf(stack, target)?.at === 'edge' ? EDGE_MS : 0 }
    const all = visits(stack, node.id)
    // Machines have no screen to wait for.
    const people = all.filter(item => deviceOf(item.user) !== 'machine')
    if (all.length && !people.length) return []
    const looks = (people.length ? people : [{ user: undefined, net: undefined, share: 1 }]).map(({ user, net, share }: { user?: StackNode; net?: StackNode; share: number }) => {
      const { cpu } = DEVICES[deviceOf(user) ?? netById.get(net?.ref ?? '')?.device ?? (native ? 'phone' : 'laptop')]
      const there = drawn ? way(user, node) : sum(calls.map(edge => part(edge.id) * way(user, byId.get(edge.to)!)))
      const files = native ? there : host?.cdn && user?.place ? EDGE_MS : way(user, node)
      const links: Array<[Pick<Link, 'rtt' | 'mbps'>, number]> = net ? netParts(net.ref, net.mix) : [[native ? PHONE : LAPTOP, 1]]
      const at = { load: 0, page: 0, script: 0, far: 0 }
      for (const [{ rtt, mbps }, portion] of links) {
        const down = (size: number) => (size * 8) / mbps
        const connect = rtt * 3 // look up the name, connect, agree on a key
        const api = info?.arriving ? rtt + server + down(payloadKb) : 0
        const script = down(kb) + kb * cpu
        const page = native ? connect + rtt : connect + rtt + down(PAGE_KB)
        const far = files * 3 + (how === 'Drawn on the server' ? there + (host?.cdn ? files : 0) : files + (how === 'Static pages' ? 0 : there + (native ? 0 : files)))
        at.load += portion * (far + (native ? native.launchMs + connect + api + 70 : page + weight.drawMs + (how === 'Drawn on the server' ? server : how === 'Static pages' ? 40 : 40 + rtt + script + api)))
        at.page += portion * page
        at.script += portion * script
        at.far += portion * far
      }
      const tapMs = native ? 0 : 40 + kb * cpu * 0.6
      const [a, b] = [rate(at.load, native ? LIMITS.launch : LIMITS.load), rate(tapMs, LIMITS.tap)]
      const rating: Rating = a === 'poor' || b === 'poor' ? 'poor' : a === 'fair' || b === 'fair' ? 'fair' : 'good'
      return { ...at, view: { id: `${user?.id ?? ''} ${net?.id ?? ''}`, who: user ? nodeName(user) : '', on: net ? nodeName(net) : '', share, loadMs: at.load, tapMs, rating } }
    })
    const everyone = sum(looks.map(look => look.view.share)) || 1
    const average = (value: (look: (typeof looks)[number]) => number) => sum(looks.map(look => (value(look) * look.view.share) / everyone))
    const loadMs = average(look => look.load)
    const tapMs = average(look => look.view.tapMs)
    const [a, b] = [rate(loadMs, native ? LIMITS.launch : LIMITS.load), rate(tapMs, LIMITS.tap)]
    const reasons: Array<[string, number]> = native ? [['starting the app', native.launchMs], ['network and server', average(look => look.load - look.far) - native.launchMs - 70]] : [['JavaScript', how === 'Drawn in the browser' ? average(look => look.script) : 0], ['the server', how === 'Static pages' ? 0 : server], ['network and page weight', average(look => look.page)]]
    const most = [...reasons, ['the distance to the server', average(look => look.far)] as [string, number]].sort((x, y) => y[1] - x[1])[0][0]
    return [{ id: node.id, ref: node.ref, name: nodeName(node), share: (info?.arriving ?? 0) / total, kind: native ? 'app' : 'page', how, loadMs, tapMs, kb, appMb: native?.appMb ?? 0, most, rating: a === 'poor' || b === 'poor' ? 'poor' : a === 'fair' || b === 'fair' ? 'fair' : 'good', views: looks.map(look => look.view).filter(view => view.who).sort((x, y) => y.share - x.share) } satisfies Device]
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
  // A database that a provider runs is a few clicks and no container of yours.
  const rented = stack.nodes.filter(node => node.kind === 'db' && !serviceOf(node.ref).managed && isManaged(stack, node))
  const others = stack.nodes.filter(node => (node.kind === 'db' || node.kind === 'proxy') && !rented.includes(node))
  const code = (list: StackNode[], first: number, next: number) => sum(list.map((node, i) => effortOf(node.ref).code * (i ? next : first)))
  const containers = sum(others.map(node => serviceOf(node.ref).containers * node.copies)) + sum([...backends, ...jobs].map(node => (isServerless(stack, node) ? 1 : node.copies)))
  const services = backends.length + jobs.length
  const places = groups(stack, result).filter(group => group.host)
  const setup = sum(clients.map(node => (nativeApp(node.ref) ? 4 : 0))) + sum(others.map(node => serviceOf(node.ref).days)) + sum(rented.map(node => findHost(stack, node.host)!.days)) + sum(places.map(group => group.host!.days + (group.hardware ? (group.servers - 1) * 0.5 : 0))) + containers * 0.3 + Math.max(0, places.length - 1) * 2 + Math.max(0, services - 1) * 2.5
  const conditions = stack.nodes.filter(node => node.kind === 'env')
  const extra = sum(conditions.map(node => conditionById.get(node.ref)?.days ?? 0))
  const learning = conditionOf(stack, 'learning')
  const days = (code(backends, 12, 7) + code(clients, 8, 6) + code(jobs, 3, 3) + setup + extra) * team.times * (1 + containers * team.perContainer) * (1 + Math.max(0, services - 1) * team.extra) * (1 + (learning ? valueOf(learning) / 100 : 0))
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
/** Response time with a user on broadband, and capacity. Both have to reach the mark. A slow phone network is not the stack's fault; a distant server is. */
export function grade(stack: Stack, result: Result): Grade {
  const { p95 } = stack.nodes.some(node => node.kind === 'net') ? evaluate(stack, undefined, false) : result
  return GRADES.find(([, ms, rps]) => p95 + LAPTOP.rtt < ms && result.capacity >= rps)?.[0] ?? 'D'
}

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

export interface Advice { text: string; fix?: { label: string; part?: { kind: 'tech' | 'db' | 'proxy'; ref: string }; host?: true; /** Move everything on the main host to this city. */ place?: string; /** Open this part. */ open?: string } }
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
    for (const node of group.hardware ? group.parts : []) if (runsSomewhere(node) && node.cores > group.hardware!.cores) list.push({ text: `${nodeName(node)} has ${node.cores} cores, but one ${group.host!.name} server has ${group.hardware!.cores}. Choose a larger server or use more copies.` })
  }
  list.push(...distances(stack, servers, stores))
  for (const node of servers) if (node.copies > 1 && !isServerless(stack, node) && hostOf(stack, node) && !hostOf(stack, node)!.balances && !callersOf(stack, node).some(caller => roleOf(caller) === 'proxy' || roleOf(caller) === 'server')) list.push({ text: `Nothing shares the traffic between the ${node.copies} copies of ${nodeName(node)}. ${hostOf(stack, node)!.name} has no load balancer built in.`, fix: { label: 'Add Caddy', part: { kind: 'proxy', ref: 'caddy' } } })
  for (const item of functions(stack, result)) {
    if (item.coldMs > 500) list.push({ text: `${nodeName(item.node)} needs about ${(item.coldMs / 1000).toFixed(1)} s to start on ${hostOf(stack, item.node)!.name} after a quiet time. Someone waits for that.` })
    if (item.memoryMb > item.limitMb) list.push({ text: `${nodeName(item.node)} needs about ${item.memoryMb} MB, and ${hostOf(stack, item.node)!.name} gives ${item.limitMb} MB.` })
  }
  if (reads >= 0.9 && stores.length && !of('cache').length) list.push({ text: 'Almost everything is a read and there is no cache, so each one goes to the database.', fix: { label: 'Add Valkey', part: { kind: 'db', ref: 'valkey' } } })
  if (reads <= 0.4 && stores.length && !of('queue').length) list.push({ text: 'Most requests write. A queue takes bursts, so users do not wait for the database.', fix: { label: 'Add NATS', part: { kind: 'db', ref: 'nats' } } })
  if (distance === 'regions' && stores.length) list.push({ text: 'Your parts are in different regions, which adds about 40 ms to every call between them. Keep the database next to the app.' })
  const cache = of('cache')[0]
  if (cache) { const without = evaluate({ ...stack, nodes: stack.nodes.map(node => (node.id === cache.id ? { ...node, hit: 0 } : node)) }); for (const node of stores) if ((without.nodes[node.id]?.load ?? 0) >= 1 && result.nodes[node.id].load < 1) list.push({ text: `If ${nodeName(cache)} is empty or down, the reads alone fill up ${nodeName(node)} (${percent(without.nodes[node.id].load)} busy).` }) }
  const services = servers.length + of('job').length
  if (services > 3 && !stack.nodes.some(node => node.ref === 'otel-lgtm')) list.push({ text: `With ${services} services you need to see where a request goes.`, fix: { label: 'Add Grafana', part: { kind: 'db', ref: 'otel-lgtm' } } })
  if (services > 2 && team === 'solo') list.push({ text: `${services} services are a lot for one person. One well-organised app ships faster.` })
  if (stores.length > 1 && servers.length === 1) list.push({ text: `${stores.length} databases mean ${stores.length} backups, upgrades and things to learn. Check that you need each of them.` })
  if (of('client').some(node => nativeApp(node.ref) && techById.get(node.ref)?.requires?.length !== 0 && /flutter|react-native|swiftui|android|ionic|capacitor/.test(node.ref))) list.push({ text: 'Old versions of a mobile app stay installed for months. Give the API a version, such as /v1, and keep it working.' })
  // Two parts with the same name can need the same advice.
  return list.filter((item, i) => list.findIndex(other => other.text === item.text) === i)
}

/** What the map says: users far from the servers, and servers far from their data. */
function distances(stack: Stack, servers: StackNode[], stores: StackNode[]): Advice[] {
  const list: Advice[] = []
  const users = audienceOf(stack)
  const { place } = stack.scenario
  const host = findHost(stack, stack.scenario.host)
  if (host && place && !users.length) { const node = stack.nodes.find(item => item.kind === 'users'); list.push({ text: `Everything runs in ${cityOf(place)}. Say where your users are, and the way there counts too.`, fix: node && { label: 'Set it', open: node.id } }) }
  if (host && place && users.length) {
    const now = away(users, place)
    const best = placesFor(host, users)[0]
    if (host.at !== 'any' && best?.ms !== undefined && now - best.ms >= 25) list.push({ text: `Your users are ${Math.round(now)} ms away from ${cityOf(place)}. ${host.name} also has ${cityOf(best.id)}, ${best.ms < 1 ? 'right where they are' : `${Math.round(best.ms)} ms away`}.`, fix: { label: `Move to ${cityOf(best.id)}`, place: best.id } })
    else if (now > 150) list.push({ text: `Each round trip to ${cityOf(place)} takes your users ${Math.round(now)} ms, and a first visit needs several. ${host.at === 'any' ? 'A server closer to them helps more than a faster one.' : `${host.name} has nothing closer, so look at another host.`}` })
  }
  for (const store of stores) for (const caller of servers) {
    const edge = stack.edges.find(item => item.from === caller.id && item.to === store.id)
    const ms = edge ? hopMs(stack, caller, store) : 0
    if (edge && placeOf(stack, store) && ms >= 20) list.push({ text: `Each query from ${nodeName(caller)} to ${nodeName(store)} travels ${Math.round(ms)} ms${edge.calls > 1 ? `, ${edge.calls} times for one request` : ''}. ${hostOf(stack, caller)?.at === 'edge' ? 'Code close to the users is far from the data.' : 'Keep the two in the same city.'}` })
  }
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
  const main = stack.scenario.place
  if (main) for (const [from] of audienceOf(stack).slice(0, 3)) if (from !== main) list.push({ name: `${cityOf(from)} to ${cityOf(main)}`, how: isMeasured(from, main) ? 'There and back, as Microsoft measures it between its data centres' : 'There and back, worked out from the distance and measured routes', value: `${n(delay(from, main))} ms` })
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

