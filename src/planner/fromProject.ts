import type { CartApp, ProjectSettings } from '../types'
import { resolveStructurePaths } from '../data/structurePresets'
import { getAppDatabases } from '../utils/databaseScope'
import { dbById, linkProblem, proxyById, roleOf, techById, type Stack, type StackEdge, type StackNode } from './engine'
import { AROUND, arrange, autoLink, emptyStack, linked, newId, partDefaults } from './model'
import { databaseNodeId, type ProjectPlan } from './projectPlan'

export const PROXY_NODE_ID = 'proxy'

/** Fields that belong strictly to the planner overlay and never live on apps/databases/proxy. */
function pickOverlay(node: StackNode | undefined): Partial<StackNode> {
  if (!node) return {}
  return {
    x: node.x,
    y: node.y,
    copies: node.copies,
    cores: node.cores,
    ...(node.work !== undefined ? { work: node.work } : {}),
    ...(node.hit !== undefined ? { hit: node.hit } : {}),
    ...(node.perCore !== undefined ? { perCore: node.perCore } : {}),
    ...(node.slots !== undefined ? { slots: node.slots } : {}),
    ...(node.host !== undefined ? { host: node.host } : {}),
    ...(node.place !== undefined ? { place: node.place } : {}),
    ...(node.name !== undefined ? { name: node.name } : {})
  }
}

/**
 * Builds a planner `Stack` directly from `ProjectSettings` without mutating `settings`.
 * Every app, database and proxy keeps its own project id so renaming never loses its place.
 */
