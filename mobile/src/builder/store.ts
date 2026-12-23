import { useSyncExternalStore } from 'react'
import { STACK_PRESETS } from '../../../src/data/presets'
import type { CartApp, ProjectSettings, SelectedDatabase, TechItem } from '../../../src/types'
import { createApps, createDatabase } from '../../../src/utils/addToStack'
import { decodeStack, encodeStack } from '../../../src/utils/shareCode'
import { DEVICES, MAX_GROUPS, conditionById, groupById, netById } from '../data/environment'
import { closest, hostById, newServer, offers, type Audience, type Hardware, type OwnServer } from '../data/hosts'
import { WORLD, isPlace, placeOfClock } from '../data/places'
import { DISTANCES, TEAMS } from '../data/planning'
import { DEFAULT_TRAFFIC, MAX_RPS, audienceOf, dbById, findHost, hardwareOf, linkProblem, nodeName, peakRps, proxyById, roleOf, techById, type NodeKind, type Scenario, type Stack, type Traffic, type StackEdge, type StackNode } from '../engine'

export const NODE_W = 148
export const NODE_H = 56
const KEY = 'pocket-stack'
const SAVED = 'pocket-saved'
const MAX_PARTS = 40
const MAX_SERVERS = 12
const newId = () => Math.random().toString(36).slice(2, 9)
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
  if (g && typeof g === 'object') s.goals = { ...(g.cost > 0 ? { cost: num(g.cost, 1, 1e7, 50) } : {}), ...(g.p95 > 0 ? { p95: num(g.p95, 1, 60000, 300) } : {}), ...(g.weeks > 0 ? { weeks: num(g.weeks, 1, 520, 8) } : {}) }
  return s
}
/** What only users, networks or conditions have. */
function checkAround(node: any): Partial<StackNode> {
  if (node.kind === 'users') return { ...(isPlace(node.place) ? { place: node.place } : {}), ...(node.share !== undefined ? { share: num(node.share, 0.01, 1000, 1) } : {}), ...(node.device in DEVICES ? { device: node.device } : {}) }
  if (node.kind === 'net') { const mix = node.ref === 'mix' && node.mix && typeof node.mix === 'object' ? Object.fromEntries(Object.entries(node.mix).filter(([id]) => id !== 'mix' && netById.has(id)).map(([id, part]) => [id, num(part, 0, 100, 0)])) : undefined; return mix ? { mix } : {} }
  const field = conditionById.get(node.ref)?.field
  return { ...(field && node.value !== undefined ? { value: num(node.value, field.min, field.max, field.value) } : {}), ...(node.cover !== undefined ? { cover: num(node.cover, 0, 100, 0) } : {}) }
}
/** Rejects anything that is not a stack this version understands, such as data from a newer one. */
export function check(value: any): Stack | null {
  if (!value || !Array.isArray(value.nodes) || !Array.isArray(value.edges)) return null
  const known = (node: any) => node?.kind === 'users' || (node?.kind === 'tech' && techById.has(node.ref)) || (node?.kind === 'db' && dbById.has(node.ref)) || (node?.kind === 'proxy' && proxyById.has(node.ref)) || (node?.kind === 'net' && netById.has(node.ref)) || (node?.kind === 'env' && conditionById.has(node.ref))
  const scenario = checkScenario(value.scenario, value.nodes)
  const where = (node: any): Partial<StackNode> => {
    const host = findHost({ nodes: [], edges: [], scenario }, node.host === OLD_OWN ? 'my-own' : node.host)
    return !host || (host.runs && !host.runs.includes(node.ref)) ? {} : { host: host.id, ...(offers(host, node.place) ? { place: node.place } : {}) }
  }
  const nodes: StackNode[] = value.nodes.filter(known).slice(0, MAX_PARTS + 1).map((node: any) => ({
    id: String(node.id), kind: node.kind, ref: String((node.kind === 'users' ? groupById.has(node.ref) && node.ref : node.ref) || ''), x: num(node.x, -5000, 5000, 0), y: num(node.y, -5000, 5000, 0), copies: Math.round(num(node.copies, 1, 1024, 1)), cores: Math.round(num(node.cores, 1, 256, 1)),
    ...(node.work !== undefined ? { work: num(node.work, 0, 60000, 1) } : {}), ...(node.hit !== undefined ? { hit: num(node.hit, 0, 0.99, 0.8) } : {}), ...(node.perCore ? { perCore: num(node.perCore, 0.1, 1e7, 5000) } : {}), ...(node.slots ? { slots: num(node.slots, 1, 1e6, 10) } : {}), ...(text(node.name, 40) ? { name: text(node.name, 40) } : {}), ...(['users', 'net', 'env'].includes(node.kind) ? checkAround(node) : where(node))
  }))
  if (!nodes.some(node => node.kind === 'users')) return null
  const stack: Stack = { nodes, edges: [], scenario }
  for (const edge of value.edges) if (edge && !linkProblem(stack, edge.from, edge.to)) stack.edges.push({ id: newId(), from: edge.from, to: edge.to, calls: num(edge.calls, 0, 100, 1) })
  // The network used to be one setting for everybody. Now it is a part between the users and the rest.
  const network = value.scenario?.network
  return netById.has(network) && network !== 'mix' && !nodes.some(node => node.kind === 'net') ? withNetwork(stack, network) : stack
}
function withNetwork(stack: Stack, ref: string): Stack {
  const users = stack.nodes.find(node => node.kind === 'users')!
  const id = newId()
  const step = NODE_H + 58
  return { ...stack, nodes: [...stack.nodes.map(node => (node.id === users.id || node.y < users.y ? node : { ...node, y: node.y + step })), { id, kind: 'net', ref, x: users.x, y: users.y + step, copies: 1, cores: 1 }], edges: [{ id: newId(), from: users.id, to: id, calls: 1 }, ...stack.edges.map(edge => (edge.from === users.id ? { ...edge, from: id } : edge))] }
}
const load = <T,>(key: string, read: (value: any) => T, fallback: T): T => { try { return read(JSON.parse(localStorage.getItem(key) || 'null')) ?? fallback } catch { return fallback } }
const save = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* full or private: the stack still works until the page closes */ } }

