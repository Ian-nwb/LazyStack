import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DATABASE_CATALOG } from '../../src/data/databases'
import { TECH_CATALOG } from '../../src/data/frameworks'
import { ARCHITECTURE_PRESETS } from '../../src/data/structurePresets'
import { TESTING_TOOLS } from '../../src/data/testingTools'
import { decodeStack } from '../../src/utils/shareCode'
import { advice, autoSize, compare, cost, devices, effort, functions, goals, groups, ranges, serverSize, stages, uptime, working } from '../src/analysis'
import { compose, diagram, markdown } from '../src/builder/export'
import { TEMPLATES, arrange, check, emptyStack, fromSettings, shareCode } from '../src/builder/store'
import { HOSTS, missingServices } from '../src/data/planning'
import { existsSync } from 'node:fs'
import { DATABASE_NOTES } from '../src/data/databases'
import { FRAMEWORK_NOTES } from '../src/data/frameworks'
import { GUIDES, LAYOUT_NOTES, TESTING_NOTES } from '../src/data/guides'
import { RUNTIMES } from '../src/data/runtimes'
import { BENCH, dailyUsers, evaluate, ideas, linkProblem, peakRps, roleOf, solve, techSpeed, waitChance, warnings, type Stack, type StackNode } from '../src/engine'

const node = (id: string, kind: StackNode['kind'], ref: string, more: Partial<StackNode> = {}): StackNode => ({ id, kind, ref, x: 0, y: 0, copies: 1, cores: 1, ...more })
const stackOf = (nodes: StackNode[], links: Array<[string, string, number?]>, scenario = {}): Stack => ({ nodes: [node('u', 'users', ''), ...nodes], edges: links.map(([from, to, calls = 1], i) => ({ id: `e${i}`, from, to, calls })), scenario: { rps: 100, reads: 0.8, weight: 1, ...scenario } })
const near = (actual: number, expected: number, share = 0.01) => assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * share, `${actual} is not close to ${expected}`)

