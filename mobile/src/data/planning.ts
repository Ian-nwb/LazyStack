/**
 * Figures for planning: memory, uptime and effort. They come from StackForge (github.com/Ian-nwb/System-Design-software)
 * and are rough estimates, not measurements. The app says so wherever it shows them. Hosts are in hosts.ts, cities in
 * places.ts, and people, networks and conditions in environment.ts.
 */
import { DATABASE_CATALOG } from '../../../src/data/databases'
import { TECH_CATALOG } from '../../../src/data/frameworks'

export const OS_MB = 300
export const RAM_HEADROOM = 1.2
export const EGRESS_USD_PER_GB = 0.09

/** Extra time for one call between two parts, both ways, in ms. */
export const DISTANCES = { near: { label: 'Same place', ms: 0.5 }, zones: { label: 'Same region', ms: 1.5 }, regions: { label: 'Other region', ms: 40 } } as const
export type Distance = keyof typeof DISTANCES
/** Between two hosts when nobody said where they are. */
export const OTHER_HOST_MS = 24
/** Between two providers in the same city. */
export const OTHER_PROVIDER_MS = 1.5

// ---------------------------------------------------------------- traffic
export const APP_TYPES = [
  { id: 'crud', label: 'Everyday app', about: 'People create, view and edit records: bookings, dashboards, small shops.', reads: 0.7, slow: 300 },
  { id: 'read', label: 'Mostly reading', about: 'Many people view the same content: blogs, news, catalogs.', reads: 0.95, slow: 300 },
  { id: 'write', label: 'Mostly writing', about: 'Data mostly arrives: orders, payments, logs, tracking, sensors.', reads: 0.3, slow: 300 },
  { id: 'search', label: 'Search', about: 'People type and filter to find things: marketplaces, job boards.', reads: 0.85, slow: 500 },
  { id: 'live', label: 'Live', about: 'Updates appear at once: chat, live scores, multiplayer, shared editing.', reads: 0.5, slow: 150 }
] as const
/** Someone who is using the app sends a request about every two seconds. */
export const RPS_PER_PERSON = 0.5

// ---------------------------------------------------------------- devices
/** `rtt` in ms, `mbps` as downloaded, `cpu` in ms to run 1 KB of JavaScript. */
export interface Link { rtt: number; mbps: number; cpu: number }
/** Without a network on the canvas: a laptop on broadband for pages, a phone on mobile data for apps. */
export const LAPTOP: Link = { rtt: 30, mbps: 50, cpu: 0.5 }
export const PHONE: Link = { rtt: 55, mbps: 15, cpu: 1 }
export const APP_JS_KB = 90
export const PAGE_KB = 120
/** Google's limits for Web Vitals; app launch follows Android's advice. In ms: good, poor. */
export const LIMITS = { load: [2500, 4000], tap: [200, 500], launch: [2000, 4000] } as const

const NATIVE: Array<[RegExp, number, number]> = [[/^swiftui/, 280, 10], [/^android-compose|^arkui/, 420, 12], [/^dart-flutter/, 480, 20], [/react-native|^lynx|^hippy/, 650, 28], [/maui/, 850, 35], [/ionic|capacitor/, 950, 15]]
/** Cold start and download size of an installed app, or null for a page in the browser. */
export function nativeApp(techId: string): { launchMs: number; appMb: number } | null {
  const role = TECH_CATALOG.find(tech => tech.id === techId)?.role
  if (role !== 'desktop-mobile') return null
  const found = NATIVE.find(([re]) => re.test(techId))
  return { launchMs: found?.[1] ?? 600, appMb: found?.[2] ?? 25 }
}
const BUNDLES: Array<[RegExp, number, number]> = [
  [/qwik/, 2, 30], [/svelte/, 8, 45], [/solid/, 9, 45], [/preact|alpine|inferno|lit-/, 12, 50], [/htmx|vanilla|elm/, 14, 30], [/astro|eleventy|hugo|jekyll|vitepress|docusaurus|mkdocs/, 10, 25],
  [/vue|nuxt|quasar/, 38, 80], [/angular/, 150, 140], [/next|react|remix|gatsby|vike|tanstack|redwood|blitz|modernjs|umi|ember|payload/, 85, 110], [/blazor/, 2100, 520], [/leptos|yew|dioxus|kotlin-js/, 220, 90]
]
/** Framework code in KB, and time to draw the first view. */
export const pageWeight = (techId: string, fullStack: boolean): { kb: number; drawMs: number } => { const found = BUNDLES.find(([re]) => re.test(techId)); return { kb: found?.[1] ?? (fullStack ? 70 : 60), drawMs: found?.[2] ?? 90 } }