let state = { stack: load(KEY, check, null) ?? emptyStack(), past: [] as Stack[], notice: '' }
const listeners = new Set<() => void>()
const emit = (next: Partial<typeof state>) => { state = { ...state, ...next }; listeners.forEach(listener => listener()) }
export const useBuilder = () => useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener) }, () => state)
export const current = () => state.stack

let lastMerge = ''
/** One undo step. Changes with the same `merge` key (a moving slider) share a step. */
export function commit(stack: Stack, merge = ''): void {
  const past = merge && merge === lastMerge ? state.past : [...state.past.slice(-59), state.stack]
  lastMerge = merge
  emit({ stack, past, notice: '' })
  save(KEY, stack)
}
export const endMerge = () => { lastMerge = '' }
export function undo(): void { const past = [...state.past]; const stack = past.pop(); if (!stack) return; lastMerge = ''; emit({ stack, past, notice: '' }); save(KEY, stack) }
export const say = (notice: string) => emit({ notice })

export const patchNode = (id: string, patch: Partial<StackNode>, merge = '') => commit({ ...state.stack, nodes: state.stack.nodes.map(node => (node.id === id ? { ...node, ...patch } : node)) }, merge)
export const patchEdge = (id: string, calls: number) => commit({ ...state.stack, edges: state.stack.edges.map(edge => (edge.id === id ? { ...edge, calls } : edge)) }, `calls-${id}`)
export const patchScenario = (patch: Partial<Scenario>, merge = '') => commit({ ...state.stack, scenario: { ...state.stack.scenario, ...patch } }, merge)
/** Traffic from people or as a plain rate; the rate always follows. */
export const patchTraffic = (patch: Partial<Traffic>, rps?: number, merge = '') => {
  const traffic = { ...DEFAULT_TRAFFIC, ...(state.stack.scenario.traffic ?? { by: 'rps' as const }), ...patch }
  patchScenario({ traffic, rps: traffic.by === 'users' ? peakRps(traffic) : Math.min(MAX_RPS, Math.max(1, Math.round(rps ?? state.stack.scenario.rps))) }, merge)
}

