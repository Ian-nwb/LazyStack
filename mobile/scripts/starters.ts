/**
 * Writes what the app shows from LazyStack itself: each framework's starter (file list, main source file, commands)
 * and the logos, so the app needs no network. Run by `npm run mobile:build`; the output is not committed.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { getStarterFilesForTech } from '../../electron/scaffolding/templates/appTemplates'
import { TECH_CATALOG } from '../../src/data/frameworks'
import { getTechIconUrl } from '../../src/utils/techIcons'

const root = path.resolve('mobile')
const SOURCE = /\.(ts|tsx|js|jsx|mjs|vue|svelte|astro|py|rb|php|go|rs|java|kt|scala|clj|ex|erl|hs|ml|jl|lua|R|r|nim|cr|gleam|v|dart|goose|zig|c|cpp|cs|fs|vb|pas|cj|mbt|swift|pl|sh|sql|asm|groovy|elm|gs|html|md|ets|rune|blood|rt)$/
const ENTRY = [/(^|\/)(main|server|index|app|App|application|Program|router|Main|MainActivity|ContentView|page|plumber|worker|Application|HomeController|hello_controller|home_controller|DemoApplication|core|handler|Index)\.[a-z]+$/i]
const SKIP = /(test|spec|config|\.d\.ts|\.gradle|manifest|settings|layout|README|webpack|babel|metro|Dockerfile|vite-env)/i

/** Where the general rule picks a poor example. */
const MAIN: Record<string, string> = {
  'cpp-drogon': 'main.cc', 'python-django': 'core/views.py', 'fullstack-sveltekit': 'src/routes/+page.svelte', 'fullstack-remix': 'app/routes/_index.tsx', 'fullstack-laravel': 'routes/api.php', 'php-symfony': 'src/Controller/ApiController.php',
  'csharp-blazor': 'Pages/Counter.razor', 'csharp-razor': 'Pages/Counter.cshtml', 'csharp-maui': 'MainPage.xaml.cs', 'quasar-vite': 'src/pages/IndexPage.vue', 'svelte-vite': 'src/components/Counter.svelte', 'php-codeigniter': 'app/Controllers/Home.php',
  'php-cakephp': 'src/Controller/StatusController.php', 'php-laravel-livewire': 'app/Livewire/Counter.php', 'php-laravel-inertia': 'resources/js/Pages/Welcome.jsx', 'java-vaadin': 'src/main/java/com/lazystack/myapp/MainView.java',
  'java-springboot': 'src/main/java/com/lazystack/myapp/web/StatusController.java', 'groovy-springboot': 'src/main/groovy/com/lazystack/myapp/StatusController.groovy', 'groovy-micronaut': 'src/main/groovy/com/lazystack/myapp/StatusController.groovy',
  'groovy-grails': 'grails-app/controllers/com/lazystack/myapp/StatusController.groovy', 'java-micronaut': 'src/main/java/com/lazystack/myapp/HealthController.java', 'elixir-phoenix': 'lib/my_app_web/controllers/status_controller.ex', blitz: 'src/pages/index.tsx',
  'tanstack-start': 'src/routes/index.tsx', 'ts-adonis': 'start/routes.ts', 'node-payload': 'src/collections/Posts.ts', 'go-goravel': 'app/http/controllers/api_controller.go', 'laravel-go': 'routes/api.go', 'laravel-rust': 'src/routes/web.rs', 'rust-loco': 'src/controllers/home.rs',
  'ts-loopback': 'src/controllers/status.controller.ts', assemblyscript: 'assembly/index.ts', redwoodjs: 'web/src/pages/HomePage/HomePage.jsx', 'elm-app': 'src/Main.elm', 'erlang-cowboy': 'src/my_app_status_handler.erl', 'dart-jaspr': 'lib/components/counter.dart',
  'go-buffalo': 'actions/app.go', 'ts-nestjs': 'src/app.controller.ts', 'nextjs-trpc': 'src/server/routers/_app.ts', 'swift-vapor': 'Sources/App/routes.swift', 'angular-cli': 'src/app/app.component.ts', 'solid-start': 'src/routes/index.tsx', 'node-sails': 'api/controllers/StatusController.js'
}
/** Files that hold no code worth showing. */
const NO_CODE = new Set(['python-anvil', 'node-directus', 'mkdocs-material'])
const DEVICON = 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons'
/** Not in Devicon: from Simple Icons (CC0), coloured and committed under public/logos. The goose is LazyStack's own file, in black. */
const LOCAL_LOGOS: Record<string, string> = {
  'goose-app': 'goose-original', 'goose-http': 'goose-original', 'goose-plod': 'goose-original', 'blood-app': 'blood-original', 'rattle-app': 'rattle-original', 'node-sails': 'sails-original', 'gleam-wisp': 'gleam-simple', 'v-vweb': 'v-simple', 'groovy-springboot': 'apachegroovy-simple', 'groovy-micronaut': 'apachegroovy-simple', 'groovy-grails': 'apachegroovy-simple',
  clickhouse: 'clickhouse-simple', surrealdb: 'surrealdb-simple', meilisearch: 'meilisearch-simple', minio: 'minio-simple', scylladb: 'scylladb-simple', mosquitto: 'eclipsemosquitto-simple', cockroachdb: 'cockroachlabs-simple', opensearch: 'opensearch-simple', nats: 'natsdotio-simple',
  keycloak: 'keycloak-simple', ollama: 'ollama-simple', temporal: 'temporal-simple', planetscale: 'planetscale-simple', turso: 'turso-simple', upstash: 'upstash-simple', pocketbase: 'pocketbase-simple'
}
const SERVICE_LOGOS: Record<string, string> = {
  'ts-express': 'express', 'ts-fastify': 'fastify',
  postgres: 'postgresql', timescaledb: 'postgresql', pgvector: 'postgresql', mysql: 'mysql', mariadb: 'mariadb', sqlite: 'sqlite', mongodb: 'mongodb', redis: 'redis', neo4j: 'neo4j', rabbitmq: 'rabbitmq', kafka: 'apachekafka', influxdb: 'influxdb',
  elasticsearch: 'elasticsearch', supabase: 'supabase', 'supabase-local': 'supabase', firebase: 'firebase', 'firebase-emulator': 'firebase', 'otel-lgtm': 'grafana', 'dynamodb-local': 'dynamodb', appwrite: 'appwrite', nginx: 'nginx', apache: 'apache', traefik: 'traefikproxy'
}

