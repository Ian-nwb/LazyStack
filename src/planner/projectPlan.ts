import type { HostingType, SelectedDatabase } from '../types'
import { hostById, type Host } from './data/hosts'
import { findHost, type Scenario, type Stack, type StackEdge, type StackNode } from './engine'
import { check } from './model'

/** Desktop can plan much larger projects than Pocket's phone-sized limit. */
export const DESKTOP_MAX_PARTS = 200

/** Optional planner state saved as `plan` inside `lazystack.json`. Holds no secrets or variable values. */
export interface ProjectPlan {
  nodes: StackNode[]
  edges: StackEdge[]
  scenario: Scenario
}

/** Deterministic fallback id for a database from an older blueprint that lacks `id`. */
export const databaseNodeId = (db: SelectedDatabase, index: number) => db.id || `db-${db.type}-${index}`

/** Give databases from older blueprints a stable `id` when opened (returns a new array only if changed). */
export function ensureDatabaseIds(databases: SelectedDatabase[]): SelectedDatabase[] {
  let changed = false
  const next = databases.map((db, index) => {
    if (db.id) return db
    changed = true
    return { ...db, id: databaseNodeId(db, index) }
  })
  return changed ? next : databases
}

/** Validate and sanitize an untrusted `plan` (e.g. from a share code or an older blueprint). */
export function checkPlan(raw: unknown): ProjectPlan | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const checked = check(raw, DESKTOP_MAX_PARTS)
  if (!checked) return undefined
  return { nodes: checked.nodes, edges: checked.edges, scenario: checked.scenario }
}

/** Strip a planner `Stack` down to the serializable `ProjectPlan` stored in `lazystack.json`. */
export function toProjectPlan(stack: Stack): ProjectPlan {
  return {
    nodes: stack.nodes.map(node => ({ ...node })),
    edges: stack.edges.map(edge => ({ ...edge })),
    scenario: { ...stack.scenario }
  }
}

/** Map a planner host to the closest desktop `HostingType` so the Hosting page and `docs/hosting.md` agree. */
export function hostToHostingType(host: Host | undefined): HostingType | undefined {
  if (!host) return undefined
  if (host.home) return 'local'
  if (host.at === 'edge') return 'serverless'
  switch (host.kind) {
    case 'serverless': return 'serverless'
    case 'paas': return 'paas'
    case 'containers': return 'kubernetes'
    case 'self': return 'self-hosted-paas'
    case 'vps': return 'vps'
    case 'metal': return 'bare-metal'
    case 'custom': return host.home ? 'local' : 'vps'
    default: return undefined
  }
}

/** Resolve a planner host id to its `HostingType` using the stack's custom servers too. */
export function resolveHostingType(stack: Stack, hostId: string | undefined): HostingType | undefined {
  return hostToHostingType(findHost(stack, hostId) ?? (hostId ? hostById.get(hostId) : undefined))
}
