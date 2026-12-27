/**
 * What takes a stack and gives one back. No state, no storage and no browser,
 * so Pocket, the desktop app and the CLI change a stack the same way.
 */
import { DEVICES, MAX_GROUPS, conditionById, groupById, netById } from './data/environment'
import { closest, offers, type Audience, type Hardware, type OwnServer } from './data/hosts'
import { WORLD, isPlace, placeOfClock } from './data/places'
import { DISTANCES, TEAMS, serviceOf } from './data/planning'
import { APIS, FORMATS, HTTPS, LIVES } from './data/protocols'
import { serviceById } from './data/services'
import { DEFAULT_TRAFFIC, MAX_RPS, busiestRps, crowds, dbById, findHost, linkProblem, nodeName, peakRps, proxyById, roleOf, techById, trafficOf, type NodeKind, type Scenario, type Stack, type Traffic, type StackNode } from './engine'

export const NODE_W = 148
export const NODE_H = 56
export const MAX_PARTS = 40
export const MAX_SERVERS = 12
export const newId = () => Math.random().toString(36).slice(2, 9)
/** The users start in the city of this device's clock. */
export const emptyStack = (home = placeOfClock()): Stack => ({ nodes: [{ id: 'users', kind: 'users', ref: '', x: 0, y: 0, copies: 1, cores: 1, ...(home ? { place: home } : {}) }], edges: [], scenario: { rps: peakRps(DEFAULT_TRAFFIC), reads: 0.8, weight: 5, traffic: DEFAULT_TRAFFIC } })