/** Stays in the same city when the host has it, otherwise the one closest to the users. */
export const cityFor = (stack: Stack, id: string | undefined, before: string | undefined, near: Audience) => { const host = findHost(stack, id); return !host || host.at === 'edge' ? undefined : offers(host, before) ? before : closest(host, near) }
/** Where everything runs, or one part when `node` is given, in the `wanted` city if the host has it. A new host starts with its own size again. */
export function setHost(id: string | undefined, node?: string, wanted?: string, stack = state.stack): void {
  const { scenario } = stack
  const users = audienceOf(stack)
  if (node) { const place = cityFor(stack, id, wanted ?? scenario.place, scenario.place ? [[scenario.place, 1]] : users); commit({ ...stack, nodes: stack.nodes.map(item => (item.id === node ? { ...item, host: id, place } : item)) }); return }
  const place = cityFor(stack, id, wanted ?? scenario.place, users)
  commit({ ...stack, scenario: { ...scenario, host: id, place, hardware: undefined, servers: undefined, distance: place && scenario.distance === 'regions' ? undefined : scenario.distance } })
}
export const setPlace = (place: string | undefined, node?: string) => (node ? patchNode(node, { place }) : patchScenario({ place, distance: place && state.stack.scenario.distance === 'regions' ? undefined : state.stack.scenario.distance }))
/** A server with the user's own numbers, chosen at once. */
export function addServer(node?: string): void {
  const mine = state.stack.scenario.mine ?? []
  if (mine.length >= MAX_SERVERS) { say(`${MAX_SERVERS} custom servers is the most.`); return }
  let n = 1
  const name = () => (n === 1 ? 'My server' : `My server ${n}`)
  while (mine.some(item => item.name === name())) n++
  const server = newServer(`my-${newId()}`, name())
  setHost(server.id, node, undefined, { ...state.stack, scenario: { ...state.stack.scenario, mine: [...mine, server] } })
}
export const patchServer = (id: string, patch: Partial<Omit<OwnServer, 'id'>>, merge = '') => patchScenario({ mine: (state.stack.scenario.mine ?? []).map(server => (server.id === id ? { ...server, ...patch } : server)) }, merge)
export function removeServer(id: string): void {
  const { scenario, nodes, edges } = state.stack
  const mine = (scenario.mine ?? []).filter(server => server.id !== id)
  commit({ edges, nodes: nodes.map(node => (node.host === id ? { ...node, host: undefined, place: undefined } : node)), scenario: { ...scenario, mine: mine.length ? mine : undefined, ...(scenario.host === id ? { host: undefined, place: undefined, servers: undefined } : {}) } })
}
/** The size of a server: kept with a custom server, otherwise as a change to the host's usual size. */
export function patchHardware(id: string, patch: Partial<Hardware>, merge = ''): void {
  const own = state.stack.scenario.mine?.find(server => server.id === id)
  if (own) patchServer(id, { hardware: { ...own.hardware, ...patch } }, merge)
  else { const host = hostById.get(id); if (host) patchScenario({ hardware: { ...hardwareOf(state.stack, host), ...patch } }, merge) }
}
export const removeEdge = (id: string) => commit({ ...state.stack, edges: state.stack.edges.filter(edge => edge.id !== id) })
export const removeNode = (id: string) => commit({ ...state.stack, nodes: state.stack.nodes.filter(node => node.id !== id), edges: state.stack.edges.filter(edge => edge.from !== id && edge.to !== id) })

const linked = (stack: Stack, from: string, to: string): Stack => (linkProblem(stack, from, to) ? stack : { ...stack, edges: [...stack.edges, { id: newId(), from, to, calls: 1 }] })
/** Links in the direction that makes sense, so it does not matter which part you start from. */
export function link(from: string, to: string): boolean {
  const problem = linkProblem(state.stack, from, to)
  if (!problem) { commit(linked(state.stack, from, to)); return true }
  if (!linkProblem(state.stack, to, from)) { commit(linked(state.stack, to, from)); return true }
  say(problem)
  return false
}
export const canLink = (from: string, to: string) => !linkProblem(state.stack, from, to) || !linkProblem(state.stack, to, from)

