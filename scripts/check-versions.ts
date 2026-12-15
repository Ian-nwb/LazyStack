/**
 * Version watch: reports pinned framework versions and runtime images that have a newer release.
 *
 *  1. Pins: values read straight from the template sources (so this list never goes stale)
 *     and compared with npm, Maven Central, the Gradle Plugin Portal or GitHub releases.
 *  2. Runtimes: every `FROM` image in every framework Dockerfile whose tag starts with a version
 *     (node:24-alpine, golang:1.25-alpine, eclipse-temurin:21-jre, dotnet/sdk:10.0, ...) compared
 *     with the newest release line on endoflife.date (LTS lines for Node.js and Java).
 *
 * Writes a Markdown report to the path in $REPORT (default version-report.md) and prints it.
 * Never fails on outdated items; the weekly version-watch workflow turns the report into an issue.
 * Run with `npm run check:versions`.
 */
import fs from 'node:fs'
import { getDockerfileForTech } from '../electron/scaffolding/templates/docker'
import { TECH_CATALOG, isHostOnlyTech } from '../src/data/frameworks'

type Source =
  | { npm: string }
  | { maven: string } // group:artifact
  | { gradlePlugin: string }
  | { github: string } // owner/repo

interface Pin { name: string; file: string; pattern: RegExp; source: Source }

const V2 = 'electron/scaffolding/templates/native/v2.ts'
const V3 = 'electron/scaffolding/templates/native/v3.ts'
const AUDITOR = 'electron/environment/auditor.ts'

const PINS: Pin[] = [
  // npm packages pinned in the starter VERSIONS tables
  { name: 'Vite', file: V2, pattern: /vite: '(\^?[^']+)'/, source: { npm: 'vite' } },
  { name: 'Vitest', file: V2, pattern: /vitest: '(\^?[^']+)'/, source: { npm: 'vitest' } },
  { name: 'TypeScript', file: V2, pattern: /typescript: '(\^?[^']+)'/, source: { npm: 'typescript' } },
  { name: 'React', file: V2, pattern: /react: '(\^?[^']+)'/, source: { npm: 'react' } },
  { name: 'Tailwind CSS', file: V2, pattern: /tailwind: '(\^?[^']+)'/, source: { npm: 'tailwindcss' } },
  { name: 'Astro', file: V2, pattern: /astro: '(\^?[^']+)'/, source: { npm: 'astro' } },
  { name: 'Starlight', file: V2, pattern: /starlight: '(\^?[^']+)'/, source: { npm: '@astrojs/starlight' } },
  { name: 'Hono', file: V2, pattern: /hono: '(\^?[^']+)'/, source: { npm: 'hono' } },
  { name: 'Wrangler', file: V2, pattern: /wrangler: '(\^?[^']+)'/, source: { npm: 'wrangler' } },
  { name: 'WXT', file: V2, pattern: /wxt: '(\^?[^']+)'/, source: { npm: 'wxt' } },
  { name: 'Alpine.js', file: V2, pattern: /alpine: '(\^?[^']+)'/, source: { npm: 'alpinejs' } },
  { name: 'Nitro', file: V3, pattern: /nitro: '(\^?[^']+)'/, source: { npm: 'nitropack' } },
  { name: 'hapi', file: V3, pattern: /hapi: '(\^?[^']+)'/, source: { npm: '@hapi/hapi' } },
  { name: 'Directus', file: V3, pattern: /directus: '(\^?[^']+)'/, source: { npm: 'directus' } },
  { name: 'Encore', file: V3, pattern: /encore: '(\^?[^']+)'/, source: { npm: 'encore.dev' } },
  { name: 'Crow', file: V3, pattern: /crow: '([^']+)'/, source: { github: 'CrowCpp/Crow' } },
  // JVM
  { name: 'Quarkus', file: V2, pattern: /quarkus: '([^']+)'/, source: { maven: 'io.quarkus.platform:quarkus-bom' } },
  { name: 'Micronaut (Java)', file: V2, pattern: /micronaut: '([^']+)'/, source: { maven: 'io.micronaut.platform:micronaut-parent' } },
  { name: 'Javalin', file: V2, pattern: /javalin: '([^']+)'/, source: { maven: 'io.javalin:javalin' } },
  { name: 'SLF4J', file: V2, pattern: /slf4j: '([^']+)'/, source: { maven: 'org.slf4j:slf4j-api' } },
  { name: 'JUnit (v2 starters)', file: V2, pattern: /junit: '([^']+)'/, source: { maven: 'org.junit:junit-bom' } },
  { name: 'REST Assured', file: V2, pattern: /restAssured: '([^']+)'/, source: { maven: 'io.rest-assured:rest-assured' } },
  { name: 'Vert.x', file: V3, pattern: /vertx: '([^']+)'/, source: { maven: 'io.vertx:vertx-core' } },
  { name: 'JUnit (v3 starters)', file: V3, pattern: /junit: '([^']+)'/, source: { maven: 'org.junit:junit-bom' } },
  { name: 'Micronaut (Groovy)', file: V3, pattern: /micronautVersion=([\d.]+)/, source: { maven: 'io.micronaut.platform:micronaut-parent' } },
  { name: 'Grails', file: V3, pattern: /grailsVersion=([\d.]+)/, source: { maven: 'org.apache.grails:grails-bom' } },
  { name: 'Spring Boot Gradle plugin (Groovy)', file: V3, pattern: /id 'org\.springframework\.boot' version '([\d.]+)'/, source: { gradlePlugin: 'org.springframework.boot' } },
  { name: 'Spring Boot Gradle plugin (Kotlin)', file: V3, pattern: /id\(\\?"org\.springframework\.boot\\?"\) version \\?"([\d.]+)/, source: { gradlePlugin: 'org.springframework.boot' } },
  { name: 'Micronaut Gradle plugin', file: V3, pattern: /id\('io\.micronaut\.application'\) version '([\d.]+)'/, source: { gradlePlugin: 'io.micronaut.application' } },
  { name: 'Shadow Gradle plugin', file: V3, pattern: /id\('com\.gradleup\.shadow'\) version '([\d.]+)'/, source: { gradlePlugin: 'com.gradleup.shadow' } },
  // Go / installers
  { name: 'templ', file: V2, pattern: /templ: 'v?([^']+)'/, source: { github: 'a-h/templ' } },
  { name: 'Gleam (installer)', file: AUDITOR, pattern: /gleam\/releases\/download\/v([\d.]+)\//, source: { github: 'gleam-lang/gleam' } }
]

