import type { ProjectSettings } from '../types'
import { TECH_CATALOG } from '../data/frameworks'
import { DATABASE_CATALOG } from '../data/databases'
import { checkPlan, toProjectPlan } from '../planner/projectPlan'
import { withoutVariableValues } from './appVariables'
import { sanitizeScaffoldExtras } from './scaffoldExtras'

/**
 * A stack as one line of text: `lazy1.` + base64url(deflate(JSON)). It holds no folder paths and
 * no variable values. The UI, `lazystack scaffold --code` and `lazystack export --code` share it.
 */
const PREFIX = 'lazy1.'
const MAX_CODE = 64 * 1024
const MAX_JSON = 1024 * 1024

export type SharedStack = Omit<ProjectSettings, 'parentDir' | 'targetDir'>

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream, limit: number): Promise<Uint8Array> {
  const reader: ReadableStreamDefaultReader<Uint8Array> = (new Blob([bytes as BlobPart]).stream() as ReadableStream<any>).pipeThrough<Uint8Array>(stream as any).getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > limit) { await reader.cancel().catch(() => {}); throw new Error('This stack code is too large.') }
    chunks.push(value)
  }
  const out = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.length }
  return out
}

export interface EncodeStackOptions {
  /** Include the planner overlay (`plan`: users, hosts, cities, positions, goals). Defaults to true. */
  includePlan?: boolean
}

export async function encodeStack(settings: ProjectSettings, options: EncodeStackOptions = {}): Promise<string> {
  const { parentDir: _parent, targetDir: _target, plan, ...rest } = withoutVariableValues(settings)
  const includePlan = options.includePlan !== false
  const shared = {
    ...rest,
    ...(includePlan && plan ? { plan: toProjectPlan({ nodes: plan.nodes, edges: plan.edges, scenario: plan.scenario }) } : {})
  }
  const bytes = await pipe(new TextEncoder().encode(JSON.stringify(shared)), new CompressionStream('deflate-raw'), MAX_JSON)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return PREFIX + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Reads a code, or a whole `lazystack scaffold --code …` command, from an untrusted source. */
export async function decodeStack(text: string): Promise<SharedStack> {
  const code = text.match(/lazy1\.[A-Za-z0-9_-]+/)?.[0]
  if (!code) throw new Error('This is not a LazyStack code. A code starts with "lazy1.".')
  if (code.length > MAX_CODE) throw new Error('This stack code is too large.')
  let raw: any
  try {
    const binary = atob(code.slice(PREFIX.length).replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
    raw = JSON.parse(new TextDecoder().decode(await pipe(bytes, new DecompressionStream('deflate-raw'), MAX_JSON)))
  } catch (error) {
    if (error instanceof Error && error.message.includes('too large')) throw error
    throw new Error('This stack code is incomplete or damaged. Copy it again.')
  }
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.apps) || !Array.isArray(raw.databases)) throw new Error('This code does not contain a stack.')
  if (raw.apps.length > 100 || raw.databases.length > 100) throw new Error('This stack is too large.')
  for (const app of raw.apps) {
    if (!app || typeof app.id !== 'string' || typeof app.folderName !== 'string' || !Number.isInteger(app.port)) throw new Error('This code contains an app that cannot be read.')
    if (!TECH_CATALOG.some(tech => tech.id === app.techId)) throw new Error(`This stack uses "${String(app.techId).slice(0, 60)}", which this version of LazyStack does not know. Update LazyStack and try again.`)
  }
  for (const db of raw.databases) {
    if (!db || !DATABASE_CATALOG.some(item => item.id === db.type)) throw new Error(`This stack uses "${String(db?.type).slice(0, 60)}", which this version of LazyStack does not know. Update LazyStack and try again.`)
  }
  if (!raw.proxy || !['nginx', 'apache', 'caddy', 'traefik', 'none'].includes(raw.proxy.type)) raw.proxy = { type: 'none', httpPort: 80 }
  const plan = raw.plan !== undefined ? checkPlan(raw.plan) : undefined
  const extras = sanitizeScaffoldExtras(raw.extras)
  return {
    projectName: typeof raw.projectName === 'string' ? raw.projectName : '',
    apps: raw.apps, databases: raw.databases, proxy: raw.proxy,
    ...(raw.structureConfig && typeof raw.structureConfig === 'object' ? { structureConfig: raw.structureConfig } : {}),
    useUnifiedWorkspace: raw.useUnifiedWorkspace !== false,
    ...(extras ? { extras } : {}),
    ...(plan ? { plan } : {})
  }
}
