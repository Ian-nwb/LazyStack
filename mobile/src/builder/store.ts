import { useSyncExternalStore } from 'react'
import { STACK_PRESETS } from '../../../src/data/presets'
import type { CartApp, ProjectSettings, SelectedDatabase, TechItem } from '../../../src/types'
import { createApps, createDatabase } from '../../../src/utils/addToStack'
import { decodeStack, encodeStack } from '../../../src/utils/shareCode'
import { hostById, newServer, type Hardware, type OwnServer } from '../../../src/planner/data/hosts'
import { MAX_RPS, audienceOf, dbById, hardwareOf, proxyById, roleOf, techById, trafficOf, type Scenario, type Stack, type Traffic, type StackEdge, type StackNode } from '../../../src/planner/engine'
import { AROUND, MAX_SERVERS, addPart as placePart, arrange, autoLink, canLink as canLinkIn, check, cityFor, countedBy, doors, emptyStack, linkEither, linked, newId, partDefaults, settle, withAmount, withNet, withNode, withUser, withoutNode, type Part } from '../../../src/planner/model'

// What takes a stack and gives one back lives in src/planner/model.ts. Pocket keeps the current stack, undo, notices and saving.
export { HABITS, NODE_H, NODE_W, amountOf, arrange, check, cityFor, emptyStack, isClear, netsOf, partCount, suggestName, type Part } from '../../../src/planner/model'
const KEY = 'pocket-stack'
const SAVED = 'pocket-saved'

const load = <T,>(key: string, read: (value: any) => T, fallback: T): T => { try { return read(JSON.parse(localStorage.getItem(key) || 'null')) ?? fallback } catch { return fallback } }
const save = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* full or private: the stack still works until the page closes */ } }

/** `back` offers Undo beside the notice. */
let state = { stack: load(KEY, check, null) ?? emptyStack(), past: [] as Stack[], notice: '', back: false }
const listeners = new Set<() => void>()
const emit = (next: Partial<typeof state>) => { state = { ...state, ...next }; listeners.forEach(listener => listener()) }
export const useBuilder = () => useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener) }, () => state)
export const current = () => state.stack

let lastMerge = ''
/** One undo step. Changes with the same `merge` key (a moving slider) share a step. */
export function commit(next: Stack, merge = ''): void {
  const stack = settle(next)
  const past = merge && merge === lastMerge ? state.past : [...state.past.slice(-59), state.stack]
  lastMerge = merge
  emit({ stack, past, notice: '', back: false })
  save(KEY, stack)
}
export const endMerge = () => { lastMerge = '' }
export function undo(): void { const past = [...state.past]; const stack = past.pop(); if (!stack) return; lastMerge = ''; emit({ stack, past, notice: '', back: false }); save(KEY, stack) }
export const say = (notice: string, back = false) => emit({ notice, back })
/** Back to the start. Your own servers stay in the list, and Undo brings everything back. */
export function clearAll(): void {
  const { mine } = state.stack.scenario
  const start = emptyStack()
  commit(mine ? { ...start, scenario: { ...start.scenario, mine } } : start)
  say('Everything is cleared.', true)
}

export const patchNode = (id: string, patch: Partial<StackNode>, merge = '') => commit(withNode(state.stack, id, patch), merge)
export const patchEdge = (id: string, calls: number) => commit({ ...state.stack, edges: state.stack.edges.map(edge => (edge.id === id ? { ...edge, calls } : edge)) }, `calls-${id}`)
export const patchScenario = (patch: Partial<Scenario>, merge = '') => commit({ ...state.stack, scenario: { ...state.stack.scenario, ...patch } }, merge)
/** Traffic from people or as a plain rate; the rate always follows. */
export const patchTraffic = (patch: Partial<Traffic>, rps?: number, merge = '') => patchScenario({ traffic: { ...trafficOf(state.stack), ...patch }, rps: Math.min(MAX_RPS, Math.max(1, Math.round(rps ?? state.stack.scenario.rps))) }, merge)

/** Only this group changes; the others bring what they brought before. */
export const setAmount = (id: string, value: number, merge = '') => commit(withAmount(state.stack, id, value), merge)
/** Counts in people or in requests from now on. The traffic itself stays the same. */
export function countBy(by: Traffic['by']): void { const next = countedBy(state.stack, by); if (next) commit(next) }
/** Changes a group. Another way to talk keeps the people, so the number of requests follows from it. */
export const patchUser = (id: string, patch: Partial<StackNode>, merge = '') => commit(withUser(state.stack, id, patch), merge)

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
export const removeNode = (id: string) => commit(withoutNode(state.stack, id))

/** Links in the direction that makes sense, so it does not matter which part you start from. */
export function link(from: string, to: string): boolean {
  const next = linkEither(state.stack, from, to)
  if (typeof next === 'string') { say(next); return false }
  commit(next)
  return true
}
export const canLink = (from: string, to: string) => canLinkIn(state.stack, from, to)
/** Puts a group on a network of its own, changes it, or takes it away. */
export const setNet = (user: string, ref: string | undefined) => commit(withNet(state.stack, user, ref))

/** `at` places it by hand; `onto` links it to the part it was dropped on. */
export function addPart(part: Part, at?: { x: number; y: number }, onto?: string): string | null {
  const added = placePart(state.stack, part, at, onto)
  if (added.problem) { say(added.problem); return null }
  if (added.stack) commit(added.stack)
  return added.id ?? null
}
export const addFromWiki = (kind: 'tech' | 'db' | 'proxy', ref: string) => { if (!state.stack.nodes.some(node => node.kind === kind && node.ref === ref)) addPart({ kind, ref }) }

type Shared = Pick<ProjectSettings, 'apps' | 'databases' | 'proxy'>
export function fromSettings({ apps, databases, proxy }: { apps: Array<Pick<CartApp, 'techId'> & Partial<CartApp>>; databases: SelectedDatabase[]; proxy: Shared['proxy'] }): Stack {
  let stack = emptyStack()
  const ids = new Map<string, string>()
  const put = (part: Part) => { const node: StackNode = { id: newId(), kind: part.kind, ref: part.ref, x: 0, y: 0, copies: 1, cores: 1, ...partDefaults(part) }; stack = autoLink({ ...stack, nodes: [...stack.nodes, node] }, node.id); return node.id }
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
export const shareCode = (stack: Stack) => encodeStack(toSettings(stack))
export async function openCode(text: string): Promise<void> { const settings = await decodeStack(text); commit(keepPlan(fromSettings(settings))) }

export interface Saved { id: string; name: string; stack: Stack }
export const savedStacks = (): Saved[] => load<Saved[]>(SAVED, value => (Array.isArray(value) ? value.flatMap((item: any) => { const stack = check(item?.stack); return stack ? [{ id: String(item.id), name: String(item.name).slice(0, 60), stack }] : [] }) : []), [])
export const saveStack = (name: string) => { const list = savedStacks().filter(item => item.name !== name); save(SAVED, [{ id: newId(), name, stack: state.stack }, ...list].slice(0, 30)) }
export const deleteStack = (id: string) => save(SAVED, savedStacks().filter(item => item.id !== id))
export type { StackEdge }