// ---------------------------------------------------------------- memory, cold start, effort
/** Memory of one copy in MB, cold start in ms, code to write compared with TypeScript, and comfort out of 10. */
interface Effort { mb: number; coldMs: number; code: number; dx: number }
const e = (mb: number, coldMs: number, code: number, dx: number): Effort => ({ mb, coldMs, code, dx })
const LANGUAGES: Array<[RegExp, Effort]> = [
  [/^(js|typescript|javascript|node|assemblyscript|deno|bun)/i, e(90, 250, 1, 8)], [/^python/i, e(110, 350, 0.85, 8)], [/^rust/i, e(40, 8, 1.6, 5)], [/^go$/i, e(50, 15, 1.1, 7)], [/^java$/i, e(420, 1800, 1.5, 6)], [/^php/i, e(90, 200, 0.9, 7)], [/^dart/i, e(70, 90, 1.1, 8)],
  [/^kotlin/i, e(380, 1500, 1.2, 8)], [/^ruby/i, e(140, 450, 0.8, 9)], [/^(c#|f#|visual basic)/i, e(150, 600, 1.2, 8)], [/^groovy/i, e(450, 2000, 1.1, 6)], [/^swift/i, e(70, 60, 1.3, 6)], [/^c\+\+$/i, e(35, 10, 2, 3)], [/^c$/i, e(20, 5, 2.6, 2)], [/^goose/i, e(70, 120, 1.4, 3)],
  [/^html/i, e(10, 0, 0.7, 7)], [/^r$/i, e(220, 900, 1, 6)], [/^arkts/i, e(120, 150, 1.3, 4)], [/^assembly$/i, e(4, 2, 6, 1)], [/^bash/i, e(15, 40, 1.6, 3)], [/^clojure/i, e(480, 3500, 1, 6)], [/^crystal/i, e(45, 12, 1.1, 6)], [/^elixir/i, e(140, 400, 1.2, 8)], [/^elm/i, e(10, 0, 1.4, 7)], [/^erlang/i, e(120, 350, 1.5, 5)],
  [/^gleam/i, e(100, 300, 1.3, 6)], [/^haskell/i, e(60, 50, 1.8, 4)], [/^julia/i, e(300, 4000, 1.2, 5)], [/^lua/i, e(30, 5, 1.1, 5)], [/^moonbit/i, e(25, 6, 1.5, 3)], [/^nim/i, e(30, 8, 1.2, 5)], [/^object pascal/i, e(40, 10, 1.5, 4)], [/^ocaml/i, e(45, 12, 1.4, 4)], [/^perl/i, e(70, 80, 1.2, 4)], [/^scala/i, e(450, 2200, 1.4, 5)],
  [/^sql/i, e(30, 50, 0.8, 6)], [/^v$/i, e(30, 8, 1.2, 4)], [/^zig/i, e(15, 4, 2, 3)], [/^cangjie/i, e(60, 40, 1.5, 4)]
]
const FRAMEWORKS: Array<[RegExp, Partial<Effort>]> = [
  [/bun|hono|elysia/, { mb: 55, coldMs: 40 }], [/^deno/, { mb: 70, coldMs: 60 }], [/nestjs|adonis|strapi|directus|payload|feathers|midway|encore/, { mb: 160 }], [/nextjs|nuxt|remix|sveltekit|tanstack|solid-start|redwood|blitz|modernjs|vike/, { mb: 140 }],
  [/^java-spring/, { mb: 480, coldMs: 2400 }], [/quarkus|micronaut/, { mb: 110, coldMs: 350 }], [/vertx|javalin|dubbo/, { mb: 200, coldMs: 900 }], [/django|flask|pyramid|streamlit|gradio|dash|reflex|nicegui/, { mb: 150 }], [/wordpress/, { mb: 120 }]
]
const techs = new Map(TECH_CATALOG.map(tech => [tech.id, tech]))
export function effortOf(techId: string): Effort {
  const language = techs.get(techId)?.language ?? ''
  return { ...(LANGUAGES.find(([re]) => re.test(language))?.[1] ?? e(100, 300, 1.2, 6)), ...(FRAMEWORKS.find(([re]) => re.test(techId))?.[1] ?? {}) }
}

/** Memory in MB, days to set up, and for hosted services the monthly price. */
export interface Service { mb: number; days: number; low: number; high: number; managed: boolean; containers: number }
const s = (mb: number, days: number, more: Partial<Service> = {}): Service => ({ mb, days, low: 0, high: 0, managed: false, containers: 1, ...more })
const cloud = (days: number, low: number, high: number): Service => s(0, days, { low, high, managed: true, containers: 0 })
const SERVICES: Record<string, Service> = {
  postgres: s(256, 0.5), pgvector: s(256, 0.5), timescaledb: s(300, 0.5), mysql: s(400, 0.5), mariadb: s(350, 0.5), sqlite: s(5, 0.1, { containers: 0 }), scylladb: s(1500, 1.5), cockroachdb: s(1200, 1.5), mongodb: s(600, 0.5), surrealdb: s(300, 0.6), 'dynamodb-local': s(300, 0.5), clickhouse: s(1000, 0.8), influxdb: s(300, 0.5), neo4j: s(1500, 1), qdrant: s(300, 0.4),
  redis: s(60, 0.2), valkey: s(60, 0.2), memcached: s(50, 0.2), dragonfly: s(80, 0.2), meilisearch: s(400, 0.4), opensearch: s(1500, 1.2), typesense: s(300, 0.4), elasticsearch: s(2000, 1.2), minio: s(300, 0.3), seaweedfs: s(250, 0.5), rabbitmq: s(250, 0.6), kafka: s(1000, 1.5), mosquitto: s(15, 0.2), redpanda: s(500, 0.8), nats: s(40, 0.3),
  keycloak: s(800, 1.5), mailpit: s(30, 0.1), localstack: s(600, 0.5), 'otel-lgtm': s(1500, 1), temporal: s(700, 1.5), ollama: s(6000, 0.5), 'firebase-emulator': s(800, 0.3), 'supabase-local': s(1500, 0.8, { containers: 8 }), appwrite: s(1200, 0.6, { containers: 6 }), pocketbase: s(30, 0.1),
  supabase: cloud(0.3, 0, 75), firebase: cloud(0.3, 0, 60), convex: cloud(0.2, 0, 50), planetscale: cloud(0.3, 5, 80), neon: cloud(0.2, 0, 70), turso: cloud(0.2, 0, 30), upstash: cloud(0.1, 0, 25),
  nginx: s(25, 0.4), apache: s(90, 0.5), caddy: s(45, 0.2), traefik: s(90, 0.5)
}
export const serviceOf = (id: string): Service => SERVICES[id] ?? s(200, 0.5)
export const missingServices = () => DATABASE_CATALOG.map(db => db.id as string).filter(id => !SERVICES[id])

export const TEAMS = { solo: { label: 'Just me', times: 1, extra: 0.12, perContainer: 0.04 }, small: { label: '2 to 4 people', times: 0.55, extra: 0.06, perContainer: 0.015 }, senior: { label: 'Senior team', times: 0.4, extra: 0.03, perContainer: 0 } } as const
export type Team = keyof typeof TEAMS

/** Share of the time one copy is up. */
export const UPTIME = { app: 0.995, data: 0.995, queue: 0.997, proxy: 0.998, file: 0.999, managed: 0.9995, serverless: 0.9995, server: 0.999, /** A hosted database without its standby. */ managedAlone: 0.999 }
