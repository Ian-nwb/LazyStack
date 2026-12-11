import { DatabaseType, ProjectSettings } from '../types'
import { DATABASE_CATALOG } from '../data/databases'

/**
 * Pure port bookkeeping shared by the generator, the CLI, the Vite middleware and the UI.
 * Everything here works on the blueprint only; probing the machine lives in electron/environment/ports.ts.
 */

export type PortUseKind = 'app' | 'database' | 'database-extra' | 'admin-ui' | 'proxy'

export interface PortUse {
  port: number
  /** Human-readable owner, e.g. `api` or `pgadmin UI for postgres`. */
  owner: string
  kind: PortUseKind
  /** Id of the app or database instance that owns the port, when there is one. */
  ownerId?: string
}

export interface PortConflict {
  port: number
  owners: PortUse[]
  /** Next free port in the same range, safe to apply to the last owner. */
  suggestion: number
}

/**
 * Host ports that a service publishes in addition to its main port. They are fixed in the
 * generated Compose file, so two services of these types cannot share a stack unless the
 * extra ports differ.
 */
export const DATABASE_EXTRA_PORTS: Partial<Record<DatabaseType, Array<{ port: number; label: string }>>> = {
  rabbitmq: [{ port: 15672, label: 'management UI' }],
  clickhouse: [{ port: 9000, label: 'native protocol' }],
  neo4j: [{ port: 7687, label: 'bolt' }],
  qdrant: [{ port: 6334, label: 'gRPC' }],
  minio: [{ port: 9001, label: 'console' }],
  nats: [{ port: 8222, label: 'monitoring' }],
  mosquitto: [{ port: 9001, label: 'WebSockets' }],
  redpanda: [{ port: 9644, label: 'admin API' }],
  cockroachdb: [{ port: 8180, label: 'console' }],
  mailpit: [{ port: 8025, label: 'web inbox' }],
  'otel-lgtm': [{ port: 4317, label: 'OTLP gRPC' }, { port: 3300, label: 'Grafana' }],
  temporal: [{ port: 8233, label: 'web UI' }],
  'supabase-local': [
    { port: 54322, label: 'Postgres' }, { port: 54323, label: 'Studio' }, { port: 54324, label: 'mail' }, { port: 54327, label: 'analytics' }
  ],
  'firebase-emulator': [
    { port: 4400, label: 'hub' }, { port: 4500, label: 'logging' }, { port: 9099, label: 'Auth' },
    { port: 8280, label: 'Firestore' }, { port: 9150, label: 'Firestore WebSocket' }, { port: 9199, label: 'Storage' }
  ]
}

const databaseLabel = (db: ProjectSettings['databases'][number]) => db.customName || db.type

/** Every host-published port declared by a blueprint, in a stable order. */
export function collectPortUses(settings: ProjectSettings): PortUse[] {
  const uses: PortUse[] = []
  for (const app of settings.apps) {
    if (app.port > 0) uses.push({ port: app.port, owner: app.folderName, kind: 'app', ownerId: app.id })
  }
  for (const db of settings.databases.filter(item => item.enabled)) {
    const definition = DATABASE_CATALOG.find(item => item.id === db.type)
    const runsInDocker = !definition?.isCloud || Boolean(definition.imageTag)
    if (!runsInDocker) continue
    const ownerId = db.id || db.type
    if (db.port > 0) uses.push({ port: db.port, owner: databaseLabel(db), kind: 'database', ownerId })
    for (const extra of DATABASE_EXTRA_PORTS[db.type] || []) {
      uses.push({ port: extra.port, owner: `${databaseLabel(db)} ${extra.label}`, kind: 'database-extra', ownerId })
    }
    if (db.adminUi && db.adminUiPort) uses.push({ port: db.adminUiPort, owner: `${databaseLabel(db)} admin UI`, kind: 'admin-ui', ownerId })
  }
  if (settings.proxy && settings.proxy.type !== 'none' && settings.proxy.httpPort > 0) {
    uses.push({ port: settings.proxy.httpPort, owner: `${settings.proxy.type} proxy`, kind: 'proxy' })
  }
  return uses
}

/** Next free port at or above `start` (wrapping into the unprivileged range), skipping `taken`. */
export function suggestFreePort(start: number, taken: Set<number>): number {
  let candidate = Math.max(start + 1, 1024)
  while (taken.has(candidate) && candidate < 65535) candidate++
  return candidate
}

/** Ports claimed by more than one service. Each conflict lists every owner. */
export function findPortConflicts(settings: ProjectSettings): PortConflict[] {
  const uses = collectPortUses(settings)
  const byPort = new Map<number, PortUse[]>()
  for (const use of uses) byPort.set(use.port, [...(byPort.get(use.port) || []), use])
  const taken = new Set(byPort.keys())
  const conflicts: PortConflict[] = []
  for (const [port, owners] of byPort) {
    if (owners.length < 2) continue
    const suggestion = suggestFreePort(port, taken)
    taken.add(suggestion)
    conflicts.push({ port, owners, suggestion })
  }
  return conflicts.sort((a, b) => a.port - b.port)
}