/** The file that shows the framework at work: an entry point that defines a route or a component. */
function mainFile(files: Record<string, string>): string | undefined {
  const score = (name: string) => {
    const text = files[name]
    return (ENTRY.some(re => re.test(name)) ? 4 : 0) + (/health|route|get\(|Get\(|GET|component|render|export default|<template|Hello|listen/i.test(text) ? 3 : 0) - (SKIP.test(name) ? 6 : 0) - (/\.(html|md|sh|sql)$/.test(name) ? 2 : 0) - name.split('/').length * 0.2 - (text.length > 6000 ? 1 : 0) + (text.length > 120 ? 1 : 0)
  }
  return Object.keys(files).filter(name => SOURCE.test(name) && files[name].trim()).sort((a, b) => score(b) - score(a))[0]
}

/** Shell lines from the starter's own README. */
function commands(readme = ''): string[] {
  const blocks = [...readme.matchAll(/```(?:bash|sh|shell|console)\n([\s\S]*?)```/g)].slice(0, 2).map(match => match[1]).join('')
  return blocks.split('\n').map(line => line.replace(/^\$\s*/, '').trimEnd()).filter(line => line && !line.startsWith('#')).slice(0, 8)
}

const starters: Record<string, { files: string[]; main?: string; code?: string; cut?: boolean; run: string[] }> = {}
const logos: Record<string, string> = {}
const urls = new Set<string>()
for (const tech of TECH_CATALOG) {
  const files = getStarterFilesForTech(tech.id, 'my-app', tech.defaultPort || 8080, tech.supportsFlavor ? 'typescript' : undefined)
  const wanted = MAIN[tech.id]
  if (wanted && !files[wanted]) console.warn(`${tech.id}: ${wanted} is not in the starter any more`)
  const main = NO_CODE.has(tech.id) ? undefined : wanted && files[wanted] ? wanted : mainFile(files)
  const lines = main ? files[main].trimEnd().split('\n') : []
  starters[tech.id] = { files: Object.keys(files).sort(), main, code: lines.slice(0, 48).join('\n'), cut: lines.length > 48, run: commands(files['README.md']) }
  const url = getTechIconUrl(tech.id, tech.language)
  if (url?.startsWith('http') && !url.includes('/linux/')) { urls.add(url); logos[tech.id] = path.basename(url) }
}
for (const [id, name] of Object.entries(SERVICE_LOGOS)) { urls.add(`${DEVICON}/${name}/${name}-original.svg`); logos[id] = `${name}-original.svg` }
for (const [id, name] of Object.entries(LOCAL_LOGOS)) logos[id] = `${name}.svg`
await mkdir(path.join(root, 'src/data'), { recursive: true })
await writeFile(path.join(root, 'src/data/starters.json'), JSON.stringify(starters))

// Logos are committed under public/logos; only missing ones are fetched.
await mkdir(path.join(root, 'public/logos'), { recursive: true })
const missing = [...urls].filter(url => !existsSync(path.join(root, 'public/logos', path.basename(url))))
const failed: string[] = []
for (let i = 0; i < missing.length; i += 8) await Promise.all(missing.slice(i, i + 8).map(async url => {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) })
    const text = await response.text()
    if (!response.ok || !text.includes('<svg') || /<script|on\w+=/i.test(text)) throw new Error(String(response.status))
    await writeFile(path.join(root, 'public/logos', path.basename(url)), text)
  } catch { failed.push(url) }
}))
for (const [id, file] of Object.entries(logos)) if (!existsSync(path.join(root, 'public/logos', file))) delete logos[id]
await writeFile(path.join(root, 'src/data/logos.json'), JSON.stringify(logos) + '\n')
console.log(`${Object.keys(starters).length} starters, ${urls.size} logos${failed.length ? `, not fetched: ${failed.join(' ')}` : ''}`)
if (process.argv.includes('--list')) for (const [id, s] of Object.entries(starters)) console.log(`${id}\t${s.main}\t${s.run.join(' ; ').slice(0, 110)}`)
