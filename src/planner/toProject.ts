import type { CartApp, DatabaseType, ProjectSettings, SelectedDatabase, TechItem } from '../types'
import { createApps, createDatabase } from '../utils/addToStack'
import { resolveStructurePaths } from '../data/structurePresets'
import { roleOf, techById, type Stack } from './engine'
import { PROXY_NODE_ID } from './fromProject'
import { databaseNodeId, ensureDatabaseIds, resolveHostingType, toProjectPlan, type ProjectPlan } from './projectPlan'

export interface ProjectChangeResult {
  settings: ProjectSettings & { plan?: ProjectPlan }
  warnings: string[]
}

const envVarFor = (folderName: string) => `${folderName.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^(\d)/, '_$1')}_URL`

/**
 * Compares the planner `Stack` before and after a change and updates `ProjectSettings`
 * while preserving everything the canvas does not own (folders, ports, variables, etc.).
 */
export function applyCanvasChange(
  current: ProjectSettings & { plan?: ProjectPlan },
  before: Stack,
  after: Stack
): ProjectChangeResult {
  const warnings: string[] = []
  let apps: CartApp[] = current.apps.map(app => ({ ...app, connections: app.connections ? app.connections.map(c => ({ ...c })) : undefined }))
  let databases: SelectedDatabase[] = ensureDatabaseIds(current.databases).map(db => ({ ...db }))
  let proxy = { ...current.proxy }

  const beforeNodes = new Map(before.nodes.map(node => [node.id, node]))
  const afterNodes = new Map(after.nodes.map(node => [node.id, node]))

  // Track any temp node id -> real project id remapping for newly added apps/databases.
  const idMap = new Map<string, string>()

  // 1. Removed real parts
  for (const [id, node] of beforeNodes) {
    if (afterNodes.has(id)) continue
    if (node.kind === 'tech') {
      apps = apps.filter(app => app.id !== id)
      apps = apps.map(app => (app.connections ? { ...app, connections: app.connections.filter(c => c.targetAppId !== id) } : app))
      databases = databases.map(db => (db.assignedAppId === id ? { ...db, assignedAppId: 'global' } : db))
    } else if (node.kind === 'db') {
      databases = databases.filter((db, index) => databaseNodeId(db, index) !== id)
    } else if (node.kind === 'proxy') {
      proxy = { ...proxy, type: 'none' }
    }
  }

  // 2. Added real parts
  const afterProxies = after.nodes.filter(node => node.kind === 'proxy')
  if (afterProxies.length > 1) {
    warnings.push('A project can only have one gateway. Extra gateways were ignored.')
  }
  for (const node of after.nodes) {
    if (beforeNodes.has(node.id)) continue
    if (node.kind === 'tech') {
      const tech = techById.get(node.ref) as TechItem | undefined
      if (!tech) continue
      const [created] = createApps([tech], apps, databases, 'typescript')
      // Preserve the planner node id if it already looks unique, otherwise keep created.id and remap.
      idMap.set(node.id, created.id)
      apps.push(created)
    } else if (node.kind === 'db') {
      const created = createDatabase(node.ref as DatabaseType, apps, databases)
      idMap.set(node.id, created.id!)
      databases.push(created)
    } else if (node.kind === 'proxy') {
      if (proxy.type !== 'none' && node.id !== PROXY_NODE_ID) {
        warnings.push('A project already has a gateway. Replace it on the Gateway page.')
      } else {
        proxy = { type: node.ref as ProjectSettings['proxy']['type'], httpPort: proxy.httpPort || 80 }
        idMap.set(node.id, PROXY_NODE_ID)
      }
    }
  }

  // Rewrite remapped ids in the saved plan so positions/edges stay attached to the real project ids.
  const mappedId = (id: string) => idMap.get(id) ?? id
  const normalizedAfter: Stack = idMap.size
    ? {
        ...after,
        nodes: after.nodes
          .filter(node => node.kind !== 'proxy' || !afterNodes.has(PROXY_NODE_ID) || node.id === PROXY_NODE_ID)
          .filter((node, i, list) => node.kind !== 'proxy' || list.findIndex(item => item.kind === 'proxy') === i)
          .map(node => ({ ...node, id: mappedId(node.id) })),
        edges: after.edges.map(edge => ({ ...edge, from: mappedId(edge.from), to: mappedId(edge.to) }))
      }
    : after

  // 3. Sync app hosting when a node host or the default stack host changed on the canvas
  const scenarioHostChanged = before.scenario.host !== normalizedAfter.scenario.host
  for (const node of normalizedAfter.nodes) {
    if (node.kind !== 'tech') continue
    const prev = beforeNodes.get(node.id)
    if (prev?.host !== node.host || (scenarioHostChanged && !node.host)) {
      const hosting = resolveHostingType(normalizedAfter, node.host ?? normalizedAfter.scenario.host)
      apps = apps.map(app => (app.id === node.id ? { ...app, hosting } : app))
    }
  }

  // 4. Sync app-to-app connections when edges between tech nodes changed
  const appIds = new Set(apps.map(app => app.id))
  const edgeKey = (from: string, to: string) => `${from}->${to}`
  const beforeAppEdges = new Set(before.edges.filter(e => beforeNodes.get(e.from)?.kind === 'tech' && beforeNodes.get(e.to)?.kind === 'tech').map(e => edgeKey(e.from, e.to)))
  const afterAppEdges = new Set(normalizedAfter.edges.filter(e => appIds.has(e.from) && appIds.has(e.to)).map(e => edgeKey(e.from, e.to)))

  if (beforeAppEdges.size !== afterAppEdges.size || [...beforeAppEdges].some(k => !afterAppEdges.has(k))) {
    const appById = new Map(apps.map(app => [app.id, app]))
    apps = apps.map(app => {
      const existing = app.connections ?? []
      // Keep existing connections that are still present on the canvas.
      const kept = existing.filter(conn => afterAppEdges.has(edgeKey(app.id, conn.targetAppId)))
      const keptTargets = new Set(kept.map(conn => conn.targetAppId))
      const added = normalizedAfter.edges
        .filter(edge => edge.from === app.id && appIds.has(edge.to) && !keptTargets.has(edge.to))
        .map(edge => {
          const target = appById.get(edge.to)!
          return { targetAppId: target.id, envVar: envVarFor(target.folderName), protocol: 'http' as const }
        })
      const nextConns = [...kept, ...added]
      return { ...app, connections: nextConns.length ? nextConns : undefined }
    })
  }

  // 5. Sync database ownership when edges to a database changed
  const isolation = resolveStructurePaths(current).databaseIsolation
  const serverApps = apps.filter(app => roleOf({ kind: 'tech', ref: app.techId }) === 'server')
  const backendApps = serverApps.filter(app => techById.get(app.techId)?.role === 'backend')
  const defaultCallers = (isolation === 'centralized' ? (backendApps.length ? backendApps : serverApps) : apps).map(app => app.id)

  databases = databases.map((db, index) => {
    const id = databaseNodeId(db, index)
    if (!beforeNodes.has(id)) return db
    const prevCallers = before.edges.filter(e => e.to === id && beforeNodes.get(e.from)?.kind === 'tech').map(e => e.from).sort()
    const nextCallers = normalizedAfter.edges.filter(e => e.to === id && appIds.has(e.from)).map(e => e.from).sort()
    if (prevCallers.join() === nextCallers.join()) return db
    if (nextCallers.length === 0) return { ...db, assignedAppId: 'global' }
    if (nextCallers.length === 1) return { ...db, assignedAppId: nextCallers[0] }
    const coversAll = defaultCallers.length > 0 && defaultCallers.every(appId => nextCallers.includes(appId))
    if (coversAll || nextCallers.length === apps.length) return { ...db, assignedAppId: 'global' }
    warnings.push(`${db.customName || db.type} cannot be assigned to only some apps. Assign it to one app or leave it shared.`)
    return db
  })

  return {
    settings: {
      ...current,
      apps,
      databases,
      proxy,
      plan: toProjectPlan(normalizedAfter)
    },
    warnings
  }
}