/** Image repository -> endoflife.date product, and whether only LTS lines count. */
const RUNTIMES: Record<string, { product: string; ltsOnly?: boolean }> = {
  node: { product: 'nodejs', ltsOnly: true },
  golang: { product: 'go' },
  python: { product: 'python' },
  rust: { product: 'rust' },
  ruby: { product: 'ruby' },
  php: { product: 'php' },
  'eclipse-temurin': { product: 'eclipse-temurin', ltsOnly: true },
  'mcr.microsoft.com/dotnet/sdk': { product: 'dotnet' },
  'mcr.microsoft.com/dotnet/aspnet': { product: 'dotnet' },
  elixir: { product: 'elixir' },
  gradle: { product: 'gradle' },
  debian: { product: 'debian' },
  alpine: { product: 'alpine-linux' }
}

const UA = { 'User-Agent': 'lazystack-version-watch' }

async function getText(url: string, headers: Record<string, string> = {}): Promise<string> {
  const response = await fetch(url, { headers: { ...UA, ...headers } })
  if (!response.ok) throw new Error(`${response.status} ${url}`)
  return response.text()
}

const stable = (v: string) => !/(alpha|beta|rc|cr|m\d|snapshot|preview|-dev)/i.test(v)

async function latestFor(source: Source): Promise<string> {
  if ('npm' in source) return JSON.parse(await getText(`https://registry.npmjs.org/${source.npm.replace('/', '%2F')}/latest`)).version
  if ('github' in source) {
    const headers: Record<string, string> = process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}
    return String(JSON.parse(await getText(`https://api.github.com/repos/${source.github}/releases/latest`, headers)).tag_name).replace(/^v/, '')
  }
  const metadataUrl = 'maven' in source
    ? `https://repo1.maven.org/maven2/${source.maven.split(':')[0].replace(/\./g, '/')}/${source.maven.split(':')[1]}/maven-metadata.xml`
    : `https://plugins.gradle.org/m2/${source.gradlePlugin.replace(/\./g, '/')}/${source.gradlePlugin}.gradle.plugin/maven-metadata.xml`
  const xml = await getText(metadataUrl)
  const versions = [...xml.matchAll(/<version>([^<]+)<\/version>/g)].map(m => m[1]).filter(stable)
  return versions.sort(compare).at(-1) ?? xml.match(/<release>([^<]+)<\/release>/)?.[1] ?? '?'
}

function compare(a: string, b: string): number {
  const pa = a.split(/[.\-+]/).map(n => parseInt(n, 10)), pb = b.split(/[.\-+]/).map(n => parseInt(n, 10))
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = Number.isNaN(pa[i]) ? 0 : pa[i] ?? 0, y = Number.isNaN(pb[i]) ? 0 : pb[i] ?? 0
    if (x !== y) return x - y
  }
  return 0
}

