/**
 * One request step by step: finding the address, the way there, the line in front of a busy app, the database, and the
 * screen at the end. The steps up to the answer add up to its average time. Pure functions, no UI.
 */
import { DEVICES, netById, netParts } from './data/environment'
import { EDGE_MS } from './data/hosts'
import { cityOf } from './data/places'
import { APP_JS_KB, LAPTOP, PAGE_KB, PHONE, nativeApp, pageWeight, type Link } from './data/planning'
import { APIS, LIVES, type ApiId, type LiveId } from './data/protocols'
import { crowds, deviceOf, evaluate, habitsOf, holderOf, hostOf, isNear, isWay, order, placeOf, roleOf, shortName, techById, wayTo, type Call, type Crowd, type Result, type Stack, type StackNode } from './engine'
import { either, measure, slowest, sure, then, type Part, type Percentiles } from './spread'

export type StepId = 'launch' | 'dns' | 'tcp' | 'tls' | 'page' | 'script' | 'run' | 'net' | 'travel' | 'edge' | 'proxy' | 'line' | 'cold' | 'runtime' | 'query' | 'code' | 'cache' | 'db' | 'broker' | 'service' | 'inside' | 'pack' | 'down' | 'parse' | 'draw'
export type Phase = 'connect' | 'load' | 'way' | 'stack' | 'screen'
/** In the order they happen. The two that belong to a loaded page come before the request that fills it. */
export const STEPS: Array<[StepId, string, Phase]> = [
  ['launch', 'Starting the app', 'connect'], ['dns', 'DNS lookup', 'connect'], ['tcp', 'TCP connection', 'connect'], ['tls', 'TLS handshake', 'connect'],
  ['page', 'Page, styles and pictures', 'load'], ['script', 'JavaScript download', 'load'], ['run', 'Running the JavaScript', 'load'],
  ['net', 'The users’ network', 'way'], ['travel', 'Distance, there and back', 'way'], ['edge', 'Edge / CDN', 'way'],
  ['proxy', 'Proxy and load balancer', 'stack'], ['line', 'Waiting in line', 'stack'], ['cold', 'Cold start', 'stack'], ['runtime', 'App runtime', 'stack'], ['query', 'Reading the GraphQL query', 'stack'], ['code', 'Your own code', 'stack'],
  ['cache', 'Cache check', 'stack'], ['db', 'Database', 'stack'], ['broker', 'Queue or broker', 'stack'], ['service', 'Other services', 'stack'], ['inside', 'Between the parts', 'stack'], ['pack', 'Serialization', 'stack'],
  ['down', 'Download', 'way'], ['parse', 'Reading the answer', 'screen'], ['draw', 'App screen render', 'screen']
]
export const PHASES: Record<Phase, string> = { connect: 'Connecting', load: 'Loading the page', way: 'On the way', stack: 'In your stack', screen: 'On the screen' }
export interface Step { id: StepId; name: string; phase: Phase; ms: number; /** What takes this time, the longest first. */ who: string[] }
/** Time and names, while a journey is added up. */
type Tally = Map<StepId, { ms: number; who: Map<string, number> }>
const put = (tally: Tally, id: StepId, ms: number, who = '') => { const item = tally.get(id) ?? { ms: 0, who: new Map<string, number>() }; item.ms += ms; if (who) item.who.set(who, (item.who.get(who) ?? 0) + ms); tally.set(id, item) }
const blend = (into: Tally, from: Tally, share: number) => { for (const [id, { ms, who }] of from) { put(into, id, ms * share); for (const [name, part] of who) { const item = into.get(id)!; item.who.set(name, (item.who.get(name) ?? 0) + part * share) } } }