/** Where the rest of the stack is reached from: the networks in use, and the users that are on none. */
function doors(stack: Stack): StackNode[] {
  const byId = new Map(stack.nodes.map(node => [node.id, node]))
  const out = (id: string) => stack.edges.filter(edge => edge.from === id).map(edge => byId.get(edge.to)!)
  return stack.nodes.filter(node => (node.kind === 'net' ? stack.edges.some(edge => edge.to === node.id) : node.kind === 'users' && (!out(node.id).length || out(node.id).some(item => item.kind !== 'net'))))
}
/** Wires a new part to the place it usually has. */
function autoLink(stack: Stack, id: string): Stack {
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
  if (role === 'client' || role === 'proxy') {
    // Step in between the users (and clients) and what they called directly.
    const before = role === 'proxy' && last('client') ? stack.nodes.filter(item => roleOf(item) === 'client') : front
    const taken = stack.edges.filter(edge => before.some(item => item.id === edge.from) && (roleOf(byId.get(edge.to)!) === 'server' || (role === 'client' && roleOf(byId.get(edge.to)!) === 'proxy')))
    const other = role === 'client' ? stack.nodes.find(item => item.id !== id && roleOf(item) === 'client') : undefined
    let next: Stack = { ...stack, edges: stack.edges.filter(edge => !taken.includes(edge)) }
    for (const item of before) next = linked(next, item.id, id)
    for (const edge of taken) next = linked(next, id, edge.to)
    if (other) for (const edge of stack.edges.filter(item => item.from === other.id)) next = linked(next, id, edge.to)
    return next
  }
  if (role === 'server') { const caller = last('proxy') || last('client'); let next = stack; for (const item of caller ? [caller] : front) next = linked(next, item.id, id); return next }
  const caller = role === 'job' ? last('queue') || last('server') : last('server')
  return caller ? linked(stack, caller.id, id) : stack
}

/** Rows from the users down; each row is centred. Conditions stand above the users. */
export function arrange(stack: Stack): Stack {
  const conditions = stack.nodes.filter(node => node.kind === 'env')
  const depth = new Map<string, number>()
  const visit = (id: string, at: number) => { if ((depth.get(id) ?? -1) >= at) return; depth.set(id, at); for (const edge of stack.edges) if (edge.from === id) visit(edge.to, at + 1) }
  for (const node of stack.nodes) if (!stack.edges.some(edge => edge.to === node.id)) visit(node.id, node.kind === 'users' ? 0 : 1)
  const rows: StackNode[][] = []
  for (const node of stack.nodes) if (node.kind !== 'env') (rows[depth.get(node.id) ?? 1] ??= []).push(node)
  let y = 0
  const place = new Map<string, { x: number; y: number }>()
  const lines = Math.ceil(conditions.length / 3)
  conditions.forEach((node, i) => { const line = Math.floor(i / 3); const width = Math.min(3, conditions.length - line * 3); place.set(node.id, { x: ((i % 3) - (width - 1) / 2) * (NODE_W + 20), y: (line - lines) * (NODE_H + 18) - 12 }) })
  for (const row of rows) {
    if (!row) continue
    const parent = (node: StackNode) => { const xs = stack.edges.filter(edge => edge.to === node.id).map(edge => place.get(edge.from)?.x ?? 0); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0 }
    row.sort((a, b) => parent(a) - parent(b))
    // Three side by side at most, so a phone shows them.
    for (let i = 0; i < row.length; i += 3) {
      const line = row.slice(i, i + 3)
      line.forEach((node, n) => place.set(node.id, { x: (n - (line.length - 1) / 2) * (NODE_W + 20), y }))
      y += NODE_H + 58
    }
  }
  return { ...stack, nodes: stack.nodes.map(node => ({ ...node, ...place.get(node.id)! })) }
}