test('every catalog entry has a wiki page, and no page is left over', () => {
  assert.deepEqual(Object.keys(FRAMEWORK_NOTES).sort(), TECH_CATALOG.map(tech => tech.id).sort())
  assert.deepEqual(Object.keys(DATABASE_NOTES).sort(), DATABASE_CATALOG.map(db => db.id as string).sort())
  assert.deepEqual(Object.keys(LAYOUT_NOTES).sort(), ARCHITECTURE_PRESETS.map(layout => layout.id as string).sort())
  for (const tool of TESTING_TOOLS) assert.ok(TESTING_NOTES[tool.category], tool.id)
  for (const [id, note] of Object.entries(FRAMEWORK_NOTES)) {
    assert.ok(RUNTIMES[note.runtime], id)
    assert.ok(note.use.length > 25 && note.services.length > 25 && note.tips.length >= 2, `${id} is too thin`)
    if (note.base) assert.ok(FRAMEWORK_NOTES[note.base], `${id}: ${note.base}`)
  }
  for (const [id, note] of Object.entries(DATABASE_NOTES)) assert.ok(note.tips.length >= 1 && note.concurrency.length > 20, id)
})
test('links between guides lead somewhere, and no text has an emoji', () => {
  const ids = new Set(GUIDES.map(guide => guide.id))
  for (const guide of GUIDES) for (const next of guide.related || []) assert.ok(ids.has(next), `${guide.id}: ${next}`)
  assert.doesNotMatch(JSON.stringify([GUIDES, FRAMEWORK_NOTES, DATABASE_NOTES, RUNTIMES, HOSTS]), /\p{Extended_Pictographic}/u)
})
test('every published figure names its source, and every speed says how it is known', () => {
  for (const [id, note] of Object.entries(DATABASE_NOTES)) {
    for (const figure of note.figures || []) assert.match(figure.url, /^https:\/\//, id)
    if (note.cap && note.cap.basis !== 'assumed') assert.ok(note.figures?.length || /TechEmpower/.test(note.cap.why), `${id} claims a ${note.cap.basis} number without a figure`)
  }
  for (const tech of TECH_CATALOG) if (roleOf({ kind: 'tech', ref: tech.id }) === 'server') { const speed = techSpeed(tech.id); assert.ok(speed.perCore > 0 && speed.why, tech.id); assert.equal(speed.basis === 'measured', tech.id in BENCH, tech.id) }
})
test('waiting follows the textbook: one server waits as often as it is busy', () => {
  near(waitChance(1, 0.5), 0.5)
  near(waitChance(2, 0.5), 1 / 3)
  near(waitChance(10, 0.8), 0.409, 0.02)
  assert.equal(waitChance(4, 1), 1)
})
test('one server: capacity is cores divided by time, and response time doubles at half load', () => {
  const stack = stackOf([node('a', 'tech', 'ts-express', { perCore: 1000, work: 1 })], [['u', 'a']], { rps: 250 })
  const result = solve(stack)
  near(result.capacity, 500)
  near(result.ms, 4)
  assert.equal(result.bottleneck, 'a')
  near(result.inFlight, 1)
  near(solve({ ...stack, nodes: stack.nodes.map(item => (item.id === 'a' ? { ...item, copies: 3, cores: 2 } : item)) }).capacity, 3000)
})
test('a full part is reported as too much traffic', () => {
  const result = solve(stackOf([node('a', 'tech', 'ts-express', { perCore: 1000, work: 1 })], [['u', 'a']], { rps: 900 }))
  assert.ok(result.overloaded && result.ms === Infinity)
})
test('a cache takes its share of the reads away from the database', () => {
  const parts = [node('a', 'tech', 'rust-axum', { cores: 64, work: 0.05 }), node('d', 'db', 'postgres')]
  const plain = solve(stackOf(parts, [['u', 'a'], ['a', 'd', 4]], { reads: 1, rps: 100 }))
  const cached = solve(stackOf([...parts, node('c', 'db', 'redis', { hit: 0.75 })], [['u', 'a'], ['a', 'd', 4], ['a', 'c']], { reads: 1, rps: 100 }))
  near(plain.nodes.d.arriving, 400)
  near(cached.nodes.d.arriving, 100)
  near(cached.nodes.c.arriving, 400)
  near(cached.capacity, plain.capacity * 4)
})
test('replicas help reads and not writes', () => {
  const at = (reads: number, copies: number) => solve(stackOf([node('a', 'tech', 'rust-axum', { cores: 64, work: 0.05 }), node('d', 'db', 'postgres', { copies })], [['u', 'a'], ['a', 'd', 5]], { reads })).capacity
  near(at(1, 3), at(1, 1) * 3)
  near(at(0, 3), at(0, 1))
})
test('worker processes run out while they wait for something slow', () => {
  const at = (ref: string) => solve(stackOf([node('a', 'tech', ref, { perCore: 100000, work: 1 }), node('s', 'tech', 'vanilla-go', { work: 200, cores: 64 })], [['u', 'a'], ['a', 's']], { rps: 1 }))
  const flask = at('python-flask')
  assert.equal(evaluate(stackOf([node('a', 'tech', 'python-flask', { work: 1 }), node('s', 'tech', 'vanilla-go', { work: 200, cores: 64 })], [['u', 'a'], ['a', 's']], { rps: 10 })).nodes.a.limit, 'slots')
  assert.ok(flask.capacity < 16, String(flask.capacity))
  assert.ok(at('ts-express').capacity > 250)
})
test('a queue takes the writes out of the answer and gives them to the worker', () => {
  const parts = [node('a', 'tech', 'ts-fastify'), node('d', 'db', 'postgres'), node('q', 'db', 'rabbitmq'), node('w', 'tech', 'bash-worker', { work: 1000, cores: 8 })]
  const result = solve(stackOf(parts, [['u', 'a'], ['a', 'd'], ['a', 'q'], ['q', 'w'], ['w', 'd']], { rps: 20, reads: 0.8 }))
  near(result.nodes.w.arriving, 4)
  near(result.flow.e1, 16)
  near(result.flow.e4, 4)
  assert.ok(result.ms < 10 && result.nodes.w.background)
  near(result.capacity, 40)
})
test('traffic from a proxy is split between services, not doubled', () => {
  const result = solve(stackOf([node('p', 'proxy', 'nginx'), node('a', 'tech', 'go-gin'), node('b', 'tech', 'go-chi')], [['u', 'p'], ['p', 'a', 3], ['p', 'b', 1]], { rps: 100 }))
  near(result.nodes.a.arriving, 75)
  near(result.nodes.b.arriving, 25)
})
test('links that make no sense are refused', () => {
  const stack = stackOf([node('a', 'tech', 'go-gin'), node('b', 'tech', 'go-chi'), node('d', 'db', 'postgres'), node('r', 'tech', 'react-vite')], [['u', 'a'], ['a', 'b']])
  assert.match(linkProblem(stack, 'b', 'a')!, /loop/)
  assert.match(linkProblem(stack, 'a', 'b')!, /already/)
  assert.match(linkProblem(stack, 'u', 'd')!, /service between/)
  assert.ok(linkProblem(stack, 'd', 'a') && linkProblem(stack, 'a', 'u') && linkProblem(stack, 'a', 'r'))
  assert.equal(linkProblem(stack, 'a', 'd'), null)
})
test('each idea really raises the capacity it promises', () => {
  const stack = stackOf([node('a', 'tech', 'ts-express', { cores: 32 }), node('d', 'db', 'postgres')], [['u', 'a'], ['a', 'd', 20]], { weight: 5 })
  const before = solve(stack)
  const list = ideas(stack, before)
  assert.ok(list.some(idea => idea.id === 'cache'))
  for (const idea of list) { assert.ok(idea.capacity > before.capacity, idea.title); near(solve(idea.stack).capacity, idea.capacity) }
})
test('warnings name real traps', () => {
  const stack = stackOf([node('a', 'tech', 'go-gin', { copies: 2 }), node('d', 'db', 'sqlite')], [['u', 'a'], ['a', 'd']])
  assert.ok(warnings(stack, solve(stack)).some(text => /SQLite/.test(text)))
})
test('every template opens connected, fits the screen and survives the share code', async () => {
  for (const template of TEMPLATES) {
    const stack = template.make()
    const servers = stack.nodes.filter(item => roleOf(item) === 'server')
    const result = solve(stack)
    if (servers.length) { assert.ok(result.connected, template.id); assert.ok(result.capacity > 1 && Number.isFinite(result.capacity), `${template.id}: ${result.capacity}`) }
    for (const [i, a] of stack.nodes.entries()) for (const b of stack.nodes.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) >= 148 || Math.abs(a.y - b.y) >= 56, `${template.id}: ${a.ref} covers ${b.ref}`)
    assert.ok(Math.max(...stack.nodes.map(item => Math.abs(item.x))) <= 170, template.id)
    const parts = (list: StackNode[]) => list.map(item => item.ref).sort()
    if (stack.nodes.some(item => item.kind === 'tech')) assert.deepEqual(parts(fromSettings(await decodeStack(await shareCode(stack))).nodes), parts(stack.nodes), template.id)
  }
})
test('arrange keeps an empty stack at the start', () => assert.deepEqual(arrange(emptyStack()).nodes.map(item => [item.x, item.y]), [[0, 0]]))
const shop = (scenario = {}) => stackOf([node('r', 'tech', 'react-vite'), node('p', 'proxy', 'caddy'), node('a', 'tech', 'ts-express'), node('d', 'db', 'postgres', { cores: 2 }), node('c', 'db', 'redis', { hit: 0.8 })], [['u', 'r'], ['r', 'p'], ['p', 'a'], ['a', 'd', 2], ['a', 'c']], scenario)
test('people become requests per second and back', () => {
  const traffic = { by: 'users' as const, daily: 864000, actions: 10, requests: 2, peak: 5 }
  assert.equal(peakRps(traffic), 1000)
  near(dailyUsers(1000, traffic), 864000)
})
test('a stack saved by an older version opens, and bad values are put right', () => {
  const old = check({ nodes: [{ id: 'u', kind: 'users' }], edges: [], scenario: { rps: 420, reads: 0.8, weight: 5 } })!
  assert.deepEqual(old.scenario, { rps: 420, reads: 0.8, weight: 5 })
  const odd = check({ nodes: [{ id: 'u', kind: 'users' }], edges: [], scenario: { rps: 9e99, traffic: { by: 'users', daily: -4, actions: 'x' }, host: 'nowhere', hardware: { cores: 1e9 }, servers: 0.2, goals: { cost: -1 } } })!
  assert.ok(odd.scenario.rps >= 1 && odd.scenario.traffic!.daily === 1 && odd.scenario.traffic!.actions === 20 && !odd.scenario.host && !odd.scenario.hardware && !odd.scenario.goals!.cost)
})
test('the time of each part adds up to the whole', () => {
  for (const scenario of [{}, { distance: 'regions' }, { reads: 0.3 }]) { const stack = shop(scenario); const result = solve(stack); near(stages(stack, result).reduce((sum, part) => sum + part.ms, 0), result.ms, 1e-6) }
  for (const template of TEMPLATES) { const stack = template.make(); const result = solve(stack); if (result.connected) near(stages(stack, result).reduce((sum, part) => sum + part.ms, 0), result.ms, 1e-6) }
})
test('distance and a second host make calls slower', () => {
  const [near0, far] = [solve(shop()), solve(shop({ distance: 'regions' }))]
  assert.ok(far.ms > near0.ms + 39)
  const split = shop({ host: 'hetzner' })
  assert.ok(solve({ ...split, nodes: split.nodes.map(item => (item.id === 'd' ? { ...item, host: 'aws-ec2' } : item)) }).ms > solve(split).ms + 5)
})
test('every host has a price, a logo that exists or an icon, and a kind', () => {
  assert.deepEqual(missingServices(), [])
  assert.equal(new Set(HOSTS.map(host => host.id)).size, HOSTS.length)
  for (const host of HOSTS) { assert.ok(host.high >= host.low && host.cores > 0 && host.ramMb > 0, host.id); if (host.logo) assert.ok(existsSync(`mobile/public/logos/${host.logo}`), host.logo) }
  for (const kind of ['vps', 'paas', 'serverless', 'containers', 'metal', 'self']) assert.ok(HOSTS.some(host => host.kind === kind), kind)
})
test('a serverless app has no limit of its own, and a database there is refused', () => {
  const stack = shop({ host: 'vercel', rps: 2000 })
  const result = solve(stack)
  assert.equal(result.nodes.a.load, 0)
  assert.notEqual(result.bottleneck, 'a')
  assert.ok(functions(stack, result)[0].copies >= 1)
  assert.ok(advice(stack, result).some(item => /cannot run/.test(item.text)))
})
test('more traffic needs more servers and never costs less', () => {
  let before = 0
  for (const rps of [10, 1000, 5000, 20000]) { const stack = shop({ host: 'hetzner', rps }); const now = cost(stack, evaluate(stack) as ReturnType<typeof solve>).low; assert.ok(now >= before, String(rps)); before = now }
  assert.ok(before > 9)
  assert.equal(groups(shop({ host: 'gcp-gke' }), solve(shop({ host: 'gcp-gke' })))[0].servers, 3)
})
test('the advised server size is enough for the load', () => {
  for (const rps of [50, 800, 6000]) {
    const stack = shop({ host: 'hetzner', rps })
    const size = serverSize(stack, solve(stack))!
    const next = { ...stack, scenario: { ...stack.scenario, hardware: { cores: size.cores, ghz: 3, ipc: 1, smt: false, ramGb: size.ramGb, cost: 10 } } }
    if (size.enough) assert.equal(groups(next, solve(next))[0].needed, 1, String(rps))
  }
})
test('a faster processor carries more', () => near(solve(shop({ host: 'hetzner', hardware: { cores: 2, ghz: 6, ipc: 1, smt: false, ramGb: 4, cost: 5 } })).capacity, solve(shop({ host: 'hetzner' })).capacity * 2, 0.02))
test('auto-size brings every part to 70% or names the one that is stuck', () => {
  for (const rps of [300, 5000, 60000]) { const { stack, stuck } = autoSize(shop({ rps, reads: 0.95 })); const result = evaluate(stack); assert.ok(stuck || Object.values(result.nodes).every(item => item.load <= 0.7 + 1e-6), String(rps)) }
  assert.deepEqual(autoSize(shop({ rps: 10 })).changes, [])
  assert.match(autoSize(stackOf([node('a', 'tech', 'go-gin'), node('d', 'db', 'sqlite')], [['u', 'a'], ['a', 'd', 5]], { rps: 5000, reads: 0.2 })).stuck!, /SQLite/)
})
test('two copies on two servers are up more of the time', () => {
  const one = shop({ host: 'hetzner' })
  const two = { ...one, nodes: one.nodes.map(item => ({ ...item, copies: 2 })), scenario: { ...one.scenario, servers: 2 } }
  const [a, b] = [uptime(one, solve(one)), uptime(two, solve(two))]
  assert.ok(b.share > a.share && b.single.length < a.single.length && a.share < 1)
})
test('ranges hold the estimate, goals are judged, and more people build faster', () => {
  const stack = shop({ host: 'hetzner', goals: { cost: 1, p95: 60000, weeks: 500 } })
  const result = solve(stack)
  const range = ranges(stack, result)
  assert.ok(range.capacity[0] <= result.capacity && range.capacity[1] >= result.capacity && range.capacity[0] < range.capacity[1])
  assert.deepEqual(goals(stack, result, range).map(goal => goal.verdict), ['missed', 'met', 'met'])
  assert.ok(effort(shop({ team: 'senior' }), result).days < effort(shop(), result).days)
})
test('a slow network makes the first view slower', () => {
  const at = (network: string) => { const stack = shop({ network }); return devices(stack, solve(stack))[0].loadMs }
  assert.ok(at('3g') > at('4g') && at('4g') > at('wifi'))
})
test('comparing a stack with itself has no winner', () => assert.ok(compare(shop({ host: 'fly' }), shop({ host: 'fly' }), { rate: String, time: String }).every(row => row.better === null)))
test('files can be made from every template', async () => {
  for (const template of TEMPLATES) {
    const stack = template.make()
    const result = solve(stack)
    assert.match(markdown(stack, result, 'Test'), /## Parts/)
    assert.doesNotMatch(markdown(stack, result, 'Test') + diagram(stack, result), /NaN|undefined|Infinity/)
    if (stack.nodes.some(item => item.kind === 'tech')) assert.match(await compose(stack), /services:/)
    if (result.connected) assert.ok(working(stack, result).length > 2)
  }
})
if (process.env.PRINT_CODE) test('print a share code for the scaffold check', async () => console.log(`CODE ${await shareCode(TEMPLATES.find(item => item.id === process.env.PRINT_CODE)!.make())}`))