/** Asking a name server that has to ask further, and one that a DNS provider keeps close to every user. */
const DNS_MS = 14
const FAST_DNS_MS = 3
/** The device reads 1 KB of an answer, on a mid-range phone. */
const PARSE_MS = 0.012
const speedOfDevice = (crowd: Crowd | undefined, net: StackNode | undefined, native: boolean) => DEVICES[deviceOf(crowd?.node) ?? netById.get(net?.ref ?? '')?.device ?? (native ? 'phone' : 'laptop')].cpu
const isMachine = (crowd: Crowd | undefined) => deviceOf(crowd?.node) === 'machine'
const STATIC = /^(hugo|jekyll|eleventy|docusaurus|vitepress|mkdocs|astro-starlight|gatsby)/

/** From where the request starts to the last byte of the answer. */
function request(stack: Stack, result: Result, crowd: Crowd, start: string): Tally {
  const tally: Tally = new Map()
  const byId = new Map(stack.nodes.map(node => [node.id, node]))
  const mine = new Map([[start, 1]]) // as this group asks
  const plain = new Map<string, number>() // as one part asks another
  const more = (map: Map<string, number>, id: string, times: number) => map.set(id, (map.get(id) ?? 0) + times)
  const { place } = crowd.node
  const { call } = crowd
  for (const node of order(stack)) {
    const [w, n] = [mine.get(node.id) ?? 0, plain.get(node.id) ?? 0]
    const both = w + n
    if (!both) continue
    const info = result.nodes[node.id]
    const { frame, work, pack, line, cold, down } = info.inside
    const name = shortName(node)
    const role = info.role
    // The short way to a CDN belongs to the CDN.
    const travel = (to: StackNode, times: number) => put(tally, roleOf(to) === 'cdn' ? 'edge' : 'travel', times * wayTo(stack, place, to), roleOf(to) === 'cdn' ? shortName(to) : cityOf(placeOf(stack, to)))
    if (role === 'users' || role === 'net' || role === 'client') {
      if (role === 'net') for (const [net, share] of netParts(node.ref, node.mix)) { put(tally, 'net', w * share * net.rtt, net.name); put(tally, 'down', (w * share * call.kb * 8) / net.mbps) }
      for (const { to, per } of down) { const target = byId.get(to)!; if (!['users', 'net', 'client'].includes(roleOf(target))) travel(target, w * per); more(mine, to, w * per) }
      continue
    }
    if (role === 'cdn' || role === 'proxy') {
      put(tally, role === 'cdn' ? 'edge' : 'proxy', w * (frame * call.wire + work) + n * (frame + work), name)
      if (line[0]) put(tally, 'line', both * line[0], name)
      for (const { to, per, hop } of down) {
        const target = byId.get(to)!
        if (roleOf(target) !== 'client') { const far = isWay(stack, place, node, target); if (far) travel(target, w * per); put(tally, role === 'cdn' ? 'travel' : 'inside', (far ? n : both) * per * hop) }
        more(mine, to, w * per); more(plain, to, n * per)
      }
    } else if (role === 'server') {
      const each = (times: number, ask: Pick<Call, 'wire' | 'head' | 'jobs' | 'raw'>) => {
        if (!times) return
        put(tally, 'runtime', times * frame * ask.wire, name); put(tally, 'query', times * frame * (ask.head - ask.wire)); put(tally, 'code', times * work * ask.jobs, name); put(tally, 'pack', times * pack * ask.raw)
        for (const { to, per, hop } of down) { const target = byId.get(to)!; const calls = times * per * ask.jobs; if (roleOf(target) === 'api') put(tally, 'service', calls * hop, shortName(target)); else put(tally, 'inside', calls * hop); more(plain, to, calls) }
      }
      const kb = stack.scenario.payloadKb ?? 12
      each(w, call); each(n, { wire: 1, head: 1, jobs: 1, raw: kb })
      put(tally, 'line', both * line[0], name)
      if (cold[0]) put(tally, 'cold', both * cold[0] * cold[1], name)
    } else {
      put(tally, role === 'cache' ? 'cache' : role === 'store' ? 'db' : role === 'queue' ? 'broker' : 'service', both * (work + line[0]), name)
      if (cold[0]) put(tally, 'cold', both * cold[0] * cold[1], name)
    }
  }
  return tally
}

