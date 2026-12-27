/**
 * Rebuilds src/planner/data/bench.json from TechEmpower's published results.
 *   node mobile/scripts/bench.mjs [path-to-ph.json]
 * Only measured values are written. A framework that failed or was not entered gets no row.
 */
import { readFile, writeFile } from 'node:fs/promises'

const SOURCE = 'https://www.techempower.com/benchmarks/results/round23/ph.json'
const file = process.argv[2]
const run = JSON.parse(file ? await readFile(file, 'utf8') : await (await fetch(SOURCE)).text())

/** techId: [entry for JSON, entry for the database tests, processes note]. One entry is used for both when alone. */
const MAP = {
  'cpp-drogon': ['drogon'], 'rust-axum': ['axum', 'axum-pg'], 'vanilla-node': ['nodejs', 'nodejs-postgres'], 'vanilla-php': ['php'],
  'vanilla-go': ['go', 'go-pgx'], 'deno-native': ['deno'], 'ts-elysia': ['elysia', 'elysia-postgres'], 'go-gin': ['gin'], 'go-fiber': ['fiber'],
  'go-echo': ['echo'], 'go-chi': ['chi'], 'go-goravel': ['goravel'], 'csharp-aspnet': ['aspnetcore-mvc'], 'python-fastapi': ['fastapi'],
  'python-django': ['django', 'django-postgresql'], 'ts-express': ['express', 'express-postgres'], 'ts-fastify': ['fastify', 'fastify-postgres'],
  'ts-nestjs': ['nestjs'], 'ts-hono': ['hono', 'hono-postgres'], 'fullstack-nextjs': ['nextjs'], 'fullstack-laravel': ['laravel'], 'php-symfony': ['symfony'],
  'java-springboot': ['spring'], 'kotlin-ktor': ['ktor'], 'elixir-phoenix': ['phoenix'], 'ruby-rails': ['rails'], 'swift-vapor': ['vapor', 'vapor-postgres'],
  'scala-play': ['play2-scala', 'play2-scala-anorm'], 'clojure-ring': ['kit'], 'ocaml-dream': ['dream'], 'lua-lapis': ['lapis'], 'r-plumber': ['plumber'],
  'crystal-kemal': ['kemal'], 'ts-koa': ['koa', 'koa-postgres'], 'bun-native': ['bun'], 'python-litestar': ['starlite'], 'python-sanic': ['sanic'],
  'python-starlette': ['starlette'], 'python-tornado': ['tornado-py3', 'tornado-py3-uvloop'], 'python-pyramid': ['pyramid'], 'java-quarkus': ['quarkus'],
  'java-micronaut': ['micronaut'], 'java-javalin': ['javalin', 'javalin-postgres'], 'php-slim': ['slim'], 'ruby-sinatra': ['sinatra', 'sinatra-postgres'],
  'rust-rocket': ['rocket'], 'perl-mojolicious': ['mojolicious'], 'swift-hummingbird': ['hummingbird2'], 'fsharp-giraffe': ['giraffe'],
  'node-hapi': ['hapi', 'hapi-postgres'], 'python-falcon': ['falcon-asgi'], 'java-vertx': ['vertx-web', 'vertx-web-postgres'], 'php-codeigniter': ['codeigniter'],
  'php-cakephp': ['cakephp'], 'ruby-hanami': ['hanami'], 'node-feathers': ['feathersjs'], 'rust-salvo': ['salvo', 'salvo-pg'], 'python-aiohttp': ['aiohttp', 'aiohttp-pg-raw'],
  'python-bottle': ['bottle'], 'ruby-roda': ['roda-sequel', 'roda-sequel-postgres'], 'php-phalcon': ['phalcon'], 'python-robyn': ['robyn'], 'go-hertz': ['hertz'],
  'groovy-grails': ['grails'], 'vb-aspnet': ['aspcore-vb-mw', 'aspcore-vb-mw-ado-pg']
}
/** These entries start one server process, so one core did the work (see their Dockerfiles in the benchmark repository). */
const ONE_PROCESS = new Set(['nextjs', 'plumber', 'dream'])

const rate = row => (row.endTime > row.startTime ? row.totalRequests / run.duration : 0)
const ms = text => { const m = /^([\d.]+)(us|ms|s|m)$/.exec(text || ''); return m ? +(m[1] * { us: 0.001, ms: 1, s: 1000, m: 60000 }[m[2]]).toFixed(2) : null }
const best = (test, name) => Math.round(Math.max(0, ...(run.rawData[test][name] || []).map(rate)))
const meta = new Map(run.testMetadata.map(item => [item.name, item]))

const rows = {}
for (const [id, [json, db = json]] of Object.entries(MAP)) {
  if (!meta.has(json) || !meta.has(db)) throw new Error(`${id}: ${json} / ${db} is not in the results`)
  const curve = (run.rawData.json[json] || []).slice(0, 6).map((row, i) => ({ c: run.concurrencyLevels[i], rps: Math.round(rate(row)), ms: ms(row.latencyAvg), bad: row['5xx'] || row.timeout || row.read || row.write || 0 }))
  const row = { json: best('json', json), db: best('db', db), html: best('fortune', db), queries: Math.round(rate((run.rawData.query[db] || []).at(-1) || {}) || 0), updates: Math.round(rate((run.rawData.update[db] || []).at(-1) || {}) || 0), curve, entry: json, dbEntry: db, dbName: meta.get(db).database }
  if (!row.json) throw new Error(`${id}: ${json} has no JSON result`)
  if (ONE_PROCESS.has(json)) row.oneProcess = true
  rows[id] = row
}
// The fastest any framework got out of each database: the closest thing here to the database's own limit.
const databases = {}
for (const [name, label] of [['postgres', 'Postgres'], ['mysql', 'MySQL'], ['mongodb', 'MongoDB']]) {
  const entries = run.testMetadata.filter(item => String(item.database).toLowerCase() === name && item.approach.toLowerCase() === 'realistic').map(item => item.name)
  const top = test => entries.map(entry => [best(test, entry), entry]).sort((a, b) => b[0] - a[0])[0]
  const last = test => entries.map(entry => [Math.round(rate((run.rawData[test][entry] || []).at(-1) || {}) || 0), entry]).sort((a, b) => b[0] - a[0])[0]
  databases[name] = { label, entries: entries.length, reads: top('db'), page: top('fortune'), updates20: last('update') }
}
const out = { round: 23, date: new Date(run.startTime).toISOString().slice(0, 10), cores: 56, source: 'https://www.techempower.com/benchmarks/#section=data-r23', rows, databases }
await writeFile(new URL('../../src/planner/data/bench.json', import.meta.url), JSON.stringify(out) + '\n')
console.log(`${Object.keys(rows).length} frameworks`, JSON.stringify(databases, null, 1))
for (const [id, r] of Object.entries(rows)) console.log(id, r.json, r.db, r.html, r.queries, r.updates, r.dbName, r.curve.map(p => `${p.c}:${p.rps}@${p.ms}${p.bad ? '!' + p.bad : ''}`).join(' '))
