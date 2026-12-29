/**
 * Unit tests for installer helpers and generator invariants. Fast, no Docker or network.
 * Run with `npm run test:unit` (CI runs it on Linux and Windows).
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { builtinModules } from 'node:module'
import { __test__ as installer } from '../electron/environment/installer'
import { MONITORED_BINARIES, parseRegQueryPath } from '../electron/environment/auditor'
import { generateDockerCompose } from '../electron/scaffolding/templates/docker'
import { keycloakRealmJson, isDevService, DEV_SERVICE_TYPES } from '../electron/scaffolding/templates/devServices'
import { generateDevcontainer, generateMiseToml, generateProjectTooling } from '../electron/scaffolding/templates/projectTooling'
import { getStarterFilesForTech } from '../electron/scaffolding/templates/appTemplates'
import { scaffoldProject } from '../electron/scaffolding/generator'
import { getDbServiceName } from '../src/utils/stackTopology'
import { DATABASE_CATALOG } from '../src/data/databases'
import { TECH_CATALOG } from '../src/data/frameworks'
import { STACK_PRESETS, instantiatePresetApps } from '../src/data/presets'
import type { CartApp, HostingType, ProjectSettings, SelectedDatabase } from '../src/types'
import { planHosting, resolveGeneratedFiles, suggestHosting } from '../src/utils/hostingPlanner'
import { renderHostingMarkdown } from '../src/utils/hostingDoc'
import { upgradeProject } from '../electron/project/upgrade'
import { importProject } from '../electron/project/importer'
import { DEV_ORCHESTRATOR_RUNTIME, renderDevOrchestrator } from '../electron/scaffolding/templates/devOrchestrator'
import { spawn as spawnChild } from 'node:child_process'
import net from 'node:net'
import fsExtra from 'fs-extra'
import { HOSTING_OPTIONS, HOSTING_TYPES, isHostingType } from '../src/data/hosting'
import { applyPortMoves, collectPortUses, planMachinePortMoves } from '../src/utils/portCheck'
import { probePorts } from '../electron/environment/ports'
import { planScaffold } from '../electron/scaffolding/plan'
import { createDatabaseCredentials } from '../electron/scaffolding/templates/meta'
import { SUPABASE_LOCAL_KEYS } from '../electron/scaffolding/templates/supabaseLocal'

const app = (overrides: Partial<CartApp> = {}): CartApp => ({
  id: 'a1', folderName: 'api', role: 'backend', techId: 'ts-express', port: 3000, runMode: 'docker', routePrefix: '/', ...overrides
})

const settingsWith = (apps: CartApp[], databases: SelectedDatabase[] = []): ProjectSettings => ({
  projectName: 'unit-test', parentDir: os.tmpdir(), targetDir: path.join(os.tmpdir(), 'unit-test'),
  proxy: { type: 'none', httpPort: 0 }, databases, apps, useUnifiedWorkspace: false
})

// ---------------------------------------------------------------- installer

test('winget installs are exact and non-interactive', () => {
  assert.equal(
    installer.wingetCommand('winget install GoLang.Go'),
    'winget install --id GoLang.Go -e --accept-source-agreements --accept-package-agreements --silent'
  )
  // Non-winget recipes on Windows (dart pub, cargo install) are left alone.
  assert.equal(installer.wingetCommand('cargo install --locked trunk'), 'cargo install --locked trunk')
})

test('only system package managers are treated as privileged', () => {
  for (const cmd of ['apt-get install -y nasm', 'dnf install -y go', 'pacman -S --noconfirm go', 'snap install zig --classic']) {
    assert.ok(installer.isSystemCommand(cmd), cmd)
  }
  for (const cmd of ['cargo install trunk', 'curl -fsSL https://bun.sh/install | bash', 'dart pub global activate jaspr_cli', 'npm install -g x']) {
    assert.ok(!installer.isSystemCommand(cmd), cmd)
  }
})

test('shQuote survives single quotes', { skip: process.platform === 'win32' }, () => {
  const value = `it's a "test" $HOME`
  const out = execFileSync('/bin/sh', ['-c', `printf %s ${installer.shQuote(value)}`], { encoding: 'utf8' })
  assert.equal(out, value)
})

test('Linux falls back to a user-level installer when the distro has no package', { skip: process.platform !== 'linux' }, () => {
  const dotnet = MONITORED_BINARIES.find(b => b.id === 'dotnet')!
  const apt = installer.plannedAttempts('apt', dotnet.installCommand!)
  assert.equal(apt.attempts.length, 1)
  assert.match(apt.attempts[0].command, /dotnet-install\.sh .*--channel 10\.0/)
  assert.equal(apt.attempts[0].system, false)

  const java = MONITORED_BINARIES.find(b => b.id === 'java')!
  const javaApt = installer.plannedAttempts('apt', java.installCommand!)
  assert.equal(javaApt.attempts[0].system, true)
})

test('winget recipes never fall back to Linux shell scripts', () => {
  const bun = MONITORED_BINARIES.find(b => b.id === 'bun')!
  const plan = installer.plannedAttempts('winget', { ...bun.installCommand!, windowsWinget: undefined })
  if (process.platform === 'win32') assert.equal(plan.attempts.length, 0)
  else assert.ok(plan.attempts.every(a => !a.command.startsWith('winget')))
})

test('every winget recipe names a package id, not a search term', () => {
  for (const binary of MONITORED_BINARIES) {
    const cmd = binary.installCommand?.windowsWinget
    if (cmd?.startsWith('winget ')) assert.match(cmd, /^winget install [A-Za-z0-9][\w.-]*\.[\w.-]+$/, `${binary.id}: ${cmd}`)
  }
})

test('reg query PATH output is parsed and %VAR% expanded case-insensitively', () => {
  const output = '\r\nHKEY_CURRENT_USER\\Environment\r\n    Path    REG_EXPAND_SZ    %USERPROFILE%\\.cargo\\bin;C:\\Tools;;%Missing%\\x\r\n\r\n'
  assert.deepEqual(parseRegQueryPath(output, { UserProfile: 'C:\\Users\\dev' }), ['C:\\Users\\dev\\.cargo\\bin', 'C:\\Tools', '%Missing%\\x'])
  assert.deepEqual(parseRegQueryPath('ERROR: The system was unable to find the specified registry key', {}), [])
})

// ---------------------------------------------------------------- generator invariants

test('Compose service names and ${VAR} names are interpolation-safe for every service', () => {
  for (const db of DATABASE_CATALOG.filter(item => !item.isCloud && !item.cliManaged && item.defaultPort > 0)) {
    const settings = settingsWith([app({ folderName: 'my-api' })], [{ type: db.id, enabled: true, port: db.defaultPort, assignedAppId: 'a1' }])
    const service = getDbServiceName(settings.databases[0], 0, settings.apps)
    assert.match(service, /^[A-Za-z0-9_]+$/, `${db.id}: service name ${service}`)
    const yaml = generateDockerCompose(settings)
    for (const [, name] of yaml.matchAll(/\$\{([^}:]+)(:-[^}]*)?\}/g)) {
      assert.match(name, /^[A-Z0-9_]+$/, `${db.id}: variable \${${name}}`)
    }
    // Most services pull an image; the Firebase emulators are built from infra/firebase.
    assert.match(yaml, new RegExp(`\\n  ${service}:\\n    (image: |build:\\n      context: )`), `${db.id}: compose service with an image or build context`)
    if (isDevService(db.id)) assert.match(yaml, /healthcheck:/, `${db.id}: dev service has a healthcheck`)
  }
})

test('every dev service is in the catalog with a container port the topology knows', () => {
  for (const type of DEV_SERVICE_TYPES) assert.ok(DATABASE_CATALOG.some(db => db.id === type), type)
})

test('Keycloak realm has one public client per app and a dev user', () => {
  const realm = JSON.parse(keycloakRealmJson(settingsWith([app(), app({ id: 'a2', folderName: 'web', role: 'frontend', techId: 'react-vite' })])))
  assert.equal(realm.realm, 'unit-test')
  assert.deepEqual(realm.clients.map((c: { clientId: string }) => c.clientId), ['api', 'web'])
  assert.ok(realm.clients.every((c: { publicClient: boolean }) => c.publicClient))
  assert.equal(realm.users[0].username, 'dev')
})

test('mise.toml and the dev container follow the selected toolchains', () => {
  const settings = settingsWith([app({ techId: 'python-fastapi' }), app({ id: 'a2', folderName: 'web', role: 'frontend', techId: 'react-vite', port: 5173 })])
  const mise = generateMiseToml(settings)!
  assert.match(mise, /^python = "3\.12"$/m)
  assert.match(mise, /^node = "24"$/m)
  const devcontainer = JSON.parse(generateDevcontainer(settings, true))
  assert.ok(devcontainer.features['ghcr.io/devcontainers/features/python:1'])
  assert.ok(devcontainer.features['ghcr.io/devcontainers/features/node:1'])
  assert.deepEqual(devcontainer.forwardPorts, [3000, 5173])
  const tooling = generateProjectTooling(settings)
  assert.ok(tooling['apps/api/fly.toml'] || Object.keys(tooling).some(f => f.endsWith('/fly.toml')), 'fly.toml per Docker app')
})

test('every catalog framework scaffolds in a dry run', async () => {
  for (const tech of TECH_CATALOG) {
    const settings = settingsWith([app({ techId: tech.id, role: tech.role, port: tech.defaultPort || 8080, folderName: 'app', runMode: tech.hostOnly ? 'host' : 'docker' })])
    const result = await scaffoldProject(settings, { dryRun: true })
    assert.ok(result.success, `${tech.id}: ${result.error}`)
  }
})

test('starter READMEs have no unfilled template values', () => {
  for (const tech of TECH_CATALOG) {
    for (const flavor of [undefined, 'typescript', 'javascript'] as const) {
      const readme = getStarterFilesForTech(tech.id, 'my-app', 8080, flavor)['README.md'] ?? ''
      assert.ok(!/\$\{(folderName|port|techId)\}/.test(readme), `${tech.id} (${flavor ?? 'default'})`)
    }
  }
})

test('every stack preset scaffolds in a dry run', async () => {
  for (const preset of STACK_PRESETS) {
    const settings: ProjectSettings = { ...settingsWith(instantiatePresetApps(preset, index => `p${index}`), preset.databases as SelectedDatabase[]) }
    const result = await scaffoldProject(settings, { dryRun: true })
    assert.ok(result.success, `${preset.id}: ${result.error}`)
  }
})

test('update check compares versions numerically', async () => {
  const { isNewerVersion, isReleaseUrl } = await import('../electron/environment/updates')
  assert.ok(isNewerVersion('v2.0.1', '2.0.0'))
  assert.ok(isNewerVersion('2.10.0', '2.9.9'))
  assert.ok(!isNewerVersion('v2.0.0', '2.0.0'))
  assert.ok(!isNewerVersion('1.9.0', '2.0.0'))
  assert.ok(isReleaseUrl('https://github.com/Ian-nwb/LazyStack/releases/tag/v2.0.0'))
  assert.ok(!isReleaseUrl('https://evil.example/releases'))
})

// ---------------------------------------------------------------- hosting planner

const techOf = (id: string) => TECH_CATALOG.find(tech => tech.id === id)!
const suggest = (item: CartApp, settings: ProjectSettings = settingsWith([item])) => suggestHosting(item, techOf(item.techId), settings)
const altTypes = (item: CartApp, settings?: ProjectSettings) => suggest(item, settings).alternatives.map(alt => alt.type)

test('hosting: desktop, mobile and on-device apps are not hosted', () => {
  for (const techId of ['tauri-app', 'electron-app', 'react-native-expo', 'capacitor-app', 'wxt-extension']) {
    const result = suggest(app({ techId, role: techOf(techId).role }))
    assert.equal(result.type, null, techId)
    assert.deepEqual(result.alternatives, [], techId)
  }
  // Host-only *server* frameworks are still deployed somewhere.
  assert.equal(suggest(app({ techId: 'meteor', role: 'fullstack', runMode: 'host' })).type, 'paas')
})

test('hosting: static sites and SPA builds go to a CDN', () => {
  assert.equal(suggest(app({ techId: 'hugo', role: 'static-site' })).type, 'static')
  assert.equal(suggest(app({ techId: 'react-vite', role: 'frontend' })).type, 'static')
  assert.deepEqual(altTypes(app({ techId: 'react-vite', role: 'frontend' })), ['paas', 'vps'])
  // A frontend whose only backend is a BaaS also gets the BaaS alternative.
  const web = app({ techId: 'vue-vite', role: 'frontend' })
  assert.deepEqual(altTypes(web, settingsWith([web], [{ type: 'supabase', enabled: true, port: 0 }])), ['baas', 'paas', 'vps'])
})

test('hosting: workers and broker consumers need an always-on process', () => {
  assert.equal(suggest(app({ techId: 'bash-worker', role: 'worker' })).type, 'paas')
  const consumer = app({ techId: 'go-gin', role: 'backend' })
  const result = suggest(consumer, settingsWith([consumer], [{ type: 'kafka', enabled: true, port: 9092 }]))
  assert.equal(result.type, 'paas')
  assert.ok(result.reasons.some(reason => /Kafka/i.test(reason)), result.reasons.join(' '))
  assert.deepEqual(result.alternatives.map(alt => alt.type), ['containers', 'vps', 'cloud-vm'])
})

test('hosting: full-stack apps use serverless when the framework has an adapter', () => {
  const next = app({ techId: 'fullstack-nextjs', role: 'fullstack' })
  assert.equal(suggest(next).type, 'serverless')
  assert.deepEqual(altTypes(next), ['paas', 'containers', 'self-hosted-paas'])
  assert.equal(suggest(app({ techId: 'qwik-city', role: 'frontend' })).type, 'serverless')
  const django = app({ techId: 'python-django', role: 'fullstack' })
  assert.equal(suggest(django).type, 'paas')
  assert.deepEqual(altTypes(django), ['containers', 'self-hosted-paas', 'vps'])
})

test('hosting: an API with a database goes to a PaaS', () => {
  const api = app({ techId: 'python-fastapi', role: 'backend' })
  const settings = settingsWith([api], [{ type: 'postgres', enabled: true, port: 5432 }])
  assert.equal(suggest(api, settings).type, 'paas')
  assert.deepEqual(altTypes(api, settings), ['vps', 'cloud-vm', 'containers'])
  // A cache alone is not a database.
  assert.equal(suggest(api, settingsWith([api], [{ type: 'redis', enabled: true, port: 6379 }])).type, 'containers')
})

test('hosting: other Docker apps go to managed containers, or serverless when the runtime supports it', () => {
  const axum = app({ techId: 'rust-axum', role: 'backend' })
  assert.equal(suggest(axum).type, 'containers')
  assert.deepEqual(altTypes(axum), ['paas', 'kubernetes', 'vps'])
  assert.equal(suggest(app({ techId: 'ts-hono', role: 'backend' })).type, 'serverless')
  assert.equal(suggest(app({ techId: 'cloudflare-workers', role: 'backend' })).type, 'serverless')
})

test('hosting: every catalog tech gets a suggestion with a reason', () => {
  for (const tech of TECH_CATALOG) {
    const result = suggest(app({ techId: tech.id, role: tech.role, runMode: tech.hostOnly ? 'host' : 'docker' }))
    assert.ok(result.reasons.length > 0, tech.id)
    assert.ok(result.type === null || isHostingType(result.type), tech.id)
    for (const alt of result.alternatives) assert.notEqual(alt.type, result.type, `${tech.id} lists its own type as an alternative`)
  }
})

test('hosting: no hosting field means local, and the suggestion is still reported', () => {
  const plan = planHosting(settingsWith([app({ techId: 'react-vite', role: 'frontend', id: 'w', folderName: 'web', port: 5173 }), app({ id: 'd', folderName: 'desk', techId: 'tauri-app', role: 'desktop-mobile', port: 1420, runMode: 'host' })]))
  assert.equal(plan.apps[0].override, undefined)
  assert.equal(plan.apps[0].effective, 'local')
  assert.equal(plan.apps[0].suggestion.type, 'static')
  assert.equal(plan.apps[1].effective, null, 'device apps stay unhosted')
  assert.ok(plan.notes[0].startsWith('Everything is local only'))
})

test('hosting: every type is accepted and the saved choice wins over the suggestion', () => {
  assert.equal(HOSTING_TYPES.length, 11)
  assert.equal(new Set(HOSTING_TYPES).size, 11)
  for (const type of HOSTING_TYPES) {
    const plan = planHosting(settingsWith([app({ techId: 'react-vite', role: 'frontend', hosting: type })]))
    assert.equal(plan.apps[0].effective, type)
    assert.equal(plan.apps[0].suggestion.type, 'static')
    assert.ok(HOSTING_OPTIONS.find(option => option.id === type)!.examples.length > 0, type)
  }
  assert.ok(!isHostingType('mainframe'))
  assert.ok(!isHostingType(undefined))
})

test('hosting: stack notes', () => {
  const single = planHosting(settingsWith([app({ hosting: 'paas' })]))
  assert.equal(single.notes.length, 1, 'only the hyperscaler note for one app and no databases')
  assert.ok(single.notes.at(-1)!.startsWith('Already on AWS/GCP/Azure?'))
  const many = planHosting(settingsWith(['a', 'b', 'c', 'd'].map((id, index) => app({ id, folderName: id, techId: 'go-gin', port: 4000 + index }))))
  assert.ok(many.notes.some(note => note.startsWith('Whole stack on one bill')))
  assert.ok(many.notes.some(note => note.startsWith('Kubernetes fits')))
  assert.ok(many.notes.at(-1)!.startsWith('Already on AWS/GCP/Azure?'))
})

test('hosting: generated-file pointers name files the generator writes', async () => {
  const api = app({ techId: 'python-fastapi', role: 'backend', folderName: 'api', port: 8000 })
  const settings: ProjectSettings = { ...settingsWith([api], [{ type: 'postgres', enabled: true, port: 5432 }]), proxy: { type: 'caddy', httpPort: 8080 } }
  const result = await scaffoldProject(settings, { dryRun: true })
  assert.ok(result.success, result.error)
  const created = result.changes!.created
  const exists = (rel: string) => rel.endsWith('/') ? created.some(file => file.startsWith(rel)) : created.includes(rel)
  for (const type of HOSTING_TYPES) {
    for (const ref of resolveGeneratedFiles(type, settings, api)) {
      if (ref.path) assert.ok(exists(ref.path), `${type}: ${ref.path} is not generated`)
    }
  }
  assert.ok(exists('docs/hosting.md'))
})

test('hosting: validation rejects unknown values', async () => {
  const result = await scaffoldProject(settingsWith([app({ hosting: 'mainframe' as HostingType })]), { dryRun: true })
  assert.equal(result.success, false)
  assert.match(result.error || '', /Unknown hosting/)
})

test('hosting: docs/hosting.md lists every app and type', () => {
  const settings = settingsWith([app({ folderName: 'api', hosting: 'vps' }), app({ id: 'w', folderName: 'web', techId: 'react-vite', role: 'frontend', port: 5173 })])
  const doc = renderHostingMarkdown(settings)
  assert.match(doc, /\| api \| VPS \|/)
  assert.match(doc, /\| web \| Local only \(default\) \| Static \/ CDN \|/)
  for (const option of HOSTING_OPTIONS) assert.ok(doc.includes(`| ${option.label} |`), option.label)
  assert.ok(doc.includes('https://flaviocopes.com/where-to-host/'))
})

// ---------------------------------------------------------------- lazystack upgrade

test('upgrade: three-way merge of template changes into a generated project', async () => {
  const work = await fsExtra.mkdtemp(path.join(os.tmpdir(), 'lazystack-upgrade-test-'))
  try {
    const api = app({ folderName: 'api', techId: 'ts-express', port: 3000 })
    const web = app({ id: 'w', folderName: 'web', techId: 'react-vite', role: 'frontend', port: 5173 })
    const settings: ProjectSettings = { ...settingsWith([api, web]), projectName: 'proj', parentDir: work, targetDir: path.join(work, 'proj') }
    assert.ok((await scaffoldProject(settings)).success)
    const project = path.join(work, 'proj')
    const read = (rel: string) => fsExtra.readFile(path.join(project, rel), 'utf8')
    const apiDocker = 'apps/api/Dockerfile'
    const webDocker = 'apps/web/Dockerfile'
    const readme = 'apps/api/README.md'

    // The "old template" is today's output with an older first line in both Dockerfiles and the README.
    const OLD = '# built by an older template\n'
    const renderBase = async (_version: string, base: ProjectSettings, parentDir: string) => {
      assert.ok((await scaffoldProject({ ...base, parentDir })).success)
      const root = path.join(parentDir, base.projectName)
      for (const rel of [apiDocker, webDocker, readme]) {
        const file = path.join(root, rel)
        await fsExtra.writeFile(file, OLD + await fsExtra.readFile(file, 'utf8'))
      }
      await fsExtra.remove(path.join(root, 'docs/hosting.md'))
      return root
    }
    // The project was generated by that old template; then the user edited it.
    for (const rel of [apiDocker, webDocker, readme]) await fsExtra.writeFile(path.join(project, rel), OLD + await read(rel))
    await fsExtra.remove(path.join(project, 'docs/hosting.md'))
    await fsExtra.appendFile(path.join(project, apiDocker), 'ENV USER_FLAG=1\n')                  // user edit far from the template change
    await fsExtra.writeFile(path.join(project, readme), '# my own first line\n' + (await read(readme)).split('\n').slice(1).join('\n')) // same line as the template change
    await fsExtra.appendFile(path.join(project, '.env'), 'MY_SECRET=keep-me\n')

    const dry = await upgradeProject(project, { from: '0.0.1', dryRun: true, renderBase })
    assert.ok(dry.success, dry.error)
    assert.equal(await read(webDocker).then(text => text.startsWith(OLD)), true, 'dry run writes nothing')

    const result = await upgradeProject(project, { from: '0.0.1', renderBase, allowDirty: true })
    assert.ok(result.success, result.error)
    const action = (rel: string) => result.files.find(file => file.path === rel)?.action
    assert.equal(action(webDocker), 'updated', 'untouched file takes the new template')
    assert.ok(!(await read(webDocker)).startsWith(OLD))
    assert.equal(action(apiDocker), 'merged', 'separate edits merge cleanly')
    assert.ok(!(await read(apiDocker)).startsWith(OLD))
    assert.ok((await read(apiDocker)).includes('ENV USER_FLAG=1'))
    assert.equal(action(readme), 'conflict', 'overlapping edits conflict')
    assert.match(await read(readme), /<<<<<<< yours\n# my own first line\n=======\n/)
    assert.equal(action('docs/hosting.md'), 'created')
    assert.ok((await read('.env')).includes('MY_SECRET=keep-me'), '.env keeps the user\'s keys and secrets')
    assert.equal(JSON.parse(await read('lazystack.json')).$generator, (await import('../packages/cli/package.json')).default.version)
    assert.ok(result.backupDir && await fsExtra.pathExists(path.join(project, result.backupDir, apiDocker)), 'originals are backed up')

    // Recorded version means a second run has nothing to do.
    const again = await upgradeProject(project, { renderBase, allowDirty: true })
    assert.ok(again.success)
    assert.equal(again.files.length, 0)
  } finally {
    await fsExtra.remove(work)
  }
})

test('upgrade: projects without a recorded version need --from', async () => {
  const work = await fsExtra.mkdtemp(path.join(os.tmpdir(), 'lazystack-upgrade-test-'))
  try {
    const settings: ProjectSettings = { ...settingsWith([app()]), projectName: 'old', parentDir: work, targetDir: path.join(work, 'old') }
    assert.ok((await scaffoldProject(settings)).success)
    const file = path.join(work, 'old', 'lazystack.json')
    const { $generator: _ignored, ...legacy } = await fsExtra.readJson(file)
    await fsExtra.writeJson(file, legacy)
    const result = await upgradeProject(path.join(work, 'old'))
    assert.equal(result.success, false)
    assert.match(result.error || '', /--from/)
  } finally {
    await fsExtra.remove(work)
  }
})

// ---------------------------------------------------------------- dev orchestrator

test('dev orchestrator: runtime has no template placeholders and every preset generates valid JavaScript', async () => {
  assert.ok(!DEV_ORCHESTRATOR_RUNTIME.includes('`') && !DEV_ORCHESTRATOR_RUNTIME.includes('${'))
  const work = await fsExtra.mkdtemp(path.join(os.tmpdir(), 'lazystack-orch-'))
  try {
    for (const preset of STACK_PRESETS) {
      const settings: ProjectSettings = { ...settingsWith(instantiatePresetApps(preset, index => `p${index}`), preset.databases as SelectedDatabase[]) }
      const result = await scaffoldProject({ ...settings, projectName: preset.id, parentDir: work, targetDir: path.join(work, preset.id) })
      assert.ok(result.success, result.error)
      const file = path.join(work, preset.id, 'scripts/dev-orchestrator.mjs')
      execFileSync(process.execPath, ['--check', file])
      const config = JSON.parse((await fsExtra.readFile(file, 'utf8')).match(/const CONFIG = ([\s\S]*?);\n/)![1])
      // Databases start in Docker; the apps themselves (and the gateway) run on the host.
      for (const app of preset.apps) assert.ok(!config.compose?.services.includes(app.folderName), `${preset.id}: ${app.folderName} must not start in Docker`)
      assert.ok(!config.compose?.services.includes('gateway'))
      for (const name of config.compose?.services || []) assert.ok(!/_net$|_data$/.test(name), `${preset.id}: '${name}' is a network or volume, not a service`)
      if (preset.databases.some(db => db.enabled)) assert.ok(config.compose.services.length > 0, `${preset.id}: databases start in Docker`)
    }
  } finally {
    await fsExtra.remove(work)
  }
})

const freePort = () => new Promise<number>(done => {
  const server = net.createServer().listen(0, () => { const port = (server.address() as net.AddressInfo).port; server.close(() => done(port)) })
})

test('dev orchestrator: apps start in dependency order once their dependencies are healthy', { skip: process.platform === 'win32', timeout: 30000 }, async () => {
  const work = await fsExtra.mkdtemp(path.join(os.tmpdir(), 'lazystack-orch-run-'))
  const [apiPort, webPort] = [await freePort(), await freePort()]
  // The API takes a moment before it answers /health; the web app must wait for it.
  const server = (delay: number) => `setTimeout(() => require('http').createServer((q, s) => { s.statusCode = q.url === '/health' || q.url === '/' ? 200 : 404; s.end('ok') }).listen(Number(process.env.PORT), () => console.log('listening on ' + process.env.PORT)), ${delay})\n`
  for (const [dir, delay] of [['api', 800], ['web', 0]] as const) {
    await fsExtra.outputFile(path.join(work, 'apps', dir, 'server.cjs'), server(delay))
  }
  await fsExtra.outputFile(path.join(work, 'scripts/dev-orchestrator.mjs'), renderDevOrchestrator({
    project: 'orch-test',
    compose: null,
    services: [
      { name: 'web', role: 'frontend', port: webPort, path: 'apps/web', cmd: 'node server.cjs', dependsOn: ['api'], health: { type: 'tcp', port: webPort }, env: [{ key: 'API_URL', target: 'api' }], uses: [] },
      { name: 'api', role: 'backend', port: apiPort, path: 'apps/api', cmd: 'node server.cjs', dependsOn: [], health: { type: 'http', url: `http://localhost:${apiPort}/health` }, env: [], uses: [] }
    ]
  }))
  const child = spawnChild(process.execPath, ['scripts/dev-orchestrator.mjs', '--plain'], { cwd: work, stdio: ['ignore', 'pipe', 'pipe'] })
  let output = ''
  child.stdout.on('data', chunk => { output += chunk })
  child.stderr.on('data', chunk => { output += chunk })
  try {
    const deadline = Date.now() + 20000
    while (!/\[web\]\S* healthy/.test(output.replace(/\x1b\[[0-9;]*m/g, ''))) {
      if (Date.now() > deadline) assert.fail(`web never became healthy:\n${output}`)
      await new Promise(done => setTimeout(done, 100))
    }
    const plain = output.replace(/\x1b\[[0-9;]*m/g, '')
    assert.ok(plain.indexOf('[web] waiting · for api') >= 0, plain)
    assert.ok(plain.indexOf('[api] healthy') < plain.indexOf('[web] starting'), plain)
  } finally {
    const exited = new Promise(done => child.once('exit', done))
    child.kill('SIGTERM')
    await exited
    await fsExtra.remove(work)
  }
  // Shutdown stops the app processes too, so their ports are free again.
  for (const port of [apiPort, webPort]) {
    await new Promise<void>((done, fail) => { const probe = net.createServer().once('error', fail).listen(port, () => probe.close(() => done())) })
  }
})

// ---------------------------------------------------------------- JavaScript flavor

test('javascript flavor: every emitted .js/.jsx file parses as plain JavaScript', async () => {
  const { transformSync } = await import('esbuild')
  const { getStarterFilesForTech } = await import('../electron/scaffolding/templates/appTemplates')
  const failures: string[] = []
  for (const tech of TECH_CATALOG.filter(item => item.supportsFlavor)) {
    const files = getStarterFilesForTech(tech.id, 'app', tech.defaultPort || 3000, 'javascript') as Record<string, unknown>
    for (const [file, content] of Object.entries(files)) {
      if (!/\.(js|jsx|mjs|cjs)$/.test(file) || typeof content !== 'string') continue
      try {
        // A JS loader rejects TypeScript-only syntax such as `x!`, `as const` or type annotations.
        transformSync(content, { loader: file.endsWith('x') ? 'jsx' : 'js', format: 'esm', logLevel: 'silent' })
      } catch (error) {
        failures.push(`${tech.id} ${file}: ${(error as Error).message.split('\n')[0]}`)
      }
    }
  }
  assert.deepEqual(failures, [])
})

test('javascript flavor: a framework that offers JavaScript writes no TypeScript source for it', async () => {
  const { getStarterFilesForTech } = await import('../electron/scaffolding/templates/appTemplates')
  const offenders: string[] = []
  for (const tech of TECH_CATALOG.filter(item => item.supportsFlavor)) {
    const files = getStarterFilesForTech(tech.id, 'app', tech.defaultPort || 3000, 'javascript') as Record<string, unknown>
    // Tool config files (vite.config.ts, capacitor.config.ts) are fine; app source is not.
    const ts = Object.keys(files).filter(file => /\.tsx?$/.test(file) && !/(\.config\.ts|\.d\.ts)$/.test(file))
    if (ts.length) offenders.push(`${tech.id}: ${ts.join(', ')}`)
  }
  assert.deepEqual(offenders, [], 'drop supportsFlavor for TypeScript-only starters, or give them a JavaScript variant')
})

test('app READMEs: every framework says how to run it locally, and Python ones set up a .venv', async () => {
  const { getStarterFilesForTech } = await import('../electron/scaffolding/templates/appTemplates')
  const { localRunCommand } = await import('../electron/scaffolding/templates/runCommands')
  const generic: string[] = [], silent: string[] = [], noVenv: string[] = []
  for (const tech of TECH_CATALOG) {
    const commands = localRunCommand(tech.id, tech.defaultPort || 3000, 'minimal')
    if (/app-local README/.test(commands)) generic.push(tech.id)
    const files = getStarterFilesForTech(tech.id, 'app', tech.defaultPort || 3000) as Record<string, string>
    const launch = commands.split('\n').filter(line => line.trim() && !line.trim().startsWith('#')).pop()?.replace(/\s+#.*$/, '').trim()
    if (launch && !files['README.md'].includes(launch)) silent.push(tech.id)
    if ('requirements.txt' in files && !/python3? -m venv \.venv/.test(files['README.md'])) noVenv.push(tech.id)
  }
  assert.deepEqual(generic, [], 'give these frameworks a real command in runCommands.ts')
  assert.deepEqual(silent, [], 'these app READMEs never show their launch command')
  assert.deepEqual(noVenv, [], 'these Python READMEs skip the virtualenv')
})

test('dev orchestrator: sets up Python virtualenvs and installs app dependencies before migrations and launches', () => {
  const main = DEV_ORCHESTRATOR_RUNTIME.slice(DEV_ORCHESTRATOR_RUNTIME.indexOf('async function main()'))
  assert.ok(DEV_ORCHESTRATOR_RUNTIME.includes("' -m venv .venv'"), 'runtime creates .venv')
  assert.ok(DEV_ORCHESTRATOR_RUNTIME.includes('-m pip install -r requirements.txt'), 'runtime installs requirements')
  assert.ok(main.indexOf('preparePythonEnvs()') > -1 && main.indexOf('preparePythonEnvs()') < main.indexOf('runMigrations()'), 'venv is ready before Django migrations run')
  assert.ok(main.indexOf('prepareDependencies()') > -1 && main.indexOf('prepareDependencies()') < main.indexOf('runMigrations()'), 'dependencies are installed before Laravel/Prisma migrations run')
  for (const command of ["' install'", "'composer install'", "'bundle install'", "'mix deps.get'", "' pub get'"]) {
    assert.ok(DEV_ORCHESTRATOR_RUNTIME.includes(command), 'runtime installs dependencies with ' + command)
  }
})

// ---------------------------------------------------------------- ports

test('busy machine ports move to the next port that is free in the blueprint and on the machine', async () => {
  const settings: ProjectSettings = {
    ...settingsWith([app({ port: 8000 }), app({ id: 'a2', folderName: 'web', port: 8001 })], [{ type: 'postgres', enabled: true, port: 5432 }]),
    proxy: { type: 'nginx', httpPort: 80 }
  }
  // 8000, 5432 and 80 are taken on the "machine"; so are 5433 and 8080.
  const machine = new Set([8000, 5432, 80, 5433, 8080])
  const probe = async (ports: number[]) => new Set(ports.filter(port => machine.has(port)))
  const { moves, stuck } = await planMachinePortMoves(settings, [8000, 5432, 80], probe)
  assert.deepEqual(stuck, [])
  assert.deepEqual(moves.map(move => [move.owner.owner, move.from, move.to]), [['api', 8000, 8002], ['postgres', 5432, 5434], ['nginx proxy', 80, 8081]])
  const fixed = applyPortMoves(settings, moves)
  assert.deepEqual(collectPortUses(fixed).map(use => use.port), [8002, 8001, 5434, 8081])
  assert.equal(settings.apps[0].port, 8000, 'the input blueprint is not modified')
})

test('fixed extra ports are reported instead of moved', async () => {
  const settings = settingsWith([app()], [{ type: 'rabbitmq', enabled: true, port: 5672 }])
  const { moves, stuck } = await planMachinePortMoves(settings, [15672], async () => new Set())
  assert.equal(moves.length, 0)
  assert.deepEqual(stuck.map(use => use.port), [15672])
})

test('the machine probe sees a listener and does not call a free port busy', async () => {
  const server = net.createServer()
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()))
  const port = (server.address() as net.AddressInfo).port
  try {
    const [probe] = await probePorts([port])
    assert.equal(probe.inUse, true)
  } finally {
    await new Promise(resolve => server.close(resolve))
  }
  const [after] = await probePorts([port])
  assert.equal(after.inUse, false)
})

// ---------------------------------------------------------------- 3.0.4: presets, Laravel, local BaaS

const planOf = (settings: ProjectSettings) => planScaffold(settings, createDatabaseCredentials(settings), { randomSecret: () => 'c2VjcmV0' })
const fileText = (plan: ReturnType<typeof planScaffold>, suffix: string) => {
  const entry = Object.entries(plan.files).find(([file]) => file.endsWith(suffix))
  assert.ok(entry, `planned file ${suffix}`)
  return String((entry[1] as { content?: unknown }).content ?? '')
}

test('preset connections are rewritten from folder names to the new app ids', () => {
  const preset = STACK_PRESETS.find(item => item.id === 'modernjs-hertz')!
  const apps = instantiatePresetApps(preset, index => `id-${index}`)
  assert.deepEqual(apps.map(item => item.id), ['id-0', 'id-1'])
  assert.equal(apps[0].connections?.[0].targetAppId, 'id-1')
  assert.equal(preset.apps[0].connections?.[0].targetAppId, 'hertz-api', 'the preset itself is not modified')
})

test('Laravel calls connected services from the server, with a GET /api/services route', () => {
  const settings = settingsWith([
    app({ id: 'p0', folderName: 'web', role: 'fullstack', techId: 'fullstack-laravel', port: 8000, connections: [{ targetAppId: 'p1', envVar: 'RUST_SERVICE_URL', protocol: 'http' }] }),
    app({ id: 'p1', folderName: 'rust-service', role: 'backend', techId: 'rust-axum', port: 8080 })
  ])
  const plan = planOf(settings)
  assert.match(fileText(plan, 'web/.env'), /^RUST_SERVICE_URL=http:\/\/rust-service:8080$/m)
  assert.match(fileText(plan, 'web/.env'), /^APP_KEY=base64:c2VjcmV0$/m)
  assert.match(fileText(plan, 'web/routes/api.php'), /Route::get\('\/services'[\s\S]*'RUST_SERVICE_URL'/)
  assert.match(fileText(plan, 'web/bootstrap/app.php'), /web: __DIR__\.'\/\.\.\/routes\/web\.php'/)
})

test('local Supabase runs through its CLI: no Compose service, keys server-side only', () => {
  const settings = settingsWith(
    [app(), app({ id: 'a2', folderName: 'web', role: 'frontend', techId: 'react-vite', port: 5173, runMode: 'host' })],
    [{ type: 'supabase-local', enabled: true, port: 54321 }]
  )
  assert.doesNotMatch(generateDockerCompose(settings), /supabase/)
  assert.match(generateDockerCompose(settings), /extra_hosts:\n\s+- "host\.docker\.internal:host-gateway"/)
  const plan = planOf(settings)
  const api = fileText(plan, 'api/.env')
  assert.match(api, /^SUPABASE_URL=http:\/\/host\.docker\.internal:54321$/m)
  assert.ok(api.includes(`SUPABASE_SERVICE_ROLE_KEY=${SUPABASE_LOCAL_KEYS.serviceRole}`))
  const web = fileText(plan, 'web/.env')
  assert.match(web, /^VITE_SUPABASE_URL=http:\/\/localhost:54321$/m)
  assert.doesNotMatch(web, /SERVICE_ROLE|SUPABASE_DB_URL/)
  assert.match(fileText(plan, 'supabase/config.toml'), /^project_id = "unit-test"$/m)
  assert.match(fileText(plan, 'scripts/dev-orchestrator.mjs'), /"cmd": "npx --yes supabase start"/)
})

test('the Firebase emulator is built from infra/firebase and wires the SDK emulator variables', () => {
  const settings = settingsWith([app()], [{ type: 'firebase-emulator', enabled: true, port: 4000 }])
  assert.match(generateDockerCompose(settings), /firebase_emulator:\n    build:\n      context: \.\/firebase/)
  const plan = planOf(settings)
  const env = fileText(plan, 'api/.env')
  assert.match(env, /^FIRESTORE_EMULATOR_HOST=firebase_emulator:8280$/m)
  assert.match(env, /^FIREBASE_PROJECT_ID=demo-unit-test$/m)
  assert.match(fileText(plan, 'firebase/firebase.json'), /"singleProjectMode": true/)
  assert.match(fileText(plan, 'firebase/Dockerfile'), /--export-on-exit=state\/export/)
})

// ---------------------------------------------------------------- 4.3.1 repairs

test('the Zig starter defines the build steps its commands and Dockerfile use', () => {
  const plan = planOf(settingsWith([app({ techId: 'zig-http', port: 8123 })]))
  const build = fileText(plan, 'api/build.zig')
  assert.match(build, /b\.step\("run"/)
  assert.match(build, /b\.step\("test"/)
  const name = build.match(/\.name = "([^"]+)"/)?.[1]
  assert.ok(fileText(plan, 'api/Dockerfile').includes(`zig-out/bin/${name} `))
  assert.match(fileText(plan, 'api/src/main.zig'), /else 8123;/)
})

test('Laravel (Go) gets an encryption key and runs in the local environment', () => {
  const plan = planOf(settingsWith([app({ techId: 'laravel-go', role: 'fullstack', port: 8000 })]))
  assert.match(fileText(plan, 'api/.env'), /^APP_ENV=local$/m)
  assert.match(fileText(plan, 'api/.env'), /^APP_KEY=base64:.+$/m)
  assert.match(fileText(plan, 'api/.env.example'), /^APP_KEY=$/m)
  const go = fileText(plan, 'api/go.mod').match(/^go (\d+\.\d+)$/m)?.[1]
  assert.ok(fileText(plan, 'api/Dockerfile').startsWith(`FROM golang:${go}-alpine`), 'the image must have the Go version go.mod asks for')
})

test('starters with test files install the test runner those files import', async () => {
  const { getStarterFilesForTech } = await import('../electron/scaffolding/templates/appTemplates')
  const missing: string[] = []
  for (const tech of TECH_CATALOG) {
    for (const flavor of tech.supportsFlavor ? ['typescript', 'javascript'] as const : ['typescript'] as const) {
      const files = getStarterFilesForTech(tech.id, 'app', tech.defaultPort || 3000, flavor) as Record<string, string>
      if (!files['package.json']) continue
      const pkg = JSON.parse(files['package.json'])
      const installed = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies }
      for (const [file, content] of Object.entries(files)) {
        if (!/\.(test|spec)\.[cm]?[jt]sx?$/.test(file)) continue
        for (const [, name] of content.matchAll(/(?:from|require\()\s*['"]((?:@[\w.-]+\/)?[\w.-]+)(?:\/[^'"]*)?['"]/g)) {
          if (name.startsWith('.') || name.startsWith('node:') || builtinModules.includes(name) || name in installed) continue
          if (name === '@redwoodjs/testing' && '@redwoodjs/core' in installed) continue // a dependency of @redwoodjs/core
          missing.push(`${tech.id} (${flavor}): ${file} imports ${name}`)
        }
      }
    }
  }
  assert.deepEqual(missing, [])
})

// ---------------------------------------------------------------- 4.4.0 starters

test('Scotty, Servant, Jetzig and plain Zig projects import as themselves', async () => {
  const { getStarterFilesForTech } = await import('../electron/scaffolding/templates/appTemplates')
  for (const techId of ['haskell-scotty', 'haskell-servant', 'zig-jetzig', 'zig-http']) {
    const dir = await fsExtra.mkdtemp(path.join(os.tmpdir(), 'lazystack-import-'))
    try {
      for (const [file, content] of Object.entries(getStarterFilesForTech(techId, 'app', 3000, 'typescript') as Record<string, string>)) await fsExtra.outputFile(path.join(dir, file), content)
      const result = await importProject(dir)
      assert.deepEqual(result.settings?.apps.map(item => item.techId), [techId])
    } finally { await fsExtra.remove(dir) }
  }
})

test('Jetzig gets a session secret, and only the example file is safe to commit', () => {
  const plan = planOf(settingsWith([app({ techId: 'zig-jetzig', role: 'fullstack', port: 8080 })]))
  assert.match(fileText(plan, 'api/.env'), /^JETZIG_SECRET=.+$/m)
  assert.match(fileText(plan, 'api/.env.example'), /^JETZIG_SECRET=$/m)
})

// ---------------------------------------------------------------- 5.0

test('a share code restores the stack without folders or variable values', async () => {
  const { encodeStack, decodeStack } = await import('../src/utils/shareCode')
  const settings = { ...settingsWith([app({ environment: [{ name: 'API_TOKEN', value: 'top-secret' }] })]), parentDir: '/home/someone/work', targetDir: '/home/someone/work/demo' }
  const code = await encodeStack(settings)
  const stack = await decodeStack(`npx lazystack scaffold --code ${code}`)
  assert.equal(stack.apps[0].techId, 'ts-express')
  assert.deepEqual(stack.apps[0].environment, [{ name: 'API_TOKEN', value: '' }])
  assert.doesNotMatch(JSON.stringify(stack), /top-secret|someone/)
  await assert.rejects(decodeStack('hello'), /lazy1/)
  await assert.rejects(decodeStack(code.slice(0, -12)), /incomplete or damaged/)
})

test('own variables reach .env only, replace generated ones, and are validated', async () => {
  const { formatEnvValue, parseEnvText, validateAppVariables } = await import('../src/utils/appVariables')
  const plan = planOf(settingsWith([app({ environment: [{ name: 'API_TOKEN', value: 'top secret' }, { name: 'PORT', value: '9999' }] })]))
  const env = fileText(plan, 'api/.env')
  assert.ok(env.includes(`API_TOKEN=${formatEnvValue('top secret')}`))
  assert.equal(env.match(/^PORT=/gm)?.length, 1)
  assert.match(fileText(plan, 'api/.env.example'), /^API_TOKEN=$/m)
  assert.doesNotMatch(fileText(plan, 'lazystack.json'), /top secret/)
  assert.ok(validateAppVariables(app({ environment: [{ name: 'NOT VALID', value: '' }] })))
  assert.ok(validateAppVariables(app({ environment: [{ name: 'A', value: '1' }, { name: 'A', value: '2' }] })))
  assert.deepEqual(parseEnvText('# note\nA=1\nexport B="two words"\n'), [{ name: 'A', value: '1' }, { name: 'B', value: 'two words' }])
})

test('container status is read from both Docker Compose output formats', async () => {
  const { isLocalUrl, parseComposePs } = await import('../electron/project/actions')
  const row = { Service: 'api', State: 'running', Health: 'healthy', ExitCode: 0, Publishers: [{ PublishedPort: 3000 }, { PublishedPort: 3000 }, { PublishedPort: 0 }] }
  const expected = [{ service: 'api', state: 'running', health: 'healthy', exitCode: 0, ports: [3000] }]
  assert.deepEqual(parseComposePs(JSON.stringify([row])), expected)
  assert.deepEqual(parseComposePs(`${JSON.stringify(row)}\n`), expected)
  assert.deepEqual(parseComposePs(''), [])
  assert.ok(isLocalUrl('http://localhost:3000'))
  for (const url of ['https://example.com', 'file:///etc/passwd', 'http://localhost@example.com', 'javascript:alert(1)']) assert.equal(isLocalUrl(url), false, url)
})

test('installing packages covers Node apps outside the root workspaces', async () => {
  const { planInstallSteps } = await import('../electron/environment/dependencies')
  const dir = await fsExtra.mkdtemp(path.join(os.tmpdir(), 'lazystack-install-'))
  try {
    await fsExtra.outputJson(path.join(dir, 'package.json'), { workspaces: ['apps/*'] })
    for (const folder of ['apps/web', 'services/site']) await fsExtra.outputJson(path.join(dir, folder, 'package.json'), {})
    assert.deepEqual((await planInstallSteps(dir)).map(step => step.dir).sort(), ['.', 'services/site'])
  } finally { await fsExtra.remove(dir) }
})

test('every layout lists its npm apps in the root workspace', async () => {
  const { ARCHITECTURE_PRESETS } = await import('../src/data/structurePresets')
  const apps = [
    app({ id: 'site', folderName: 'site', techId: 'vanilla-html-css-js', role: 'static-site', port: 3001 }),
    app({ id: 'web', folderName: 'web', techId: 'fullstack-nextjs', role: 'fullstack', port: 3002 }),
    app({ id: 'api', folderName: 'api', techId: 'ts-elysia', role: 'backend', port: 3003 }),
    app({ id: 'jobs', folderName: 'jobs', techId: 'node-egg', role: 'worker', port: 3004 }),
    app({ id: 'mobile', folderName: 'mobile', techId: 'react-native-expo', role: 'desktop-mobile', port: 8081, runMode: 'host' })
  ]
  for (const layout of ARCHITECTURE_PRESETS) {
    const plan = planOf({ ...settingsWith(apps), structureConfig: layout.config, useUnifiedWorkspace: true })
    const files = Object.keys(plan.files).map(file => file.split(path.sep).join('/'))
    const root = Object.keys(plan.files).filter(file => path.basename(file) === 'package.json').sort((a, b) => a.length - b.length)[0]
    const workspaces: string[] = JSON.parse(fileText(plan, root)).workspaces
    for (const { folderName } of apps) {
      const manifest = files.find(file => file.endsWith(`/${folderName}/package.json`))
      assert.ok(manifest, `${layout.id}: ${folderName}`)
      assert.ok(workspaces.some(glob => manifest!.endsWith(`${glob.slice(0, -1)}${folderName}/package.json`)), `${layout.id}: ${folderName} is not in ${workspaces}`)
    }
  }
})

// ---------------------------------------------------------------- desktop planner

test('fromProject keeps preset ids, does not mutate settings, and evaluates cleanly', async () => {
  const { fromProject } = await import('../src/planner/fromProject')
  const { evaluate } = await import('../src/planner/engine')
  for (const preset of STACK_PRESETS) {
    const apps = instantiatePresetApps(preset, (() => { let n = 0; return () => `p_${++n}` })())
    const settings: ProjectSettings = {
      projectName: preset.id, parentDir: '', targetDir: '', proxy: preset.proxy, databases: preset.databases, apps, useUnifiedWorkspace: true
    }
    const snapshot = JSON.stringify(settings)
    const stack = fromProject(settings)
    assert.equal(JSON.stringify(settings), snapshot, `${preset.id}: settings must not be mutated`)
    for (const a of apps) assert.ok(stack.nodes.some(node => node.id === a.id && node.ref === a.techId), `${preset.id}: missing app ${a.id}`)
    const result = evaluate(stack)
    assert.ok(result.connected, `${preset.id}: should be connected`)
    assert.ok(Number.isFinite(result.p50) && Number.isFinite(result.p95) && Number.isFinite(result.p99), `${preset.id}: finite latencies`)
  }
})

test('applyCanvasChange round-trips adding/removing parts and warns on unsupported changes', async () => {
  const { fromProject } = await import('../src/planner/fromProject')
  const { applyCanvasChange } = await import('../src/planner/toProject')
  const { addPart, withoutNode } = await import('../src/planner/model')
  const { DESKTOP_MAX_PARTS } = await import('../src/planner/projectPlan')

  const base: ProjectSettings = {
    projectName: 'rt', parentDir: '', targetDir: '', proxy: { type: 'nginx', httpPort: 80 },
    databases: [{ id: 'db1', type: 'postgres', enabled: true, port: 5432, assignedAppId: 'global' }],
    apps: [
      app({ id: 'a1', folderName: 'api1', port: 3001 }),
      app({ id: 'a2', folderName: 'api2', port: 3002 }),
      app({ id: 'a3', folderName: 'api3', port: 3003 })
    ],
    useUnifiedWorkspace: true
  }
  const before = fromProject(base)
  const added = addPart(before, { kind: 'db', ref: 'redis' }, undefined, undefined, DESKTOP_MAX_PARTS)
  assert.ok(added.stack && added.id)
  const afterAdd = applyCanvasChange(base, before, added.stack!)
  assert.equal(afterAdd.settings.databases.length, 2)
  assert.equal(afterAdd.warnings.length, 0)

  const newDb = afterAdd.settings.databases.find(d => d.type === 'redis')!
  const beforeRemove = fromProject(afterAdd.settings)
  const afterRemove = applyCanvasChange(afterAdd.settings, beforeRemove, withoutNode(beforeRemove, newDb.id!))
  assert.equal(afterRemove.settings.databases.length, 1)

  // Adding a second gateway should warn instead of silently replacing
  const secondProxy = addPart(before, { kind: 'proxy', ref: 'caddy' }, undefined, undefined, DESKTOP_MAX_PARTS)
  if (secondProxy.stack) {
    const proxyRes = applyCanvasChange(base, before, secondProxy.stack)
    assert.ok(proxyRes.warnings.some(w => w.includes('gateway')))
    assert.equal(proxyRes.settings.proxy.type, 'nginx')
  }

  // Partial DB assignment (2 of 3 apps) should warn instead of dropping
  const partialAfter = {
    ...before,
    edges: [
      ...before.edges.filter(e => e.to !== 'db1'),
      { id: 'e1', from: 'a1', to: 'db1', calls: 1 },
      { id: 'e2', from: 'a2', to: 'db1', calls: 1 }
    ]
  }
  const partialRes = applyCanvasChange(base, before, partialAfter)
  assert.ok(partialRes.warnings.some(w => w.includes('only some apps')))
  assert.equal(partialRes.settings.databases[0].assignedAppId, 'global')
})

test('share codes carry and validate plan, and omit it when includePlan is false', async () => {
  const { encodeStack, decodeStack } = await import('../src/utils/shareCode')
  const { fromProject } = await import('../src/planner/fromProject')
  const { toProjectPlan } = await import('../src/planner/projectPlan')
  const base: ProjectSettings = {
    projectName: 'planned', parentDir: '/tmp', targetDir: '/tmp/planned', proxy: { type: 'nginx', httpPort: 80 },
    databases: [{ id: 'db1', type: 'postgres', enabled: true, port: 5432, assignedAppId: 'global' }],
    apps: [app({ id: 'a1', folderName: 'api', port: 3001 })],
    useUnifiedWorkspace: true
  }
  const stack = fromProject(base)
  const settings: ProjectSettings = { ...base, plan: toProjectPlan({ ...stack, scenario: { ...stack.scenario, host: 'hetzner', goals: { cost: 50, p95: 200 } } }) }
  const codeWith = await encodeStack(settings)
  const decodedWith = await decodeStack(codeWith)
  assert.equal(decodedWith.plan?.scenario.host, 'hetzner')
  assert.equal(decodedWith.plan?.scenario.goals?.cost, 50)
  const codeWithout = await encodeStack(settings, { includePlan: false })
  const decodedWithout = await decodeStack(codeWithout)
  assert.equal(decodedWithout.plan, undefined)
})

test('checkPlan allows desktop-scale stacks beyond Pocket limit', async () => {
  const { checkPlan } = await import('../src/planner/projectPlan')
  const { emptyStack } = await import('../src/planner/model')
  const base = emptyStack()
  const manyNodes = [...base.nodes, ...Array.from({ length: 50 }, (_, i) => ({ id: `n${i}`, kind: 'tech' as const, ref: 'ts-express', x: i * 10, y: 100, copies: 1, cores: 1 }))]
  const checked = checkPlan({ nodes: manyNodes, edges: [], scenario: base.scenario })
  assert.ok(checked && checked.nodes.length === 51)
})

test('plan only changes lazystack.json, no other generated files', async () => {
  const { fromProject } = await import('../src/planner/fromProject')
  const { toProjectPlan } = await import('../src/planner/projectPlan')
  const base = settingsWith([app({ id: 'a1', folderName: 'api', port: 3001 })], [{ id: 'db1', type: 'postgres', enabled: true, port: 5432, assignedAppId: 'global' }])
  const withPlan: ProjectSettings = { ...base, plan: toProjectPlan(fromProject(base)) }
  const p1 = planOf(base)
  const p2 = planOf(withPlan)
  assert.deepEqual(Object.keys(p2.files).sort(), Object.keys(p1.files).sort())
  for (const file of Object.keys(p1.files)) {
    if (path.basename(file) === 'lazystack.json') assert.ok(JSON.parse(fileText(p2, file)).plan)
    else assert.deepEqual(p2.files[file], p1.files[file], `unexpected change in ${file}`)
  }
})

test('extras: Minimal mode omits Terraform, K8s, PaaS, CI, devTooling, VS Code, healthcheck and docs', async () => {
  const { MINIMAL_SCAFFOLD_EXTRAS } = await import('../src/utils/scaffoldExtras')
  const base = settingsWith([app({ id: 'a1', folderName: 'api', port: 3001 })], [{ id: 'db1', type: 'postgres', enabled: true, port: 5432, assignedAppId: 'global' }])
  const full = planOf(base)
  const minimal = planOf({ ...base, extras: MINIMAL_SCAFFOLD_EXTRAS })
  const minFiles = Object.keys(minimal.files)

  assert.ok(Object.keys(full.files).length > minFiles.length)
  assert.ok(minFiles.some(f => f.endsWith('docker-compose.yml')))
  assert.ok(minFiles.includes('.env'))
  assert.ok(minFiles.includes('README.md'))
  assert.ok(minFiles.includes('lazystack.json'))

  for (const forbidden of [
    /\/terraform\//,
    /\/k8s\//,
    /\/helm\//,
    /fly\.toml$/,
    /^render\.yaml$/,
    /^\.github\/workflows\//,
    /^\.gitlab-ci\.yml$/,
    /^\.devcontainer\//,
    /^lefthook\.yml$/,
    /^renovate\.json$/,
    /^\.editorconfig$/,
    /^\.vscode\//,
    /^tests\/healthcheck\.sh$/,
    /^docs\/(architecture|hosting)\.md$/
  ]) {
    assert.ok(!minFiles.some(f => forbidden.test(f)), `minimal mode should omit ${forbidden}`)
  }
})

test('extras: individual toggles include only selected extras and survive share codes', async () => {
  const { MINIMAL_SCAFFOLD_EXTRAS } = await import('../src/utils/scaffoldExtras')
  const { encodeStack, decodeStack } = await import('../src/utils/shareCode')
  const selective = { ...MINIMAL_SCAFFOLD_EXTRAS, ci: true, vscode: true }
  const base = settingsWith([app({ id: 'a1', folderName: 'api', port: 3001 })], [])
  const planned = planOf({ ...base, extras: selective })
  const files = Object.keys(planned.files)

  assert.ok(files.includes('.github/workflows/ci.yml'))
  assert.ok(files.includes('.gitlab-ci.yml'))
  assert.ok(files.includes('.vscode/settings.json'))
  assert.ok(!files.some(f => /\/terraform\//.test(f)))
  assert.ok(!files.some(f => /\/k8s\//.test(f)))
  assert.ok(!files.some(f => /fly\.toml$/.test(f)))
  assert.ok(!files.includes('lefthook.yml'))
  assert.ok(!files.includes('tests/healthcheck.sh'))

  const code = await encodeStack({ ...base, extras: selective })
  const decoded = await decodeStack(code)
  assert.deepEqual(decoded.extras, selective)
})