/** A way for a group of users to come in: over which network, and into which app or straight to a server. */
export interface Entrance { net?: StackNode; app?: StackNode; /** The first part behind the users' side, without an app. */ door?: StackNode; share: number }
export function entrances(stack: Stack, user: StackNode): Entrance[] {
  const byId = new Map(stack.nodes.map(node => [node.id, node]))
  const found: Entrance[] = []
  const add = (item: Entrance) => { const same = found.find(other => other.net === item.net && other.app === item.app && other.door === item.door); if (same) same.share += item.share; else found.push(item) }
  const walk = (id: string, net: StackNode | undefined, share: number, depth = 0): void => {
    const edges = stack.edges.filter(edge => edge.from === id && roleOf(byId.get(edge.to)!) !== 'tool')
    const total = edges.reduce((sum, edge) => sum + edge.calls, 0) || 1
    for (const edge of edges) {
      const target = byId.get(edge.to)!
      const part = (share * edge.calls) / total
      if (!part || depth > 12) continue
      const role = roleOf(target)
      if (role === 'client') add({ net, app: target, share: part })
      else if (role === 'net') walk(target.id, target, part, depth + 1)
      // Behind a proxy or a CDN there may still be an app on the device.
      else if ((role === 'proxy' || role === 'cdn') && stack.edges.some(next => next.from === target.id && roleOf(byId.get(next.to)!) === 'client')) walk(target.id, net, part, depth + 1)
      else add({ net, door: target, share: part })
    }
  }
  walk(user.id, undefined, 1)
  return found
}
/** Pages that a server draws, when no other app stands in front of it. */
const drawnBy = (stack: Stack, door: StackNode | undefined): StackNode | undefined => {
  if (!door) return undefined
  if (roleOf(door) === 'server') return techById.get(door.ref)?.role === 'fullstack' ? door : undefined
  if (roleOf(door) !== 'proxy' && roleOf(door) !== 'cdn') return undefined
  return stack.edges.filter(edge => edge.from === door.id).map(edge => drawnBy(stack, stack.nodes.find(node => node.id === edge.to))).find(Boolean)
}
export interface Look { app: StackNode; native: boolean; how: string; kb: number; tapMs: number; drawn: boolean; steps: Tally }
/** A CDN that this app's files can come from. */
const cdnFor = (stack: Stack, app: StackNode) => stack.nodes.some(node => roleOf(node) === 'cdn' && isNear(stack, node) && stack.edges.some(edge => (edge.from === app.id && edge.to === node.id) || (edge.from === node.id && edge.to === app.id)))
/** Everything until the first screen with data stands, on a visit with nothing stored yet. Without an app it is the first request of a connection. */
export function firstVisit(stack: Stack, result: Result, crowd: Crowd | undefined, { net, app, door }: Omit<Entrance, 'share'>): Look | { steps: Tally } {
  const steps: Tally = new Map()
  const page = app ?? drawnBy(stack, door)
  const native = page ? nativeApp(page.ref) : null
  const drawn = !!page && !app
  const user = crowd?.node.place
  const links: Array<[Pick<Link, 'rtt' | 'mbps'>, number]> = net ? netParts(net.ref, net.mix) : [[native ? PHONE : LAPTOP, 1]]
  const rtt = links.reduce((sum, [link, share]) => sum + link.rtt * share, 0)
  const perKb = links.reduce((sum, [link, share]) => sum + (8 / link.mbps) * share, 0)
  const trips = crowd?.talk.http.trips ?? 2
  const start = app ?? door
  const files = !user || !page ? (start && user ? wayTo(stack, user, start) : 0) : !native && (hostOf(stack, page)?.cdn || cdnFor(stack, page) || (door && roleOf(door) === 'cdn')) ? EDGE_MS : drawn && door ? wayTo(stack, user, door) : native ? firstWay(stack, user, page) : wayTo(stack, user, page)
  const connect = () => {
    const fast = stack.nodes.some(node => node.ref === 'cloudflare-dns' || node.ref === 'route53' || node.ref === 'cloudflare-cdn')
    put(steps, 'dns', rtt + (fast ? FAST_DNS_MS : DNS_MS))
    if (trips === 1) put(steps, 'tls', rtt + files, 'QUIC, with the connection in one')
    else { put(steps, 'tcp', rtt + files); put(steps, 'tls', (trips - 1) * (rtt + files)) }
  }
  // Without a network on the canvas, a request still has to cross one. It only counts here, where a device is part of the question.
  const ask = (from: StackNode) => {
    if (!crowd || !result.nodes[from.id]?.arriving) return
    blend(steps, request(stack, result, crowd, from.id), 1)
    if (from !== app) put(steps, roleOf(from) === 'cdn' ? 'edge' : 'travel', wayTo(stack, user, from), roleOf(from) === 'cdn' ? shortName(from) : cityOf(placeOf(stack, from)))
    put(steps, 'net', rtt); put(steps, 'down', crowd.call.kb * perKb)
  }
  if (!page || isMachine(crowd)) { connect(); if (start) ask(start); return { steps } }
  const weight = pageWeight(page.ref, drawn)
  const how = native ? 'Installed app' : STATIC.test(page.ref) ? 'Static pages' : drawn ? 'Drawn on the server' : 'Drawn in the browser'
  const kb = native ? 0 : weight.kb + (how === 'Static pages' ? 15 : APP_JS_KB)
  const cpu = speedOfDevice(crowd, net, !!native)
  if (native) put(steps, 'launch', native.launchMs)
  connect()
  if (how === 'Drawn on the server') { ask(door!); put(steps, 'page', PAGE_KB * perKb) }
  else if (!native) {
    put(steps, 'page', rtt + files + PAGE_KB * perKb + 10)
    if (how === 'Drawn in the browser') { put(steps, 'script', rtt + files + kb * perKb, `${Math.round(kb)} KB`); put(steps, 'run', kb * cpu) }
  }
  if (how === 'Drawn in the browser' || native) ask(page)
  if (crowd) put(steps, 'parse', crowd.call.kb * PARSE_MS * cpu)
  put(steps, 'draw', native ? 70 : weight.drawMs, shortName(page))
  return { app: page, native: !!native, how, kb, tapMs: native ? 0 : 40 + kb * cpu * 0.6, drawn, steps }
}
/** An installed app has its files already, so it connects straight to what it calls. */
function firstWay(stack: Stack, user: string, app: StackNode): number {
  const targets = stack.edges.filter(edge => edge.from === app.id).map(edge => stack.nodes.find(node => node.id === edge.to)!).filter(node => roleOf(node) !== 'tool')
  return targets.length ? targets.reduce((sum, target) => sum + wayTo(stack, user, target), 0) / targets.length : 0
}

