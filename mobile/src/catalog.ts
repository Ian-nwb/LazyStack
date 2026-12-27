import { ARCHITECTURE_PRESETS } from '../../src/data/structurePresets'
import { DATABASE_CATALOG } from '../../src/data/databases'
import { TECH_CATALOG } from '../../src/data/frameworks'
import { TESTING_TOOLS } from '../../src/data/testingTools'
import { PROXIES } from '../../src/planner/data/databases'
import { BENCH } from '../../src/planner/engine'

export type Shelf = 'backend' | 'fullstack' | 'frontend' | 'device' | 'worker' | 'database' | 'cache' | 'service' | 'proxy' | 'layout' | 'test'
export interface Entry { id: string; kind: 'tech' | 'db' | 'proxy' | 'layout' | 'test'; shelf: Shelf; name: string; sub: string; text: string; href: string; rps?: number }

export const SHELVES: [Shelf, string][] = [
  ['backend', 'Backends'], ['fullstack', 'Full-stack'], ['frontend', 'Frontends and sites'], ['device', 'Mobile and desktop'], ['worker', 'Workers and scripts'],
  ['database', 'Databases'], ['cache', 'Cache and queues'], ['service', 'Search, files, auth and tools'], ['proxy', 'Proxies'], ['layout', 'Project layouts'], ['test', 'Testing tools']
]
const TECH_SHELF: Record<string, Shelf> = { backend: 'backend', fullstack: 'fullstack', frontend: 'frontend', 'static-site': 'frontend', 'desktop-mobile': 'device', worker: 'worker', other: 'worker' }
const DB_SHELF: Record<string, Shelf> = { cache: 'cache', 'message-broker': 'cache', workflow: 'cache', search: 'service', storage: 'service', auth: 'service', devtools: 'service', observability: 'service', ai: 'service' }
export const DB_KIND: Record<string, string> = { relational: 'Relational', embedded: 'Embedded', document: 'Document', cache: 'Cache', olap: 'Analytics and time series', graph: 'Graph', vector: 'Vector search', search: 'Search', storage: 'Files', 'message-broker': 'Messages', auth: 'Login', devtools: 'Development tool', 'key-value': 'Key and value', observability: 'Monitoring', ai: 'AI', workflow: 'Workflows', baas: 'Backend as a service', 'cloud-db': 'Hosted database' }

export const ENTRIES: Entry[] = [
  ...TECH_CATALOG.map((tech): Entry => ({ id: tech.id, kind: 'tech', shelf: TECH_SHELF[tech.role] || 'worker', name: tech.name, sub: tech.language, text: `${tech.name} ${tech.language} ${tech.description} ${tech.id}`.toLowerCase(), href: `#/tech/${tech.id}`, rps: BENCH[tech.id]?.json })),
  ...DATABASE_CATALOG.map((db): Entry => ({ id: db.id, kind: 'db', shelf: DB_SHELF[db.category] || 'database', name: db.name, sub: DB_KIND[db.category] || db.category, text: `${db.name} ${db.description} ${db.id} ${db.category}`.toLowerCase(), href: `#/db/${db.id}` })),
  ...PROXIES.map((proxy): Entry => ({ id: proxy.id, kind: 'proxy', shelf: 'proxy', name: proxy.name, sub: 'Reverse proxy', text: `${proxy.name} ${proxy.use} proxy load balancer gateway`.toLowerCase(), href: `#/proxy/${proxy.id}` })),
  ...ARCHITECTURE_PRESETS.map((layout): Entry => ({ id: layout.id, kind: 'layout', shelf: 'layout', name: layout.name, sub: layout.tagline, text: `${layout.name} ${layout.description} architecture layout`.toLowerCase(), href: `#/layout/${layout.id}` })),
  ...TESTING_TOOLS.map((tool): Entry => ({ id: tool.id, kind: 'test', shelf: 'test', name: tool.name, sub: tool.description, text: `${tool.name} ${tool.description} ${tool.category} test`.toLowerCase(), href: `#/test/${tool.id}` }))
]
/** Every word must appear; names that begin with the search come first. */
export function find(query: string, entries = ENTRIES): Entry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return entries
  const rank = (entry: Entry) => { const name = entry.name.toLowerCase(); return name.startsWith(words[0]) ? 0 : new RegExp(`\\b${words[0].replace(/[^a-z0-9]/g, '')}`).test(name) ? 1 : name.includes(words[0]) ? 2 : 3 }
  return entries.filter(entry => words.every(word => entry.text.includes(word))).sort((a, b) => rank(a) - rank(b))
}