const num = (input: unknown, low: number, high: number, fallback: number) => (typeof input === 'number' && Number.isFinite(input) ? Math.min(high, Math.max(low, input)) : fallback)
const text = (input: unknown, length: number) => (typeof input === 'string' ? input.trim().slice(0, length) : '')
const checkHardware = (w: any): Hardware => ({ cores: Math.round(num(w?.cores, 1, 512, 2)), ghz: num(w?.ghz, 0.5, 8, 3), ipc: num(w?.ipc, 0.2, 4, 1), smt: w?.smt === true, ramGb: num(w?.ramGb, 0.25, 8192, 4), cost: num(w?.cost, 0, 1e6, 12) })
/** Until version 5.1 there was one server of your own, in the list of hosts. */
const OLD_OWN = 'own'
const oldOwn = (hardware: unknown): OwnServer => ({ id: 'my-own', name: 'My own server', home: true, hardware: hardware && typeof hardware === 'object' ? checkHardware(hardware) : { cores: 8, ghz: 3.5, ipc: 1.3, smt: true, ramGb: 64, cost: 15 } })
/** Each field falls back by itself, so a stack saved by an older version keeps working. */
function checkScenario(raw: any, nodes: any[]): Scenario {
  const s: Scenario = { rps: num(raw?.rps, 1, MAX_RPS, 100), reads: num(raw?.reads, 0, 1, 0.8), weight: num(raw?.weight, 1, 50, 5) }
  const t = raw?.traffic
  if (t && typeof t === 'object') {
    s.traffic = { by: t.by === 'rps' ? 'rps' : 'users', daily: num(t.daily, 1, 1e9, DEFAULT_TRAFFIC.daily), actions: num(t.actions, 0.1, 10000, DEFAULT_TRAFFIC.actions), requests: num(t.requests, 0.1, 1000, DEFAULT_TRAFFIC.requests), peak: num(t.peak, 1, 100, DEFAULT_TRAFFIC.peak) }
    if (s.traffic.by === 'users') s.rps = peakRps(s.traffic)
  }
  if (raw?.distance in DISTANCES) s.distance = raw.distance
  if (raw?.team in TEAMS) s.team = raw.team
  if (raw?.payloadKb !== undefined) s.payloadKb = num(raw.payloadKb, 0.1, 100000, 12)
  const mine: OwnServer[] = Array.isArray(raw?.mine) ? raw.mine.filter((item: any) => /^my-[\w-]{1,20}$/.test(item?.id)).slice(0, MAX_SERVERS).map((item: any) => ({ id: item.id, name: text(item.name, 40) || 'My server', home: item.home === true, hardware: checkHardware(item.hardware) })) : []
  if (raw?.host === OLD_OWN || nodes.some(node => node?.host === OLD_OWN)) mine.push(oldOwn(raw?.host === OLD_OWN ? raw.hardware : undefined))
  if (mine.length) s.mine = mine
  const host = findHost({ nodes: [], edges: [], scenario: s }, raw?.host === OLD_OWN ? 'my-own' : raw?.host)
  if (host && host.kind !== 'managed') s.host = host.id
  if (s.host && offers(host!, raw.place)) s.place = raw.place
  if (raw?.servers !== undefined) s.servers = Math.round(num(raw.servers, 1, 1000, 1))
  if (s.host && host!.kind !== 'custom' && raw.hardware && typeof raw.hardware === 'object') s.hardware = checkHardware(raw.hardware)
  const g = raw?.goals
  if (g && typeof g === 'object') s.goals = { ...(g.cost > 0 ? { cost: num(g.cost, 1, 1e7, 50) } : {}), ...(g.p95 > 0 ? { p95: num(g.p95, 1, 60000, 300) } : {}), ...(g.p99 > 0 ? { p99: num(g.p99, 1, 60000, 800) } : {}), ...(g.weeks > 0 ? { weeks: num(g.weeks, 1, 520, 8) } : {}) }
  return s
}
/** The least and the most of what one person does in a day. */
export const HABITS = { actions: [0, 100000], requests: [0.1, 1000], minutes: [1, 1440], updates: [0.01, 6000], every: [0.5, 3600], kb: [0.01, 100000] } as const satisfies Partial<Record<keyof StackNode, readonly [number, number]>>
/** What only users, networks or conditions have. */
function checkAround(node: any): Partial<StackNode> {
  if (node.kind === 'users') return {
    ...(isPlace(node.place) ? { place: node.place } : {}), ...(node.share !== undefined ? { share: num(node.share, 1e-6, 1e9, 1) } : {}), ...(node.device in DEVICES ? { device: node.device } : {}),
    ...(node.api in APIS ? { api: node.api } : {}), ...(node.live in LIVES ? { live: node.live } : {}), ...(node.format in FORMATS ? { format: node.format } : {}), ...(node.http in HTTPS ? { http: node.http } : {}),
    ...Object.fromEntries(Object.entries(HABITS).filter(([key]) => node[key] !== undefined).map(([key, [low, high]]) => [key, num(node[key], low, high, low)]))
  }
  if (node.kind === 'net') { const mix = node.ref === 'mix' && node.mix && typeof node.mix === 'object' ? Object.fromEntries(Object.entries(node.mix).filter(([id]) => id !== 'mix' && netById.has(id)).map(([id, part]) => [id, num(part, 0, 100, 0)])) : undefined; return mix ? { mix } : {} }
  const field = conditionById.get(node.ref)?.field
  return { ...(field && node.value !== undefined ? { value: num(node.value, field.min, field.max, field.value) } : {}), ...(node.cover !== undefined ? { cover: num(node.cover, 0, 100, 0) } : {}) }
}
/** Rejects anything that is not a stack this version understands, such as data from a newer one. */
export function check(value: any, maxParts = MAX_PARTS): Stack | null {
  if (!value || !Array.isArray(value.nodes) || !Array.isArray(value.edges)) return null
  const known = (node: any) => node?.kind === 'users' || (node?.kind === 'tech' && techById.has(node.ref)) || (node?.kind === 'db' && dbById.has(node.ref)) || (node?.kind === 'proxy' && proxyById.has(node.ref)) || (node?.kind === 'net' && netById.has(node.ref)) || (node?.kind === 'env' && conditionById.has(node.ref)) || (node?.kind === 'svc' && serviceById.has(node.ref))
  const scenario = checkScenario(value.scenario, value.nodes)
  const where = (node: any): Partial<StackNode> => {
    const city = isPlace(node.place) && node.place !== WORLD ? { place: node.place } : {}
    if (node.kind === 'svc') return { ...city, ...(node.value !== undefined ? { value: num(node.value, 0, 1e9, 50) } : {}) }
    if (node.kind === 'db' && serviceOf(node.ref).managed) return city
    const host = findHost({ nodes: [], edges: [], scenario }, node.host === OLD_OWN ? 'my-own' : node.host)
    return !host || (host.runs && !host.runs.includes(node.ref)) ? {} : { host: host.id, ...(offers(host, node.place) ? { place: node.place } : {}) }
  }
  const nodes: StackNode[] = value.nodes.filter(known).slice(0, maxParts + 1).map((node: any) => ({
    id: String(node.id), kind: node.kind, ref: String((node.kind === 'users' ? groupById.has(node.ref) && node.ref : node.ref) || ''), x: num(node.x, -5000, 5000, 0), y: num(node.y, -5000, 5000, 0), copies: Math.round(num(node.copies, 1, 1024, 1)), cores: Math.round(num(node.cores, 1, 256, 1)),
    ...(node.work !== undefined ? { work: num(node.work, 0, 60000, 1) } : {}), ...(node.hit !== undefined ? { hit: num(node.hit, 0, 0.99, 0.8) } : {}), ...(node.perCore ? { perCore: num(node.perCore, 0.1, 1e7, 5000) } : {}), ...(node.slots ? { slots: num(node.slots, 1, 1e6, 10) } : {}), ...(text(node.name, 40) ? { name: text(node.name, 40) } : {}), ...(['users', 'net', 'env'].includes(node.kind) ? checkAround(node) : where(node))
  }))
  if (!nodes.some(node => node.kind === 'users')) return null
  const stack: Stack = { nodes, edges: [], scenario }
  for (const edge of value.edges) if (edge && !linkProblem(stack, edge.from, edge.to)) stack.edges.push({ id: newId(), from: edge.from, to: edge.to, calls: num(edge.calls, 0, 100, 1) })
  // The network used to be one setting for everybody. Now it is a part between the users and the rest.
  const network = value.scenario?.network
  return settle(netById.has(network) && network !== 'mix' && !nodes.some(node => node.kind === 'net') ? withNetwork(stack, network) : stack)
}
/** Counted by people, the requests a second always follow from what the groups do. */
export function settle(stack: Stack): Stack {
  if (stack.scenario.traffic?.by !== 'users') return stack
  const rps = busiestRps(stack)
  return rps === stack.scenario.rps ? stack : { ...stack, scenario: { ...stack.scenario, rps } }
}
function withNetwork(stack: Stack, ref: string): Stack {
  const users = stack.nodes.find(node => node.kind === 'users')!
  const id = newId()
  const step = NODE_H + 58
  return { ...stack, nodes: [...stack.nodes.map(node => (node.id === users.id || node.y < users.y ? node : { ...node, y: node.y + step })), { id, kind: 'net', ref, x: users.x, y: users.y + step, copies: 1, cores: 1 }], edges: [{ id: newId(), from: users.id, to: id, calls: 1 }, ...stack.edges.map(edge => (edge.from === users.id ? { ...edge, from: id } : edge))] }
}