/** One-line description, e.g. `Port 8080 is used by "api" and "pgadmin UI"`. */
export function describePortConflict(conflict: PortConflict): string {
  const names = conflict.owners.map(owner => `"${owner.owner}"`)
  const list = names.length > 2 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names.join(' and ')
  return `Port ${conflict.port} is used by ${list}. Try ${conflict.suggestion} for "${conflict.owners[conflict.owners.length - 1].owner}".`
}

/** Ports the operating system or common tools tend to claim; only a warning. */
const COMMONLY_CLAIMED: Record<number, string> = {
  22: 'SSH', 25: 'SMTP', 53: 'DNS', 111: 'rpcbind', 135: 'Windows RPC', 139: 'NetBIOS', 445: 'SMB',
  631: 'CUPS printing', 3389: 'Remote Desktop', 5353: 'mDNS', 5000: 'AirPlay Receiver on macOS', 7000: 'AirPlay Receiver on macOS'
}

/** Warnings for privileged or commonly OS-owned ports. Never blocks scaffolding. */
export function findReservedPortWarnings(settings: ProjectSettings): string[] {
  const warnings: string[] = []
  for (const use of collectPortUses(settings)) {
    if (use.kind === 'proxy' && use.port < 1024) continue
    if (use.port < 1024) warnings.push(`Port ${use.port} (${use.owner}) is privileged; binding it needs root or an elevated shell.`)
    else if (COMMONLY_CLAIMED[use.port]) warnings.push(`Port ${use.port} (${use.owner}) is commonly used by ${COMMONLY_CLAIMED[use.port]}.`)
  }
  return warnings
}

/** Points one port owner at a new port in a mutable blueprint copy. Fixed extra ports cannot move. */
function setOwnerPort(next: ProjectSettings, owner: PortUse, port: number): boolean {
  if (owner.kind === 'app') {
    const app = next.apps.find(item => item.id === owner.ownerId)
    if (app) { app.port = port; return true }
  } else if (owner.kind === 'database') {
    const db = next.databases.find(item => (item.id || item.type) === owner.ownerId)
    if (db) { db.port = port; return true }
  } else if (owner.kind === 'admin-ui') {
    const db = next.databases.find(item => (item.id || item.type) === owner.ownerId)
    if (db) { db.adminUiPort = port; return true }
  } else if (owner.kind === 'proxy') {
    next.proxy.httpPort = port
    return true
  }
  return false
}

/** Applies each conflict's suggestion to the last owner of that port. Returns a patched copy. */
export function applyPortSuggestions(settings: ProjectSettings, conflicts = findPortConflicts(settings)): ProjectSettings {
  const next: ProjectSettings = JSON.parse(JSON.stringify(settings))
  for (const conflict of conflicts) setOwnerPort(next, conflict.owners[conflict.owners.length - 1], conflict.suggestion)
  return next
}

export interface PortMove {
  owner: PortUse
  from: number
  to: number
}

/** Where to start looking for a replacement: the next port up, or 8080 for a privileged proxy port. */
function replacementStart(use: PortUse): number {
  if (use.port < 1024) return use.kind === 'proxy' ? 8080 : 1024
  return use.port + 1
}

/**
 * Plans a move for every blueprint port that is busy on this machine. Each replacement is the
 * next port that the blueprint does not use and that `probe` reports free. Fixed extra ports
 * (e.g. the RabbitMQ management UI) are set in the image and are returned in `stuck` instead.
 * `probe` receives candidate ports and returns the ones in use.
 */
export async function planMachinePortMoves(
  settings: ProjectSettings,
  busy: Iterable<number>,
  probe: (ports: number[]) => Promise<Set<number>>
): Promise<{ moves: PortMove[]; stuck: PortUse[] }> {
  const busyPorts = new Set(busy)
  const uses = collectPortUses(settings)
  const taken = new Set([...uses.map(use => use.port), ...busyPorts])
  const moves: PortMove[] = []
  const stuck: PortUse[] = []
  for (const use of uses.filter(item => busyPorts.has(item.port))) {
    if (use.kind === 'database-extra') { stuck.push(use); continue }
    let candidate = replacementStart(use)
    let found: number | undefined
    while (found === undefined && candidate < 65535) {
      const batch: number[] = []
      while (batch.length < 10 && candidate < 65535) {
        if (!taken.has(candidate)) batch.push(candidate)
        candidate++
      }
      if (batch.length === 0) break
      const inUse = await probe(batch)
      found = batch.find(port => !inUse.has(port))
      batch.forEach(port => { if (inUse.has(port)) taken.add(port) })
    }
    if (found === undefined) { stuck.push(use); continue }
    taken.add(found)
    moves.push({ owner: use, from: use.port, to: found })
  }
  return { moves, stuck }
}

/** Applies planned moves to a copy of the blueprint. */
export function applyPortMoves(settings: ProjectSettings, moves: PortMove[]): ProjectSettings {
  const next: ProjectSettings = JSON.parse(JSON.stringify(settings))
  for (const move of moves) setOwnerPort(next, move.owner, move.to)
  return next
}
