/**
 * Rebuilds mobile/src/data/releases.json: the newest version of each entry, its date and its licence.
 *   node mobile/scripts/releases.mjs [id ...]
 * Versions come from the package registries or from Git tags. Anything that cannot be read keeps what the file had.
 */
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/data/releases.json')
const V3 = '^v(\\d+\\.\\d+\\.\\d+)$'
const N3 = '^(\\d+\\.\\d+\\.\\d+)$'
/** id | npm:, pypi:, crate: or git:owner/repo:tag pattern | licence, when the registry does not say | what the version is of */
const SOURCES = `
assembly-nasm|git:netwide-assembler/nasm:^nasm-(\\d+\\.\\d+(?:\\.\\d+)?)$|BSD-2-Clause
haskell-servant|git:haskell-servant/servant:^servant-server-([\\d.]+)$|BSD-3-Clause
c-microhttpd|git:Karlson2k/libmicrohttpd:${V3}|LGPL-2.1
cpp-drogon|git:drogonframework/drogon:${V3}|MIT
cpp-crow|git:CrowCpp/Crow:^v([\\d.]+)$|BSD-3-Clause
rust-actix|crate:actix-web
rust-axum|crate:axum
rust-gpui|crate:gpui
rust-dioxus|crate:dioxus
rust-slint|crate:slint|GPL-3.0, or its own
rust-bevy|crate:bevy
rust-yew|crate:yew
rust-leptos|crate:leptos
rust-rocket|crate:rocket
rust-loco|crate:loco-rs
rust-warp|crate:warp
rust-salvo|crate:salvo
rust-poem|crate:poem
rust-topcoat|crate:topcoat
rust-rune|crate:rune
laravel-rust|git:laravel/rust-framework:${V3}|MIT
go-gin|git:gin-gonic/gin:${V3}|MIT
go-fiber|git:gofiber/fiber:${V3}|MIT
go-echo|git:labstack/echo:${V3}|MIT
go-chi|git:go-chi/chi:${V3}|MIT
go-goravel|git:goravel/framework:${V3}|MIT
go-templ-htmx|git:a-h/templ:${V3}|MIT|templ
go-beego|git:beego/beego:${V3}|Apache-2.0
go-iris|git:kataras/iris:${V3}|BSD-3-Clause
go-buffalo|git:gobuffalo/buffalo:${V3}|MIT
laravel-go|git:laravel/go-framework:${V3}|MIT
go-hertz|git:cloudwego/hertz:${V3}|Apache-2.0
go-kitex|git:cloudwego/kitex:${V3}|Apache-2.0
go-kratos|git:go-kratos/kratos:${V3}|MIT
vanilla-go|git:golang/go:^go(1\\.\\d+(?:\\.\\d+)?)$|BSD-3-Clause
nim-happyx|git:HapticX/happyx:${V3}|MIT
v-vweb|git:vlang/v:^(\\d+\\.\\d+(?:\\.\\d+)?)$|MIT|V
crystal-kemal|git:kemalcr/kemal:${V3}|MIT
ocaml-dream|git:camlworks/dream:${N3}|MIT
swift-vapor|git:vapor/vapor:${N3}|MIT
swift-hummingbird|git:hummingbird-project/hummingbird:${N3}|Apache-2.0
vanilla-node|git:nodejs/node:${V3}|MIT
deno-native|git:denoland/deno:${V3}|MIT
deno-fresh|git:denoland/fresh:${N3}|MIT
bun-native|npm:bun
ts-elysia|npm:elysia
ts-express|npm:express
ts-fastify|npm:fastify
ts-nestjs|npm:@nestjs/core
ts-hono|npm:hono
ts-koa|npm:koa
node-hapi|npm:@hapi/hapi
node-nitro|npm:nitropack
ts-adonis|npm:@adonisjs/core
node-feathers|npm:@feathersjs/feathers
ts-loopback|npm:@loopback/core
ts-encore|npm:encore.dev
node-egg|npm:egg
ts-midway|npm:@midwayjs/core
node-directus|npm:directus|its own (BSL)
node-strapi|npm:@strapi/strapi|MIT, parts are paid
node-payload|npm:payload
cloudflare-workers|npm:wrangler|MIT or Apache-2.0|Wrangler
fullstack-nextjs|npm:next
fullstack-nuxt|npm:nuxt
fullstack-remix|npm:react-router||React Router
fullstack-sveltekit|npm:@sveltejs/kit
fullstack-astro|npm:astro
tanstack-start|npm:@tanstack/react-start
solid-start|npm:@solidjs/start|MIT
nextjs-trpc|npm:@trpc/server||tRPC
redwoodjs|npm:@redwoodjs/core
blitz|npm:blitz
meteor|git:meteor/meteor:^release/METEOR@(\\d+(?:\\.\\d+)*)$|MIT
modernjs|npm:@modern-js/app-tools
react-vite|npm:react
react-mui|npm:@mui/material||MUI
react-shadcn|npm:shadcn||shadcn
vue-vite|npm:vue
angular-cli|npm:@angular/core
solidjs-vite|npm:solid-js
svelte-vite|npm:svelte
preact-vite|npm:preact
inferno-js|npm:inferno
qwik-city|npm:@builder.io/qwik
lit-element|npm:lit
html-htmx|git:bigskysoftware/htmx:${V3}|0BSD
alpine-vite|npm:alpinejs
elm-app|git:elm/compiler:^(\\d+\\.\\d+\\.\\d+)$|BSD-3-Clause
ember-app|npm:ember-source
quasar-vite|npm:quasar
umijs|npm:umi
gatsby|npm:gatsby
vike|npm:vike
eleventy|npm:@11ty/eleventy
hugo|git:gohugoio/hugo:${V3}|Apache-2.0
docusaurus|npm:@docusaurus/core
vitepress|npm:vitepress
astro-starlight|npm:@astrojs/starlight
tauri-app|crate:tauri
electron-app|npm:electron
react-native-expo|npm:expo||Expo
ionic-framework|npm:@ionic/core
capacitor-app|npm:@capacitor/core
wxt-extension|npm:wxt
hippy-app|npm:@hippy/react
lynx-app|git:lynx-family/lynx:${N3}|Apache-2.0
assemblyscript|npm:assemblyscript
vanilla-python|git:python/cpython:${V3}|PSF-2.0
python-fastapi|pypi:fastapi
python-django|pypi:django
python-flask|pypi:flask
python-django-ninja|pypi:django-ninja|MIT
python-litestar|pypi:litestar
python-sanic|pypi:sanic
python-starlette|pypi:starlette
python-tornado|pypi:tornado
python-pyramid|pypi:pyramid|BSD style (Repoze)
python-bottle|pypi:bottle
python-aiohttp|pypi:aiohttp|Apache-2.0
python-quart|pypi:quart
python-falcon|pypi:falcon
python-robyn|pypi:robyn|BSD-2-Clause
python-streamlit|pypi:streamlit
python-gradio|pypi:gradio
python-dash|pypi:dash
python-reflex|pypi:reflex
python-nicegui|pypi:nicegui
python-anvil|pypi:anvil-app-server|AGPL-3.0
python-fasthtml|pypi:python-fasthtml
python-taichi|pypi:taichi|Apache-2.0
mkdocs-material|pypi:mkdocs-material
vanilla-php|git:php/php-src:^php-(\\d+\\.\\d+\\.\\d+)$|BSD-3-Clause
fullstack-laravel|git:laravel/framework:${V3}|MIT
php-symfony|git:symfony/symfony:${V3}|MIT
php-slim|git:slimphp/Slim:${N3}|MIT
php-codeigniter|git:codeigniter4/CodeIgniter4:${V3}|MIT
php-cakephp|git:cakephp/cakephp:${N3}|MIT
php-phalcon|git:phalcon/cphalcon:${V3}|BSD-3-Clause
php-laravel-inertia|npm:@inertiajs/core||Inertia
php-laravel-livewire|git:livewire/livewire:${V3}|MIT|Livewire
php-wordpress|git:WordPress/WordPress:^(\\d+\\.\\d+(?:\\.\\d+)?)$|GPL-2.0
ruby-rails|git:rails/rails:^v(\\d+\\.\\d+\\.\\d+(?:\\.\\d+)?)$|MIT
ruby-sinatra|git:sinatra/sinatra:${V3}|MIT
ruby-hanami|git:hanami/hanami:${V3}|MIT
ruby-roda|git:jeremyevans/roda:${N3}|MIT
jekyll|git:jekyll/jekyll:${V3}|MIT
vanilla-java|git:openjdk/jdk:^jdk-(\\d+(?:\\.\\d+)*)-ga$|GPL-2.0 with an exception
java-swing|git:openjdk/jdk:^jdk-(\\d+(?:\\.\\d+)*)-ga$|GPL-2.0 with an exception|JDK
java-javafx|git:openjdk/jfx:^(\\d+(?:\\.\\d+)*)-ga$|GPL-2.0 with an exception
java-springboot|git:spring-projects/spring-boot:${V3}|Apache-2.0
kotlin-spring|git:JetBrains/kotlin:${V3}|Apache-2.0|Kotlin
kotlin-js|git:JetBrains/kotlin:${V3}|Apache-2.0|Kotlin
kotlin-ktor|git:ktorio/ktor:${N3}|Apache-2.0
kotlin-compose-desktop|git:JetBrains/compose-multiplatform:${V3}|Apache-2.0
java-quarkus|git:quarkusio/quarkus:^(\\d+\\.\\d+\\.\\d+(?:\\.\\d+)?)$|Apache-2.0
java-micronaut|git:micronaut-projects/micronaut-core:${V3}|Apache-2.0
groovy-micronaut|git:micronaut-projects/micronaut-core:${V3}|Apache-2.0|Micronaut
java-javalin|git:javalin/javalin:^javalin-parent-(\\d+\\.\\d+\\.\\d+)$|Apache-2.0
java-vertx|git:eclipse-vertx/vert.x:${N3}|Apache-2.0 or EPL-2.0
java-vaadin|git:vaadin/platform:${N3}|Apache-2.0
java-dubbo|git:apache/dubbo:^(?:dubbo-)?(\\d+\\.\\d+\\.\\d+)$|Apache-2.0
java-jakarta|git:wildfly/wildfly:^(\\d+\\.\\d+\\.\\d+)\\.Final$|Apache-2.0|WildFly
scala-play|git:playframework/playframework:${N3}|Apache-2.0
clojure-ring|git:ring-clojure/ring:${N3}|MIT|Ring
groovy-grails|git:apache/grails-core:${V3}|Apache-2.0
groovy-springboot|git:apache/groovy:^GROOVY_(\\d+_\\d+_\\d+)$|Apache-2.0|Groovy
csharp-aspnet|git:dotnet/aspnetcore:${V3}|MIT
csharp-blazor|git:dotnet/aspnetcore:${V3}|MIT|ASP.NET Core
csharp-razor|git:dotnet/aspnetcore:${V3}|MIT|ASP.NET Core
vb-aspnet|git:dotnet/aspnetcore:${V3}|MIT|ASP.NET Core
csharp-maui|git:dotnet/maui:${N3}|MIT
fsharp-giraffe|git:giraffe-fsharp/Giraffe:${V3}|Apache-2.0
elixir-phoenix|git:phoenixframework/phoenix:${V3}|MIT
erlang-cowboy|git:ninenines/cowboy:${N3}|ISC
gleam-wisp|git:gleam-wisp/wisp:${V3}|Apache-2.0
julia-genie|git:GenieFramework/Genie.jl:${V3}|MIT
lua-lapis|git:leafo/lapis:${V3}|MIT|Lapis
r-plumber|git:rstudio/plumber:${V3}|MIT
r-shiny|git:rstudio/shiny:${V3}|MIT
perl-mojolicious|git:mojolicious/mojo:^v(\\d+\\.\\d+)$|Artistic-2.0
dart-flutter|git:flutter/flutter:${N3}|BSD-3-Clause
dart-shelf|git:dart-lang/shelf:^shelf-v(\\d+\\.\\d+\\.\\d+)$|BSD-3-Clause
dart-serverpod|git:serverpod/serverpod:${N3}|BSD-3-Clause
dart-jaspr|git:schultek/jaspr:^jaspr-v(\\d+\\.\\d+\\.\\d+)$|MIT
dart-frog|git:dart-frog-dev/dart_frog:^dart_frog-v(\\d+\\.\\d+\\.\\d+)$|MIT
postgres|git:postgres/postgres:^REL_(\\d+_\\d+)$|PostgreSQL
pgvector|git:pgvector/pgvector:${V3}|PostgreSQL
timescaledb|git:timescale/timescaledb:${N3}|Apache-2.0, parts its own
mysql|git:mysql/mysql-server:^mysql-(\\d+\\.\\d+\\.\\d+)$|GPL-2.0
mariadb|git:MariaDB/server:^mariadb-(\\d+\\.\\d+\\.\\d+)$|GPL-2.0
sqlite|git:sqlite/sqlite:^version-(\\d+\\.\\d+\\.\\d+)$|public domain
mongodb|git:mongodb/mongo:^r(\\d+\\.\\d+\\.\\d+)$|SSPL
redis|git:redis/redis:${N3}|AGPL-3.0, or its own
valkey|git:valkey-io/valkey:${N3}|BSD-3-Clause
dragonfly|git:dragonflydb/dragonfly:${V3}|its own
memcached|git:memcached/memcached:${N3}|BSD-3-Clause
clickhouse|git:ClickHouse/ClickHouse:^v([\\d.]+)-[ls]t[a-z]+$|Apache-2.0
influxdb|git:influxdata/influxdb:${V3}|MIT or Apache-2.0
qdrant|git:qdrant/qdrant:${V3}|Apache-2.0
meilisearch|git:meilisearch/meilisearch:${V3}|MIT, parts its own
typesense|git:typesense/typesense:^v([\\d.]+)$|GPL-3.0
opensearch|git:opensearch-project/OpenSearch:${N3}|Apache-2.0
elasticsearch|git:elastic/elasticsearch:${V3}|AGPL-3.0, or its own
surrealdb|git:surrealdb/surrealdb:${V3}|its own (BSL)
neo4j|git:neo4j/neo4j:^(\\d{4}\\.\\d+\\.\\d+)$|GPL-3.0
scylladb|git:scylladb/scylladb:^scylla-(\\d{4}\\.\\d+\\.\\d+)$|its own
cockroachdb|git:cockroachdb/cockroach:${V3}|its own
kafka|git:apache/kafka:${N3}|Apache-2.0
redpanda|git:redpanda-data/redpanda:${V3}|its own (BSL)
rabbitmq|git:rabbitmq/rabbitmq-server:${V3}|MPL-2.0
nats|git:nats-io/nats-server:${V3}|Apache-2.0
mosquitto|git:eclipse-mosquitto/mosquitto:${V3}|EPL-2.0
minio|git:minio/minio:^RELEASE\\.(\\d{4}-\\d\\d-\\d\\d)T[\\dZ-]+$|AGPL-3.0
seaweedfs|git:seaweedfs/seaweedfs:^(\\d+\\.\\d+)$|Apache-2.0
keycloak|git:keycloak/keycloak:${N3}|Apache-2.0
mailpit|git:axllent/mailpit:${V3}|MIT
localstack|git:localstack/localstack:${V3}|Apache-2.0
otel-lgtm|git:grafana/docker-otel-lgtm:${V3}|Apache-2.0
ollama|git:ollama/ollama:${V3}|MIT
temporal|git:temporalio/temporal:${V3}|MIT
firebase|npm:firebase||JavaScript library
firebase-emulator|npm:firebase-tools||command line tool
supabase|npm:@supabase/supabase-js||JavaScript library
supabase-local|git:supabase/cli:${V3}|MIT|command line tool
turso|git:tursodatabase/turso:${V3}|MIT
appwrite|git:appwrite/appwrite:${N3}|BSD-3-Clause
convex|npm:convex||JavaScript library
pocketbase|git:pocketbase/pocketbase:${V3}|MIT
nginx|git:nginx/nginx:^release-(\\d+\\.\\d+\\.\\d+)$|BSD-2-Clause
apache|git:apache/httpd:^(2\\.\\d+\\.\\d+)$|Apache-2.0
caddy|git:caddyserver/caddy:${V3}|Apache-2.0
traefik|git:traefik/traefik:${V3}|MIT
`.trim().split('\n').map(line => { const [id, source, licence, label] = line.split('|'); return { id, source, licence, label } })