/** Nothing is left to clear: only the usual users, as they were at the start. */
export function isClear(stack: Stack): boolean {
  const start = emptyStack()
  const plain = ({ nodes, edges, scenario: { mine, ...rest } }: Stack) => JSON.stringify([nodes.map(node => ({ ...node, id: '', x: 0, y: 0 })), edges.length, rest])
  return stack.nodes.length === 1 && plain(stack) === plain(start)
}
export const withNode = (stack: Stack, id: string, patch: Partial<StackNode>): Stack => ({ ...stack, nodes: stack.nodes.map(node => (node.id === id ? { ...node, ...patch } : node)) })

/** What each group brings: people in a day, or requests a second. */
export const bring = (stack: Stack, by: Traffic['by']) => new Map(crowds(stack).map(crowd => [crowd.node.id, by === 'users' ? crowd.daily : crowd.load.calls]))
export const amountOf = (stack: Stack, id: string) => bring(stack, trafficOf(stack).by).get(id) ?? 0
export function withAmounts(stack: Stack, amounts: Map<string, number>, round = (value: number) => value): Stack {
  const total = round([...amounts.values()].reduce((sum, value) => sum + value, 0))
  const traffic = trafficOf(stack)
  const nodes = stack.nodes.map(node => (amounts.has(node.id) ? { ...node, share: Math.max(1e-6, amounts.get(node.id)!) } : node))
  return { ...stack, nodes, scenario: { ...stack.scenario, ...(traffic.by === 'users' ? { traffic: { ...traffic, daily: Math.min(1e9, Math.max(1, total)) } } : { rps: Math.min(MAX_RPS, Math.max(1, total)) }) } }
}
/** Only this group changes; the others bring what they brought before. */
export function withAmount(stack: Stack, id: string, value: number): Stack { const amounts = bring(stack, trafficOf(stack).by); amounts.set(id, value); return withAmounts(stack, amounts) }
/** Counts in people or in requests from now on. The traffic itself stays the same. `null` when it already does. */
export function countedBy(stack: Stack, by: Traffic['by']): Stack | null {
  if (stack.scenario.traffic?.by === by) return null
  const amounts = bring(stack, by)
  return withAmounts({ ...stack, scenario: { ...stack.scenario, traffic: { ...trafficOf(stack), by } } }, amounts, value => (by === 'users' ? +value.toPrecision(2) : Math.round(value)))
}
/** Changes a group. Another way to talk keeps the people, so the number of requests follows from it. */
export function withUser(stack: Stack, id: string, patch: Partial<StackNode>): Stack {
  const next = withNode(stack, id, patch)
  if (trafficOf(stack).by === 'users' || !('api' in patch || 'live' in patch)) return next
  const people = bring(stack, 'users')
  const daily = [...people.values()].reduce((sum, value) => sum + value, 0)
  const counted: Stack = { ...next, nodes: next.nodes.map(node => (people.has(node.id) ? { ...node, share: Math.max(1e-6, people.get(node.id)!) } : node)), scenario: { ...next.scenario, traffic: { ...trafficOf(stack), by: 'users', daily } } }
  return withAmounts(next, bring(counted, 'rps'))
}
/** Takes a part away with its links. Users who leave take their traffic with them. */
export function withoutNode(stack: Stack, id: string): Stack {
  const next: Stack = { ...stack, nodes: stack.nodes.filter(node => node.id !== id), edges: stack.edges.filter(edge => edge.from !== id && edge.to !== id) }
  if (stack.nodes.find(node => node.id === id)?.kind !== 'users') return next
  const amounts = bring(stack, trafficOf(stack).by)
  amounts.delete(id)
  return withAmounts(next, amounts)
}