/** Compares at the pinned precision: a pin of "21" is current while the newest line is 21.x. */
function newer(pinned: string, latest: string): boolean {
  // A caret range already takes new minors and patches (0.x: new patches), so only a release it excludes counts.
  if (pinned.startsWith('^')) {
    const base = pinned.slice(1), major = parseInt(base, 10)
    return major === 0 ? compare(latest.split('.').slice(0, 2).join('.'), base.split('.').slice(0, 2).join('.')) > 0 : parseInt(latest, 10) > major
  }
  const depth = pinned.split('.').length
  const cut = (v: string) => v.split('.').slice(0, depth).join('.')
  return compare(cut(latest), cut(pinned)) > 0
}

interface Row { what: string; where: string; pinned: string; latest: string }
const outdated: Row[] = []
const errors: string[] = []

async function checkPins() {
  await Promise.all(PINS.map(async pin => {
    const match = fs.readFileSync(pin.file, 'utf8').match(pin.pattern)
    if (!match) { errors.push(`${pin.name}: pattern not found in ${pin.file} (update scripts/check-versions.ts)`); return }
    try {
      const latest = await latestFor(pin.source)
      if (newer(match[1], latest)) outdated.push({ what: pin.name, where: pin.file, pinned: match[1], latest })
    } catch (error) { errors.push(`${pin.name}: ${(error as Error).message}`) }
  }))
}

async function checkRuntimes() {
  const images = new Map<string, Set<string>>() // "repo:version" -> techs
  for (const tech of TECH_CATALOG.filter(item => !isHostOnlyTech(item.id))) {
    const { dockerfile } = getDockerfileForTech(tech.id, tech.defaultPort || 8080, 'app')
    for (const [, image] of dockerfile.matchAll(/^FROM\s+(?:--platform=\S+\s+)?(\S+)/gim)) {
      const colon = image.lastIndexOf(':')
      if (colon < 0) continue
      const repo = image.slice(0, colon), version = image.slice(colon + 1).match(/^(\d+(?:\.\d+)?)/)?.[1]
      if (!version || !RUNTIMES[repo]) continue
      const key = `${repo}:${version}`
      if (!images.has(key)) images.set(key, new Set())
      images.get(key)!.add(tech.id)
    }
  }
  const cycles = new Map<string, Array<{ cycle: string; lts?: unknown }>>()
  for (const { product } of new Set(Object.values(RUNTIMES))) {
    try { cycles.set(product, JSON.parse(await getText(`https://endoflife.date/api/${product}.json`))) } catch (error) { errors.push(`endoflife.date ${product}: ${(error as Error).message}`) }
  }
  for (const [key, techs] of images) {
    const [repo, version] = [key.slice(0, key.lastIndexOf(':')), key.slice(key.lastIndexOf(':') + 1)]
    const { product, ltsOnly } = RUNTIMES[repo]
    const lines = (cycles.get(product) || []).filter(line => !ltsOnly || line.lts).map(line => String(line.cycle)).filter(cycle => /^\d/.test(cycle))
    const newest = lines.sort(compare).at(-1)
    if (newest && newer(version, newest)) {
      const list = [...techs]
      outdated.push({ what: `${repo} image`, where: `${list.slice(0, 4).join(', ')}${list.length > 4 ? ` +${list.length - 4} more` : ''}`, pinned: version, latest: newest })
    }
  }
}

await Promise.all([checkPins(), checkRuntimes()])
outdated.sort((a, b) => a.what.localeCompare(b.what))

const lines = [
  outdated.length ? `**${outdated.length} pinned version${outdated.length === 1 ? '' : 's'} can be updated.**` : 'Everything LazyStack pins is on the latest release.',
  ''
]
if (outdated.length) {
  lines.push('| What | Used in | Pinned | Latest |', '|---|---|---|---|')
  for (const row of outdated) lines.push(`| ${row.what} | ${row.where} | ${row.pinned} | ${row.latest} |`)
  lines.push('', 'After bumping a pin, run `npm run verify:templates` and the "Build starters" workflow for the affected frameworks.')
}
if (errors.length) lines.push('', '<details><summary>Lookups that failed</summary>', '', ...errors.map(error => `- ${error}`), '', '</details>')
const report = lines.join('\n') + '\n'
fs.writeFileSync(process.env.REPORT || 'version-report.md', report)
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `outdated=${outdated.length}\n`)
console.log(report)