const finish = (tally: Tally): Step[] => STEPS.map(([id, name, phase]) => { const item = tally.get(id); return { id, name, phase, ms: item?.ms ?? 0, who: [...(item?.who ?? [])].filter(([who, ms]) => who && ms > 1e-9).sort((a, b) => b[1] - a[1]).map(([who]) => who) } })
const active = (stack: Stack, result: Result, user?: string) => crowds(stack).filter(crowd => (!user || crowd.node.id === user) && result.people[crowd.node.id])
/** The journey of a group, or of all groups on average: a request on an open connection, or a first visit. */
export function journey(stack: Stack, result: Result, user?: string, first = false): Step[] {
  const tally: Tally = new Map()
  const groups = active(stack, result, user)
  const total = groups.reduce((sum, crowd) => sum + (crowd.asks || crowd.load.calls), 0) || 1
  for (const crowd of groups) {
    const share = (crowd.asks || crowd.load.calls) / total
    const ways = entrances(stack, crowd.node)
    if (first) { for (const way of ways) blend(tally, firstVisit(stack, result, crowd, way).steps, share * way.share); continue }
    blend(tally, request(stack, result, crowd, crowd.node.id), share)
    if (isMachine(crowd)) continue
    for (const way of ways) {
      const page = way.app ?? drawnBy(stack, way.door)
      const native = !!page && !!nativeApp(page.ref)
      const cpu = speedOfDevice(crowd, way.net, native)
      put(tally, 'parse', share * way.share * crowd.call.kb * PARSE_MS * cpu)
      // One frame for an installed app; a page works out what changed first.
      if (page) put(tally, 'draw', share * way.share * (native ? 16 : Math.max(8, pageWeight(page.ref, !way.app).drawMs / 4) * cpu), shortName(page))
    }
  }
  return finish(tally)
}
export const sumOf = (steps: Step[], ...phases: Phase[]) => steps.reduce((sum, step) => sum + (!phases.length || phases.includes(step.phase) ? step.ms : 0), 0)
/** The part of an answer's time that is not yours: the users' network, the distance and the download. */
export const outside = (steps: Step[]) => steps.reduce((sum, step) => sum + (step.id === 'net' || step.id === 'travel' || step.id === 'down' ? step.ms : 0), 0)