/** Stays in the same city when the host has it, otherwise the one closest to the users. */
export const cityFor = (stack: Stack, id: string | undefined, before: string | undefined, near: Audience) => { const host = findHost(stack, id); return !host || host.at === 'edge' ? undefined : offers(host, before) ? before : closest(host, near) }

export const linked = (stack: Stack, from: string, to: string, calls = 1): Stack => (linkProblem(stack, from, to) ? stack : { ...stack, edges: [...stack.edges, { id: newId(), from, to, calls }] })
/** Only some requests send an e-mail or take a payment. A worker does it with every job. */
export function usual(stack: Stack, from: string, to: string): number {
  const [caller, target] = [from, to].map(id => stack.nodes.find(node => node.id === id))
  return caller && target?.kind === 'svc' && roleOf(target) === 'api' && roleOf(caller) === 'server' ? (serviceById.get(target.ref)?.uses ?? 1000) / 1000 : 1
}
/** Links in the direction that makes sense, so it does not matter which part you start from. A string says why it cannot. */
export function linkEither(stack: Stack, from: string, to: string): Stack | string {
  const problem = linkProblem(stack, from, to)
  if (!problem) return linked(stack, from, to, usual(stack, from, to))
  if (!linkProblem(stack, to, from)) return linked(stack, to, from, usual(stack, to, from))
  return problem
}
export const canLink = (stack: Stack, from: string, to: string) => !linkProblem(stack, from, to) || !linkProblem(stack, to, from)

