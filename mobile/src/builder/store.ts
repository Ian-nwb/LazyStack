import { useSyncExternalStore } from 'react'
import { STACK_PRESETS } from '../../../src/data/presets'
import type { CartApp, ProjectSettings, SelectedDatabase, TechItem } from '../../../src/types'
import { createApps, createDatabase } from '../../../src/utils/addToStack'
import { decodeStack, encodeStack } from '../../../src/utils/shareCode'
import { dbById, linkProblem, nodeName, proxyById, roleOf, techById, type NodeKind, type Scenario, type Stack, type StackEdge, type StackNode } from '../engine'

export const NODE_W = 148
export const NODE_H = 56
const KEY = 'pocket-stack'
const SAVED = 'pocket-saved'
const MAX_PARTS = 40
const newId = () => Math.random().toString(36).slice(2, 9)
export const emptyStack = (): Stack => ({ nodes: [{ id: 'users', kind: 'users', ref: '', x: 0, y: 0, copies: 1, cores: 1 }], edges: [], scenario: { rps: 100, reads: 0.8, weight: 5 } })

/** Rejects anything that is not a stack this version understands, such as data from a newer one. */
function check(value: any): Stack | null {
  if (!value || !Array.isArray(value.nodes) || !Array.isArray(value.edges)) return null
  const num = (input: unknown, low: number, high: number, fallback: number) => (typeof input === 'number' && Number.isFinite(input) ? Math.min(high, Math.max(low, input)) : fallback)
  const known = (node: any) => node?.kind === 'users' || (node?.kind === 'tech' && techById.has(node.ref)) || (node?.kind === 'db' && dbById.has(node.ref)) || (node?.kind === 'proxy' && proxyById.has(node.ref))
  const nodes: StackNode[] = value.nodes.filter(known).slice(0, MAX_PARTS + 1).map((node: any) => ({
    id: String(node.id), kind: node.kind, ref: String(node.ref || ''), x: num(node.x, -5000, 5000, 0), y: num(node.y, -5000, 5000, 0), copies: Math.round(num(node.copies, 1, 1024, 1)), cores: Math.round(num(node.cores, 1, 256, 1)),
    ...(node.work !== undefined ? { work: num(node.work, 0, 60000, 1) } : {}), ...(node.hit !== undefined ? { hit: num(node.hit, 0, 0.99, 0.8) } : {}), ...(node.perCore ? { perCore: num(node.perCore, 0.1, 1e7, 5000) } : {}), ...(node.slots ? { slots: num(node.slots, 1, 1e6, 10) } : {})
  }))
  if (nodes.filter(node => node.kind === 'users').length !== 1) return null
  const stack: Stack = { nodes, edges: [], scenario: { rps: num(value.scenario?.rps, 1, 1e6, 100), reads: num(value.scenario?.reads, 0, 1, 0.8), weight: num(value.scenario?.weight, 1, 50, 5) } }
  for (const edge of value.edges) if (edge && !linkProblem(stack, edge.from, edge.to)) stack.edges.push({ id: newId(), from: edge.from, to: edge.to, calls: num(edge.calls, 0, 100, 1) })
  return stack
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

/** Wires a new part to the place it usually has. */
function autoLink(stack: Stack, id: string): Stack {
  const node = stack.nodes.find(item => item.id === id)!
  const role = roleOf(node)
  const last = (...roles: string[]) => [...stack.nodes].reverse().find(item => item.id !== id && roles.includes(roleOf(item)))
  const users = stack.nodes.find(item => item.kind === 'users')!
  if (role === 'client' || role === 'proxy') {
    // Step in between the users (and clients) and what they called directly.
    const before = role === 'client' ? [users] : last('client') ? stack.nodes.filter(item => roleOf(item) === 'client') : [users]
    const taken = stack.edges.filter(edge => before.some(item => item.id === edge.from) && (roleOf(stack.nodes.find(item => item.id === edge.to)!) === 'server' || (role === 'client' && roleOf(stack.nodes.find(item => item.id === edge.to)!) === 'proxy')))
    const other = role === 'client' ? stack.nodes.find(item => item.id !== id && roleOf(item) === 'client') : undefined
    let next: Stack = { ...stack, edges: stack.edges.filter(edge => !taken.includes(edge)) }
    for (const item of before) next = linked(next, item.id, id)
    for (const edge of taken) next = linked(next, id, edge.to)
    if (other) for (const edge of stack.edges.filter(item => item.from === other.id)) next = linked(next, id, edge.to)
    return next
  }
  if (role === 'server') return linked(stack, (last('proxy') || last('client') || users).id, id)
  const caller = role === 'job' ? last('queue') || last('server') : last('server')
  return caller ? linked(stack, caller.id, id) : stack
}

/** Rows from the users down; each row is centred. */
export function arrange(stack: Stack): Stack {
  const depth = new Map<string, number>()
  const visit = (id: string, at: number) => { if ((depth.get(id) ?? -1) >= at) return; depth.set(id, at); for (const edge of stack.edges) if (edge.from === id) visit(edge.to, at + 1) }
  for (const node of stack.nodes) if (!stack.edges.some(edge => edge.to === node.id)) visit(node.id, node.kind === 'users' ? 0 : 1)
  const rows: StackNode[][] = []
  for (const node of stack.nodes) (rows[depth.get(node.id) ?? 1] ??= []).push(node)
  let y = 0
  const place = new Map<string, { x: number; y: number }>()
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

export interface Part { kind: Exclude<NodeKind, 'users'>; ref: string }
const DEFAULTS = (part: Part): Partial<StackNode> => { const role = roleOf(part); return role === 'store' ? { cores: 2 } : role === 'cache' ? { hit: 0.8 } : {} }
/** `at` places it by hand; `onto` links it to the part it was dropped on. */
export function addPart(part: Part, at?: { x: number; y: number }, onto?: string): string | null {
  if (state.stack.nodes.length > MAX_PARTS) { say(`A stack can have ${MAX_PARTS} parts here.`); return null }
  const node: StackNode = { id: newId(), kind: part.kind, ref: part.ref, x: at?.x ?? 0, y: at?.y ?? 0, copies: 1, cores: 1, ...DEFAULTS(part) }
  let stack: Stack = { ...state.stack, nodes: [...state.stack.nodes, node] }
  if (onto) stack = !linkProblem(stack, onto, node.id) ? linked(stack, onto, node.id) : !linkProblem(stack, node.id, onto) ? linked(stack, node.id, onto) : autoLink(stack, node.id)
  else stack = autoLink(stack, node.id)
  commit(at ? stack : arrange(stack))
  return node.id
}
export const addFromWiki = (kind: Part['kind'], ref: string) => { if (!state.stack.nodes.some(node => node.kind === kind && node.ref === ref)) addPart({ kind, ref }) }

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
export const shareCode = (stack: Stack) => encodeStack(toSettings(stack))
export async function openCode(text: string): Promise<void> { const settings = await decodeStack(text); commit(fromSettings(settings)) }

export interface Saved { id: string; name: string; stack: Stack }
export const savedStacks = (): Saved[] => load<Saved[]>(SAVED, value => (Array.isArray(value) ? value.flatMap((item: any) => { const stack = check(item?.stack); return stack ? [{ id: String(item.id), name: String(item.name).slice(0, 60), stack }] : [] }) : []), [])
export const saveStack = (name: string) => { const list = savedStacks().filter(item => item.name !== name); save(SAVED, [{ id: newId(), name, stack: state.stack }, ...list].slice(0, 30)) }
export const deleteStack = (id: string) => save(SAVED, savedStacks().filter(item => item.id !== id))
export const suggestName = (stack: Stack) => stack.nodes.filter(node => ['server', 'store'].includes(roleOf(node))).slice(0, 2).map(node => nodeName(node).replace(/ \(.*/, '')).join(' + ') || 'My stack'
export type { StackEdge }