export interface Part { kind: NodeKind; ref: string }
const DEFAULTS = (part: Part): Partial<StackNode> => { const role = roleOf(part); return role === 'store' ? { cores: 2 } : role === 'cache' ? { hit: 0.8 } : {} }
/** A new group is where the first one is, unless it is far away by nature. */
const homeOf = (stack: Stack, part: Part): Partial<StackNode> => { const place = part.kind === 'users' ? groupById.get(part.ref)?.place ?? stack.nodes.find(node => node.kind === 'users' && node.place && node.place !== WORLD)?.place : undefined; return place ? { place } : {} }
/** `at` places it by hand; `onto` links it to the part it was dropped on. */
export function addPart(part: Part, at?: { x: number; y: number }, onto?: string): string | null {
  if (state.stack.nodes.length > MAX_PARTS) { say(`A stack can have ${MAX_PARTS} parts here.`); return null }
  const same = part.kind === 'env' && state.stack.nodes.find(node => node.kind === 'env' && node.ref === part.ref)
  if (same) return same.id
  if (part.kind === 'users' && state.stack.nodes.filter(node => node.kind === 'users').length >= MAX_GROUPS) { say(`${MAX_GROUPS} groups of users is the most.`); return null }
  const node: StackNode = { id: newId(), kind: part.kind, ref: part.ref, x: at?.x ?? 0, y: at?.y ?? 0, copies: 1, cores: 1, ...DEFAULTS(part), ...homeOf(state.stack, part) }
  let stack: Stack = { ...state.stack, nodes: [...state.stack.nodes, node] }
  if (onto) stack = !linkProblem(stack, onto, node.id) ? linked(stack, onto, node.id) : !linkProblem(stack, node.id, onto) ? linked(stack, node.id, onto) : autoLink(stack, node.id)
  else stack = autoLink(stack, node.id)
  commit(at ? stack : arrange(stack))
  return node.id
}
export const addFromWiki = (kind: 'tech' | 'db' | 'proxy', ref: string) => { if (!state.stack.nodes.some(node => node.kind === kind && node.ref === ref)) addPart({ kind, ref }) }

type Shared = Pick<ProjectSettings, 'apps' | 'databases' | 'proxy'>
export function fromSettings({ apps, databases, proxy }: { apps: Array<Pick<CartApp, 'techId'> & Partial<CartApp>>; databases: SelectedDatabase[]; proxy: Shared['proxy'] }): Stack {
  let stack = emptyStack()
  const ids = new Map<string, string>()
  const put = (part: Part) => { const node: StackNode = { id: newId(), kind: part.kind, ref: part.ref, x: 0, y: 0, copies: 1, cores: 1, ...DEFAULTS(part) }; stack = autoLink({ ...stack, nodes: [...stack.nodes, node] }, node.id); return node.id }
  if (proxyById.has(proxy?.type)) put({ kind: 'proxy', ref: proxy.type })
  const rank = (app: { techId: string }) => ['client', 'server', 'job'].indexOf(roleOf({ kind: 'tech', ref: app.techId }))
  for (const app of [...apps].filter(item => techById.has(item.techId) && rank(item) < 2).sort((a, b) => rank(a) - rank(b))) ids.set(app.id || app.folderName || app.techId, put({ kind: 'tech', ref: app.techId }))
  // Data belongs to the backends when there are some, otherwise to the full-stack app.
  const servers = stack.nodes.filter(node => roleOf(node) === 'server')
  const backends = servers.filter(node => techById.get(node.ref)?.role === 'backend')
  for (const db of databases) if (db.enabled && dbById.has(db.type)) {
    const id = put({ kind: 'db', ref: db.type })
    const owner = db.assignedAppId && ids.get(db.assignedAppId)
    stack = { ...stack, edges: stack.edges.filter(edge => edge.to !== id) }
    for (const from of owner ? [owner] : (backends.length ? backends : servers).map(node => node.id)) stack = linked(stack, from, id)
  }
  for (const app of apps) if (techById.has(app.techId) && rank(app) === 2) put({ kind: 'tech', ref: app.techId })
  for (const app of apps) for (const connection of app.connections || []) { const [from, to] = [ids.get(app.id || app.folderName || ''), ids.get(connection.targetAppId)]; if (from && to && roleOf(stack.nodes.find(node => node.id === from)!) === 'server') { stack = linked(stack, from, to) } }
  return arrange(stack)
}
export const TEMPLATES = STACK_PRESETS.map(preset => ({ id: preset.id, name: preset.name, tagline: preset.tagline, make: () => fromSettings({ ...preset, apps: preset.apps.map(app => ({ ...app, id: app.folderName })) }) }))