/** Where the rest of the stack is reached from: the networks in use, and the users that are on none. */
export function doors(stack: Stack): StackNode[] {
  const byId = new Map(stack.nodes.map(node => [node.id, node]))
  const out = (id: string) => stack.edges.filter(edge => edge.from === id).map(edge => byId.get(edge.to)!)
  return stack.nodes.filter(node => (node.kind === 'net' ? stack.edges.some(edge => edge.to === node.id) : node.kind === 'users' && (!out(node.id).length || out(node.id).some(item => item.kind !== 'net'))))
}
/** How far from the users a part stands that passes requests on, or that they lead to. */
const depthOf = (node: StackNode) => { const role = roleOf(node); return role === 'users' ? 0 : role === 'net' ? 1 : role === 'client' ? 2 : role === 'cdn' ? 3 : role === 'proxy' ? (node.kind === 'svc' ? 4 : 5) : role === 'server' ? 6 : Infinity }
/** Wires a new part to the place it usually has. */
export function autoLink(stack: Stack, id: string): Stack {
  const node = stack.nodes.find(item => item.id === id)!
  const role = roleOf(node)
  const byId = new Map(stack.nodes.map(item => [item.id, item]))
  const last = (...roles: string[]) => [...stack.nodes].reverse().find(item => item.id !== id && roles.includes(roleOf(item)))
  if (role === 'env') return stack
  const front = doors(stack).filter(item => item.id !== id)
  if (role === 'users') {
    // Another group uses the same apps, on a network of its own.
    let next = stack
    for (const target of new Set(stack.edges.filter(edge => front.some(item => item.id === edge.from)).map(edge => edge.to))) if (byId.get(target)!.kind !== 'net') next = linked(next, id, target)
    return next
  }
  if (role === 'net') {
    // Groups without a network come in over this one. When all have one, some of them now use this one too.
    const groups = front.filter(item => item.kind === 'users')
    const before = groups.length ? groups : front
    const taken = stack.edges.filter(edge => before.some(item => item.id === edge.from) && byId.get(edge.to)!.kind !== 'net')
    let next: Stack = groups.length ? { ...stack, edges: stack.edges.filter(edge => !taken.includes(edge)) } : stack
    for (const item of groups.length ? groups : stack.nodes.filter(item => item.kind === 'users')) next = linked(next, item.id, id)
    for (const edge of taken) next = linked(next, id, edge.to)
    return next
  }
  if (role === 'client') {
    // Step in between the users and what they called directly.
    const taken = stack.edges.filter(edge => front.some(item => item.id === edge.from) && ['server', 'proxy', 'cdn'].includes(roleOf(byId.get(edge.to)!)))
    const other = stack.nodes.find(item => item.id !== id && roleOf(item) === 'client')
    let next: Stack = { ...stack, edges: stack.edges.filter(edge => !taken.includes(edge)) }
    for (const item of front) next = linked(next, item.id, id)
    for (const edge of taken) next = linked(next, id, edge.to)
    if (other) for (const edge of stack.edges.filter(item => item.from === other.id)) next = linked(next, id, edge.to)
    return next
  }
  if (role === 'cdn' || role === 'proxy') {
    // Step in between everything before it and everything behind it: users, apps, CDN, load balancer, proxy, servers.
    const mine = depthOf(node)
    const taken = stack.edges.filter(edge => depthOf(byId.get(edge.from)!) < mine && depthOf(byId.get(edge.to)!) > mine && depthOf(byId.get(edge.to)!) < Infinity)
    const clients = stack.nodes.filter(item => roleOf(item) === 'client')
    const idle = (clients.length ? clients : front).filter(item => !stack.edges.some(edge => edge.from === item.id))
    let next: Stack = { ...stack, edges: stack.edges.filter(edge => !taken.includes(edge)) }
    for (const from of new Set([...taken.map(edge => edge.from), ...idle.map(item => item.id)])) next = linked(next, from, id)
    for (const to of new Set(taken.map(edge => edge.to))) next = linked(next, id, to)
    return next
  }
  if (role === 'server') {
    const doorsTo = stack.nodes.filter(item => item.id !== id && depthOf(item) > 1 && depthOf(item) < 6)
    const caller = [...doorsTo].reverse().sort((a, b) => depthOf(b) - depthOf(a))[0]
    let next = stack
    for (const item of caller ? [caller] : front) next = linked(next, item.id, id)
    return next
  }
  if (node.kind === 'svc') {
    const service = serviceById.get(node.ref)!
    // A name server and a firewall belong to the way in, everything else to the app that calls it.
    const caller = service.group === 'edge' ? stack.nodes.find(item => item.kind === 'users') : (service.group === 'message' && last('job')) || last('server') || last('job')
    return caller ? linked(stack, caller.id, id, usual(stack, caller.id, id)) : stack
  }
  const caller = role === 'job' ? last('queue') || last('server') : last('server')
  return caller ? linked(stack, caller.id, id) : stack
}