// ---------------------------------------------------------------- one way to talk next to another
export interface Feel { request: Percentiles; /** All requests of one action. */ action: Percentiles; /** From the server to the screen, for news. */ update?: Percentiles }
/** What a group feels: one request, a whole action, and news that arrives by itself. */
export function feel(stack: Stack, result: Result, crowd: Crowd): Feel | undefined {
  const mine = result.people[crowd.node.id]
  if (!mine) return undefined
  const { requests } = habitsOf(stack, crowd.node)
  const { api, live } = crowd.talk
  const calls = api.calls(requests)
  const action = api.rounds(requests) > 1 ? then(mine.ways, slowest(mine.ways, calls - 1)) : mine.ways
  return { request: mine, action: measure(action), update: live.id === 'none' ? undefined : measure(news(stack, result, crowd, mine.ways)) }
}
/** How long news takes to reach a user, from the moment your server knows it. */
function news(stack: Stack, result: Result, crowd: Crowd, ways: Part[]): Part[] {
  const { live } = crowd.talk
  if (live.id === 'poll') { const { every } = habitsOf(stack, crowd.node); const slots = 8; return then(either(Array.from({ length: slots }, (_, i) => [1 / slots, sure(((i + 0.5) / slots) * every * 1000, ((every * 1000) / slots) ** 2 / 12)] as [number, Part[]])), ways) }
  const steps = journey(stack, result, crowd.node.id)
  const of = (...ids: StepId[]) => steps.filter(step => ids.includes(step.id)).reduce((sum, step) => sum + step.ms, 0)
  const nets = entrances(stack, crowd.node)
  const jitter = nets.reduce((sum, way) => sum + (way.net ? way.share * netParts(way.net.ref, way.net.mix).reduce((part, [net, share]) => part + share * (net.rtt * net.jitter) ** 2, 0) : 0), 0)
  // Two users who talk to each other directly cross both their networks, half the round trip on each side.
  if (live.id === 'webrtc') return sure(Math.max(1, of('net')), jitter)
  const holder = holderOf(stack, live)
  const server = stack.nodes.find(node => roleOf(node) === 'server' && result.nodes[node.id]?.arriving)
  const info = server && result.nodes[server.id]
  const send = info ? info.inside.frame * Math.max(live.push, 0.15) + info.inside.line[0] : 1
  const half = (of('net') + (holder ? wayTo(stack, crowd.node.place, holder) : of('travel'))) / 2
  return sure(Math.max(0.5, half + send + (holder ? result.nodes[holder.id].ms : 0)), jitter / 4 + (info ? info.inside.line[1] : 0))
}
/** The same people on another network, for a comparison. */
export function onNetwork(stack: Stack, user: string, ref: string): Stack {
  const nets = new Set(stack.edges.filter(edge => edge.from === user).map(edge => edge.to).filter(id => stack.nodes.find(node => node.id === id)?.kind === 'net'))
  const direct = stack.edges.filter(edge => edge.from === user && !nets.has(edge.to))
  const behind = stack.edges.filter(edge => nets.has(edge.from))
  const id = `try-${user}`
  const targets = new Map([...direct, ...behind].map(edge => [edge.to, edge.calls]))
  return { ...stack, nodes: [...stack.nodes, { id, kind: 'net', ref, x: 0, y: 0, copies: 1, cores: 1 }], edges: [...stack.edges.filter(edge => edge.from !== user), { id: `${id}-in`, from: user, to: id, calls: 1 }, ...[...targets].map(([to, calls], i) => ({ id: `${id}-${i}`, from: id, to, calls }))] }
}
/** The same people doing the same things, with something changed about one group. */
export function samePeople(stack: Stack, user: string, patch: Partial<StackNode>): Stack {
  const people = new Map(crowds(stack).map(crowd => [crowd.node.id, crowd.daily]))
  const daily = [...people.values()].reduce((sum, value) => sum + value, 0)
  const traffic = { daily, actions: 20, requests: 3, peak: 4, ...stack.scenario.traffic, by: 'users' as const }
  const next: Stack = { ...stack, nodes: stack.nodes.map(node => (node.kind === 'users' ? { ...node, share: Math.max(1e-9, people.get(node.id) ?? 0), ...(node.id === user ? patch : {}) } : node)), scenario: { ...stack.scenario, traffic: { ...traffic, daily } } }
  return { ...next, scenario: { ...next.scenario, rps: Math.max(1e-6, crowds(next).reduce((sum, crowd) => sum + crowd.load.calls, 0)) } }
}
export interface Choice<T> { id: T; name: string; feel?: Feel; /** Requests and messages this group sends each second, updates it gets, and connections it holds. */ calls: number; push: number; open: number; /** How busy the busiest part is. */ busy: number; /** Data for each person in a month. */ mb: number }
const LINKED: LiveId[] = ['websocket', 'socketio', 'signalr', 'mqtt', 'nats']
function choice<T extends string>(stack: Stack, user: string, id: T, name: string, patch: Partial<StackNode>): Choice<T> {
  const next = samePeople(stack, user, patch)
  const result = evaluate(next) as Result
  const crowd = crowds(next).find(item => item.node.id === user)!
  return { id, name, feel: result.connected ? feel(next, result, crowd) : undefined, calls: crowd.load.calls, push: crowd.load.push, open: crowd.load.open, busy: Math.max(0, ...Object.values(result.nodes).map(node => node.load)), mb: monthly(next, crowd) }
}
/** Every way to ask, for the same people. The live link counts only when this group has one. */
export function askChoices(stack: Stack, user: string): Array<Choice<ApiId>> {
  const node = stack.nodes.find(item => item.id === user)!
  const live = LIVES[node.live ?? 'none']
  return (['rest', 'graphql', 'grpc', 'link'] as ApiId[]).filter(id => id !== 'link' || live.both).map(id => choice(stack, user, id, id === 'link' ? `All over ${live.name}` : APIS[id].name, { api: id }))
}
/** Every way to hear news, for the same people. */
export const liveChoices = (stack: Stack, user: string): Array<Choice<LiveId>> => (Object.keys(LIVES) as LiveId[]).filter(id => id !== 'none').map(id => choice(stack, user, id, LIVES[id].name, { live: id, ...(stack.nodes.find(node => node.id === user)?.api === 'link' && !LINKED.includes(id) ? { api: 'rest' as const } : {}) }))
/** KB of a typical update. */
const UPDATE_KB = 0.4
/** MB that one person of this group sends and gets in a month. */
export function monthly(stack: Stack, crowd: Crowd): number {
  const { actions, requests, minutes, updates, every } = habitsOf(stack, crowd.node)
  const { api, live, http, format } = crowd.talk
  const news = live.id === 'none' ? 0 : live.id === 'poll' ? ((minutes * 60) / every) * (http.headers * 2 + UPDATE_KB) : minutes * updates * (UPDATE_KB * format.size + (live.id === 'longpoll' ? http.headers * 2 : 0.05))
  return ((actions * api.calls(requests) * crowd.call.kb + news) * 30) / 1024
}
