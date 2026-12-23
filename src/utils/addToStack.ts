import type { CartApp, DatabaseType, LanguageFlavor, SelectedDatabase, TechItem } from '../types'
import { DATABASE_CATALOG } from '../data/databases'

const newId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`

function usedPorts(apps: CartApp[], databases: SelectedDatabase[]): Set<number> {
  const ports = new Set<number>()
  for (const app of apps) if (app.port > 0) ports.add(app.port)
  for (const db of databases) {
    if (!db.enabled) continue
    if (db.port > 0) ports.add(db.port)
    if (db.adminUiPort) ports.add(db.adminUiPort)
  }
  return ports
}

export function nextFreePort(start: number, apps: CartApp[], databases: SelectedDatabase[]): number {
  if (start <= 0) return 0
  const used = usedPorts(apps, databases)
  let port = start
  while (used.has(port)) port++
  return port
}

/** New apps for `techs`, each with a folder name and port nothing else in the stack uses. */
export function createApps(techs: TechItem[], apps: CartApp[], databases: SelectedDatabase[], flavor: LanguageFlavor): CartApp[] {
  const added: CartApp[] = []
  for (const tech of techs) {
    const existing = [...apps, ...added]
    const base = tech.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    let folderName = base
    for (let index = 1; existing.some(app => app.folderName === folderName); index++) folderName = `${base}-${index}`
    added.push({
      id: newId('app'),
      folderName,
      role: tech.role,
      techId: tech.id,
      port: nextFreePort(tech.defaultPort, existing, databases),
      runMode: tech.hostOnly ? 'host' : 'docker',
      routePrefix: tech.role === 'frontend' ? '/' : `/${folderName}`,
      flavor: tech.supportsFlavor ? flavor : undefined
    })
  }
  return added
}

export function createDatabase(type: DatabaseType, apps: CartApp[], databases: SelectedDatabase[]): SelectedDatabase {
  const option = DATABASE_CATALOG.find(item => item.id === type)
  const count = databases.filter(db => db.enabled && db.type === type).length
  return {
    id: newId(type),
    type,
    enabled: true,
    port: nextFreePort(option?.defaultPort || 0, apps, databases),
    customName: count ? `${option?.name || type} #${count + 1}` : option?.name,
    assignedAppId: 'global',
    sqliteStorage: type === 'sqlite' ? 'shared-volume' : undefined
  }
}