/** Rows from the users down; each row is centred. Conditions stand above the users. `across` is how many parts fit side by side. */
export function arrange(stack: Stack, across = 3): Stack {
  const conditions = stack.nodes.filter(node => node.kind === 'env')
  const depth = new Map<string, number>()
  const visit = (id: string, at: number) => { if ((depth.get(id) ?? -1) >= at) return; depth.set(id, at); for (const edge of stack.edges) if (edge.from === id) visit(edge.to, at + 1) }
  for (const node of stack.nodes) if (!stack.edges.some(edge => edge.to === node.id)) visit(node.id, node.kind === 'users' ? 0 : 1)
  const rows: StackNode[][] = []
  for (const node of stack.nodes) if (node.kind !== 'env') (rows[depth.get(node.id) ?? 1] ??= []).push(node)
  let y = 0
  const place = new Map<string, { x: number; y: number }>()
  const lines = Math.ceil(conditions.length / across)
  conditions.forEach((node, i) => { const line = Math.floor(i / across); const width = Math.min(across, conditions.length - line * across); place.set(node.id, { x: ((i % across) - (width - 1) / 2) * (NODE_W + 20), y: (line - lines) * (NODE_H + 18) - 12 }) })
  for (const row of rows) {
    if (!row) continue
    const parent = (node: StackNode) => { const xs = stack.edges.filter(edge => edge.to === node.id).map(edge => place.get(edge.from)?.x ?? 0); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0 }
    row.sort((a, b) => parent(a) - parent(b))
    // A phone shows three side by side; a wider screen can pass more.
    for (let i = 0; i < row.length; i += across) {
      const line = row.slice(i, i + across)
      line.forEach((node, n) => place.set(node.id, { x: (n - (line.length - 1) / 2) * (NODE_W + 20), y }))
      y += NODE_H + 58
    }
  }
  return { ...stack, nodes: stack.nodes.map(node => ({ ...node, ...place.get(node.id)! })) }
}