const get = async url => { const answer = await fetch(url, { headers: { 'User-Agent': 'lazystack-pocket' }, signal: AbortSignal.timeout(40000) }); if (!answer.ok) throw new Error(`${url}: ${answer.status}`); return answer.json() }
const compare = (a, b) => { const [x, y] = [a, b].map(value => value.split(/[._-]/).map(Number)); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0); return 0 }
/** The newest matching tag, with its own date, or that of its commit when it has none. No files are fetched. */
async function fromGit(rest, folder) {
  const cut = rest.indexOf(':')
  const [repo, pattern] = [`https://github.com/${rest.slice(0, cut)}.git`, new RegExp(rest.slice(cut + 1))]
  const { stdout } = await run('git', ['ls-remote', '--tags', repo], { maxBuffer: 1 << 28 })
  const tags = new Map()
  for (const line of stdout.split('\n')) { const ref = line.split('\t')[1] ?? ''; const version = ref.replace('refs/tags/', '').match(pattern)?.[1]; if (version) tags.set(version, ref) }
  const version = [...tags.keys()].sort(compare).at(-1)
  if (!version) throw new Error(`${rest}: no tag matches`)
  await run('git', ['init', '-q', '--bare', folder])
  const ref = tags.get(version)
  await run('git', ['-C', folder, 'fetch', '-q', '--depth=1', '--filter=tree:0', repo, `${ref}:${ref}`])
  const { stdout: date } = await run('git', ['-C', folder, 'for-each-ref', '--format=%(creatordate:short)', ref])
  return { v: version.replace(/_/g, '.'), at: date.trim() }
}
async function newest({ id, source, licence, label }, root) {
  const cut = source.indexOf(':')
  const [kind, name] = [source.slice(0, cut), source.slice(cut + 1)]
  let out
  if (kind === 'npm') { const data = await get(`https://registry.npmjs.org/${name.replace('/', '%2F')}`); const v = data['dist-tags'].latest; out = { v, at: data.time[v].slice(0, 10), licence: data.versions[v].license ?? data.license } }
  else if (kind === 'pypi') { const { info, releases } = await get(`https://pypi.org/pypi/${name}/json`); out = { v: info.version, at: releases[info.version][0].upload_time.slice(0, 10), licence: info.license_expression || info.license } }
  else if (kind === 'crate') { const { crate, versions } = await get(`https://crates.io/api/v1/crates/${name}`); const v = crate.max_stable_version || crate.newest_version; const row = versions.find(item => item.num === v); out = { v, at: row.created_at.slice(0, 10), licence: row.license } }
  else out = await fromGit(name, path.join(root, id))
  const text = String(licence || out.licence || '').replace(/ OR /g, ' or ').trim()
  return { v: out.v, at: out.at, ...(text && text.length <= 40 ? { licence: text } : {}), ...(label ? { of: label } : {}) }
}

const wanted = process.argv.slice(2)
const before = await readFile(FILE, 'utf8').then(JSON.parse, () => ({}))
const queue = SOURCES.filter(item => !wanted.length || wanted.includes(item.id))
const root = await mkdtemp(path.join(tmpdir(), 'releases-'))
const after = { ...before }
await Promise.all(Array.from({ length: 8 }, async () => { for (let item = queue.shift(); item; item = queue.shift()) try { after[item.id] = await newest(item, root) } catch (error) { console.warn(`${item.id}: ${String(error.message).split('\n')[0]}`) } }))
await rm(root, { recursive: true, force: true })
const rows = SOURCES.map(item => item.id).filter(id => after[id]).map(id => `  ${JSON.stringify(id)}: ${JSON.stringify(after[id])}`)
await writeFile(FILE, `{\n${rows.join(',\n')}\n}\n`)
console.log(`${rows.length} of ${SOURCES.length} entries have a newest version.`)