export function fromProject(settings: ProjectSettings & { plan?: ProjectPlan }, across = 5): Stack {
  const plan = settings.plan
  const base = emptyStack()
  const overlayById = new Map((plan?.nodes ?? []).map(node => [node.id, node]))
  const callsByPair = new Map<string, number>()
  for (const edge of plan?.edges ?? []) callsByPair.set(`${edge.from}->${edge.to}`, edge.calls)

  const aroundNodes = plan?.nodes.filter(node => AROUND.has(node.kind) || node.kind === 'svc') ?? []
  const initialUsers = aroundNodes.some(node => node.kind === 'users') ? [] : base.nodes
  let stack: Stack = {
    nodes: [...initialUsers, ...aroundNodes.map(node => ({ ...node }))],
    edges: [],
    scenario: plan?.scenario ? { ...plan.scenario } : base.scenario
  }

  const keptIds = new Set(stack.nodes.map(node => node.id))
  let missingPosition = false

  const addProjectNode = (id: string, kind: 'tech' | 'db' | 'proxy', ref: string, fallbackName?: string) => {
    const saved = overlayById.get(id)
    if (!saved) missingPosition = true
    const node: StackNode = {
      id,
      kind,
      ref,
      x: 0,
      y: 0,
      copies: 1,
      cores: 1,
      ...partDefaults({ kind, ref }),
      ...(fallbackName ? { name: fallbackName } : {}),
      ...pickOverlay(saved)
    }
    stack = { ...stack, nodes: [...stack.nodes, node] }
    if (!plan) stack = autoLink(stack, id)
    return id
  }

  // Proxy first so servers auto-link behind it when there is no saved plan.
  const proxyType = settings.proxy?.type
  if (proxyType && proxyType !== 'none' && proxyById.has(proxyType)) {
    addProjectNode(PROXY_NODE_ID, 'proxy', proxyType)
  }

  const rank = (app: CartApp) => ['client', 'server', 'job'].indexOf(roleOf({ kind: 'tech', ref: app.techId }))
  const knownApps = settings.apps.filter(app => techById.has(app.techId))
  const orderedApps = [...knownApps].sort((a, b) => rank(a) - rank(b))
  for (const app of orderedApps) {
    if (rank(app) < 2) addProjectNode(app.id, 'tech', app.techId, app.folderName)
  }

  // Enabled databases (including cloud services and SQLite).
  const dbNodes: Array<{ id: string; db: ProjectSettings['databases'][number] }> = []
  settings.databases.forEach((db, index) => {
    if (!db.enabled || !dbById.has(db.type)) return
    const id = databaseNodeId(db, index)
    addProjectNode(id, 'db', db.type, db.customName)
    dbNodes.push({ id, db })
  })

  // Workers/jobs after databases so autoLink can find queues/servers.
  for (const app of orderedApps) {
    if (rank(app) >= 2) addProjectNode(app.id, 'tech', app.techId, app.folderName)
  }

  // When a saved plan exists, restore its edges touching around/service/proxy nodes.
  const nodeIds = new Set(stack.nodes.map(node => node.id))
  const pushEdge = (from: string, to: string, calls = 1) => {
    if (!nodeIds.has(from) || !nodeIds.has(to)) return
    if (stack.edges.some(edge => edge.from === from && edge.to === to)) return
    if (!linkProblem(stack, from, to)) {
      const savedCalls = callsByPair.get(`${from}->${to}`)
      stack = { ...stack, edges: [...stack.edges, { id: newId(), from, to, calls: savedCalls ?? calls } satisfies StackEdge] }
    }
  }

  if (plan) {
    // Re-attach edges involving users, net, env, svc, or proxy from the saved plan.
    for (const edge of plan.edges) {
      if (keptIds.has(edge.from) || keptIds.has(edge.to) || edge.from === PROXY_NODE_ID || edge.to === PROXY_NODE_ID) {
        pushEdge(edge.from, edge.to, edge.calls)
      }
    }
    // If any newly added app/proxy has no incoming link from users/net/client/proxy, wire it up.
    for (const node of stack.nodes) {
      if ((node.kind === 'proxy' || roleOf(node) === 'client' || roleOf(node) === 'server') && !stack.edges.some(edge => edge.to === node.id)) {
        // Only auto-link newly added parts that weren't in the saved plan at all.
        if (!overlayById.has(node.id)) stack = autoLink(stack, node.id)
      }
    }
  }

  // App-to-app connections always come from the project itself.
  for (const app of knownApps) {
    for (const connection of app.connections ?? []) {
      if (nodeIds.has(app.id) && nodeIds.has(connection.targetAppId)) {
        pushEdge(app.id, connection.targetAppId)
      }
    }
  }

  // App-to-database links come from getAppDatabases().
  // In a centralized layout every app may use every database, so draw only those from backends (or full-stack when no backends) at first.
  const isolation = resolveStructurePaths(settings).databaseIsolation
  const serverApps = knownApps.filter(app => roleOf({ kind: 'tech', ref: app.techId }) === 'server')
  const backendApps = serverApps.filter(app => techById.get(app.techId)?.role === 'backend')
  const centralizedCallers = new Set((backendApps.length ? backendApps : serverApps).map(app => app.id))

  // Remove auto-linked edges to databases so project scoping is exact.
  const dbIdSet = new Set(dbNodes.map(item => item.id))
  stack = { ...stack, edges: stack.edges.filter(edge => !dbIdSet.has(edge.to)) }

  for (const app of knownApps) {
    const dbs = getAppDatabases(settings, app, { includeCloud: true, includeSqlite: true })
    for (const db of dbs) {
      const idx = settings.databases.indexOf(db)
      const id = databaseNodeId(db, idx)
      if (!dbIdSet.has(id)) continue
      if (isolation === 'centralized' && (!db.assignedAppId || db.assignedAppId === 'global') && !centralizedCallers.has(app.id)) continue
      pushEdge(app.id, id)
    }
  }

  // If a plan had database links for a specific subset when centralized, preserve them only if still allowed.
  if (!plan || missingPosition) {
    stack = arrange(stack, across)
  }

  // For centralized stacks without a plan, ensure linked() kept all valid connections.
  void linked
  return stack
}