/** Puts a group on a network of its own, changes it, or takes it away. */
export function withNet(stack: Stack, user: string, ref: string | undefined): Stack {
  const kindOf = new Map(stack.nodes.map(node => [node.id, node.kind]))
  const mine = stack.edges.filter(edge => edge.from === user && kindOf.get(edge.to) === 'net').map(edge => edge.to)
  const alone = mine.length === 1 && !stack.edges.some(edge => edge.to === mine[0] && edge.from !== user)
  if (ref && alone) return withNode(stack, mine[0], { ref, mix: undefined, name: undefined })
  const targets = stack.edges.filter(edge => mine.includes(edge.from) || (edge.from === user && !mine.includes(edge.to)))
  let next: Stack = { ...stack, edges: stack.edges.filter(edge => edge.from !== user) }
  const gone = new Set(mine.filter(id => !next.edges.some(edge => edge.to === id)))
  next = { ...next, nodes: next.nodes.filter(node => !gone.has(node.id)), edges: next.edges.filter(edge => !gone.has(edge.from)) }
  const start = ref ? newId() : user
  if (ref) next = linked({ ...next, nodes: [...next.nodes, { id: start, kind: 'net', ref, x: 0, y: 0, copies: 1, cores: 1 }] }, user, start)
  for (const edge of targets) next = linked(next, start, edge.to, edge.calls)
  return arrange(next)
}
/** The networks that a group is on. */
export const netsOf = (stack: Stack, user: string) => stack.edges.filter(edge => edge.from === user).map(edge => stack.nodes.find(node => node.id === edge.to)!).filter(node => node.kind === 'net')

export interface Part { kind: NodeKind; ref: string }
export const partDefaults = (part: Part): Partial<StackNode> => { const role = roleOf(part); return role === 'store' ? { cores: 2 } : role === 'cache' ? { hit: 0.8 } : {} }
/** A new group is where the first one is, unless it is far away by nature. */
const homeOf = (stack: Stack, part: Part): Partial<StackNode> => { const place = part.kind === 'users' ? groupById.get(part.ref)?.place ?? stack.nodes.find(node => node.kind === 'users' && node.place && node.place !== WORLD)?.place : undefined; return place ? { place } : {} }
/**
 * Adds a part. `at` places it by hand; `onto` links it to the part it was dropped on.
 * Gives the new stack and the part's id, only the id when the stack already has it, or why it cannot.
 */
export function addPart(stack: Stack, part: Part, at?: { x: number; y: number }, onto?: string, maxParts = MAX_PARTS): { stack?: Stack; id?: string; problem?: string } {
  if (stack.nodes.length > maxParts) return { problem: `A stack can have ${maxParts} parts here.` }
  const same = part.kind === 'env' && stack.nodes.find(node => node.kind === 'env' && node.ref === part.ref)
  if (same) return { id: same.id }
  if (part.kind === 'users' && stack.nodes.filter(node => node.kind === 'users').length >= MAX_GROUPS) return { problem: `${MAX_GROUPS} groups of users is the most.` }
  const node: StackNode = { id: newId(), kind: part.kind, ref: part.ref, x: at?.x ?? 0, y: at?.y ?? 0, copies: 1, cores: 1, ...partDefaults(part), ...homeOf(stack, part) }
  let next: Stack = { ...stack, nodes: [...stack.nodes, node] }
  if (part.kind === 'users') {
    // The groups that are here keep their people. A new one starts with a part of what the first one brings.
    const amounts = bring(stack, trafficOf(stack).by)
    const main = [...amounts.values()][0] ?? 1000
    amounts.set(node.id, +(main * (part.ref ? groupById.get(part.ref)?.share ?? 1 : 0.2)).toPrecision(2))
    next = withAmounts(next, amounts)
  }
  if (onto) next = !linkProblem(next, onto, node.id) ? linked(next, onto, node.id) : !linkProblem(next, node.id, onto) ? linked(next, node.id, onto) : autoLink(next, node.id)
  else next = autoLink(next, node.id)
  return { stack: at ? next : arrange(next), id: node.id }
}

export const AROUND = new Set<NodeKind>(['users', 'net', 'env'])
/** Real parts, without the users and what is around them. */
export const partCount = (stack: Stack) => stack.nodes.filter(node => !AROUND.has(node.kind)).length
export const suggestName = (stack: Stack) => stack.nodes.filter(node => ['server', 'store'].includes(roleOf(node))).slice(0, 2).map(node => nodeName(node).replace(/ \(.*/, '')).join(' + ') || 'My stack'