/** The same stack for the desktop app and the CLI. Copies and cores stay here; they are not part of a project. */
export function toSettings(stack: Stack, projectName = 'my-stack'): ProjectSettings {
  const techs = stack.nodes.filter(node => node.kind === 'tech')
  const apps = createApps(techs.map(node => techById.get(node.ref) as TechItem), [], [], 'typescript')
  const appOf = new Map(techs.map((node, i) => [node.id, apps[i]]))
  const databases: SelectedDatabase[] = []
  for (const node of stack.nodes) if (node.kind === 'db') databases.push(createDatabase(node.ref as SelectedDatabase['type'], apps, databases))
  for (const edge of stack.edges) {
    const [from, to] = [appOf.get(edge.from), appOf.get(edge.to)]
    if (from && to && to.port > 0) from.connections = [...(from.connections || []), { targetAppId: to.id, envVar: `${to.folderName.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^(\d)/, '_$1')}_URL`, protocol: 'http' }]
  }
  const proxy = stack.nodes.find(node => node.kind === 'proxy')
  return { projectName, parentDir: '', targetDir: '', apps, databases, proxy: { type: (proxy?.ref as ProjectSettings['proxy']['type']) || 'none', httpPort: 80 }, useUnifiedWorkspace: true }
}
const AROUND = new Set<NodeKind>(['users', 'net', 'env'])
/** A template or a code says nothing about traffic, hosting or who the users are, so all of that stays as it is. */
export function keepPlan(next: Stack, now = state.stack): Stack {
  const around = now.nodes.filter(node => AROUND.has(node.kind))
  const kept = new Set(around.map(node => node.id))
  const start = next.nodes.find(node => node.kind === 'users')!
  const targets = next.edges.filter(edge => edge.from === start.id)
  let stack: Stack = { nodes: [...around, ...next.nodes.filter(node => !AROUND.has(node.kind))], edges: [...now.edges.filter(edge => kept.has(edge.from) && kept.has(edge.to)), ...next.edges.filter(edge => edge.from !== start.id)], scenario: now.scenario }
  for (const door of doors({ ...stack, edges: stack.edges.filter(edge => kept.has(edge.to)) })) for (const edge of targets) stack = linked(stack, door.id, edge.to)
  return arrange(stack)
}
/** Real parts, without the users and what is around them. */
export const partCount = (stack: Stack) => stack.nodes.filter(node => !AROUND.has(node.kind)).length
export const shareCode = (stack: Stack) => encodeStack(toSettings(stack))
export async function openCode(text: string): Promise<void> { const settings = await decodeStack(text); commit(keepPlan(fromSettings(settings))) }

export interface Saved { id: string; name: string; stack: Stack }
export const savedStacks = (): Saved[] => load<Saved[]>(SAVED, value => (Array.isArray(value) ? value.flatMap((item: any) => { const stack = check(item?.stack); return stack ? [{ id: String(item.id), name: String(item.name).slice(0, 60), stack }] : [] }) : []), [])
export const saveStack = (name: string) => { const list = savedStacks().filter(item => item.name !== name); save(SAVED, [{ id: newId(), name, stack: state.stack }, ...list].slice(0, 30)) }
export const deleteStack = (id: string) => save(SAVED, savedStacks().filter(item => item.id !== id))
export const suggestName = (stack: Stack) => stack.nodes.filter(node => ['server', 'store'].includes(roleOf(node))).slice(0, 2).map(node => nodeName(node).replace(/ \(.*/, '')).join(' + ') || 'My stack'
export type { StackEdge }
