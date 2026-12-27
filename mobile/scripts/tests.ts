import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DATABASE_CATALOG } from '../../src/data/databases'
import { TECH_CATALOG } from '../../src/data/frameworks'
import { ARCHITECTURE_PRESETS } from '../../src/data/structurePresets'
import { TESTING_TOOLS } from '../../src/data/testingTools'
import { decodeStack } from '../../src/utils/shareCode'
import { advice, autoSize, compare, cost, devices, effort, functions, goals, grade, groups, ranges, serverSize, uptime, working } from '../../src/planner/analysis'
import { compose, diagram, loadTest, markdown } from '../src/builder/export'
import { TEMPLATES, addPart, addServer, amountOf, arrange, check, clearAll, commit, countBy, current, emptyStack, fromSettings, isClear, keepPlan, link, netsOf, patchHardware, patchNode, patchUser, removeNode, removeServer, setAmount, setHost, setNet, shareCode, undo } from '../src/builder/store'
import { CONDITIONS, GROUPS, NETS, PRIVACY_LAWS } from '../../src/planner/data/environment'
import { HOSTS, away, hostById, newServer, offers as hasCity, placesFor, priceAt, strayServices } from '../../src/planner/data/hosts'
import { PLACES, WORLD, cityOf, delay, placeById, placeOfClock } from '../../src/planner/data/places'
import { missingServices } from '../../src/planner/data/planning'
import { APIS, FORMATS, HTTPS, LIVES, toolFor, type ApiId, type LiveId } from '../../src/planner/data/protocols'
import { SERVICES, SERVICE_GROUPS, type Use } from '../../src/planner/data/services'
import { existsSync } from 'node:fs'
import { DATABASE_NOTES } from '../../src/planner/data/databases'
import { STORIES } from '../src/data/dex'
import { FRAMEWORK_NOTES } from '../../src/planner/data/frameworks'
import releases from '../src/data/releases.json'
import { DEX_YEAR, NUMBERED, entryOf, family, numberOf, rank, stats, turn } from '../src/dex'
import { askChoices, entrances, feel, firstVisit, journey, liveChoices, outside, samePeople, sumOf } from '../../src/planner/journey'
import { SETUPS, effects, harden, needs, offers, readiness, setUp } from '../../src/planner/outlook'
import { GUIDES, LAYOUT_NOTES, TESTING_NOTES } from '../src/data/guides'
import { RUNTIMES } from '../../src/planner/data/runtimes'
import { either, measure, slowest, sure, then, type Part } from '../../src/planner/spread'
import { BENCH, crowds, dailyUsers, evaluate, findHost, ideas, linkProblem, nodeName, peakRps, placeOf, roleOf, runsSomewhere, solve, talkOf, techSpeed, waitChance, warnings, type Stack, type StackNode } from '../../src/planner/engine'

const node = (id: string, kind: StackNode['kind'], ref: string, more: Partial<StackNode> = {}): StackNode => ({ id, kind, ref, x: 0, y: 0, copies: 1, cores: 1, ...more })
const stackOf = (nodes: StackNode[], links: Array<[string, string, number?]>, scenario = {}): Stack => ({ nodes: [node('u', 'users', ''), ...nodes], edges: links.map(([from, to, calls = 1], i) => ({ id: `e${i}`, from, to, calls })), scenario: { rps: 100, reads: 0.8, weight: 1, payloadKb: 0, ...scenario } })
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
  assert.doesNotMatch(JSON.stringify([GUIDES, FRAMEWORK_NOTES, DATABASE_NOTES, RUNTIMES, HOSTS, STORIES, GROUPS, NETS, CONDITIONS, SETUPS, SERVICES, SERVICE_GROUPS, APIS, LIVES, FORMATS, HTTPS]), /\p{Extended_Pictographic}/u)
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
/** The same stack with a network between the users and the rest. */
const overNet = (stack: Stack, ref: string, more: Partial<StackNode> = {}): Stack => ({ ...stack, nodes: [...stack.nodes, node('n', 'net', ref, more)], edges: [...stack.edges.map(edge => (edge.from === 'u' ? { ...edge, from: 'n' } : edge)), { id: 'en', from: 'u', to: 'n', calls: 1 }] })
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
/** All steps up to the last byte of the answer. */
const answerOf = (stack: Stack, result: ReturnType<typeof solve>) => sumOf(journey(stack, result), 'way', 'stack')
test('the steps of a request add up to its average time', () => {
  for (const scenario of [{}, { distance: 'regions' }, { reads: 0.3 }]) { const stack = shop(scenario); const result = solve(stack); near(answerOf(stack, result), result.ms, 1e-6) }
  for (const template of TEMPLATES) { const stack = template.make(); const result = solve(stack); if (result.connected) near(answerOf(stack, result), result.ms, 1e-6) }
})
test('distance and a second host make calls slower', () => {
  const [near0, far] = [solve(shop()), solve(shop({ distance: 'regions' }))]
  assert.ok(far.ms > near0.ms + 39)
  const split = shop({ host: 'hetzner' })
  assert.ok(solve({ ...split, nodes: split.nodes.map(item => (item.id === 'd' ? { ...item, host: 'aws-ec2' } : item)) }).ms > solve(split).ms + 5)
})
test('every host has a price, a logo that exists or an icon, and a kind', () => {
  assert.deepEqual([missingServices(), strayServices()], [[], []])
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
  const at = (network: string) => { const stack = overNet(shop(), network); return devices(stack, solve(stack))[0].loadMs }
  assert.ok(at('3g') > at('4g') && at('4g') > at('wifi'))
})
test('an overloaded stack still says plain things', () => {
  // Flask's workers wait for a database that never catches up, so their queue has no end.
  const stack = stackOf([node('a', 'tech', 'python-flask', { cores: 64 }), node('d', 'db', 'postgres'), node('b', 'tech', 'python-flask', { cores: 64 })], [['u', 'a'], ['u', 'b'], ['a', 'd', 50], ['b', 'd', 50]], { rps: 5000, host: 'hetzner', weight: 50 })
  const result = solve(stack)
  assert.ok(result.overloaded && Object.values(result.nodes).some(item => item.load === Infinity))
  assert.doesNotMatch(markdown(stack, result, 'Test') + diagram(stack, result) + JSON.stringify([readiness(stack, result), advice(stack, result)]), /NaN|undefined|Infinity/)
  const said = advice(stack, result).map(item => item.text)
  assert.equal(new Set(said).size, said.length)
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

// ---------------------------------------------------------------- places and hosts
/** The shop with its users in one city and everything else in another. */
const between = (from: string | undefined, to: string | undefined, scenario = {}): Stack => { const stack = shop({ host: 'aws-ec2', place: to, ...scenario }); return { ...stack, nodes: stack.nodes.map(item => (item.kind === 'users' ? { ...item, place: from } : item)) } }
test('a delay is the same both ways, nothing at home, and as published between measured cities', () => {
  assert.equal(new Set(PLACES.map(place => place.id)).size, PLACES.length)
  for (const a of PLACES) { assert.equal(delay(a.id, a.id), 0); for (const b of PLACES) { const ms = delay(a.id, b.id); assert.equal(ms, delay(b.id, a.id)); assert.ok(a === b || (ms > 0 && ms < 450), `${a.id} ${b.id}: ${ms}`) } }
  assert.deepEqual([delay('singapore', 'tokyo'), delay('ashburn', 'london'), delay('sydney', 'melbourne')], [72, 78, 15])
  assert.ok(delay(WORLD, 'singapore') > 60 && delay(WORLD, 'singapore') < 200)
  assert.deepEqual([placeOfClock('Asia/Manila'), placeOfClock('America/New_York'), placeOfClock('Etc/UTC')], ['manila', 'new-york', undefined])
})
test('every host stands in cities the app knows, and a city can change the price', () => {
  for (const host of HOSTS) {
    if (typeof host.at === 'object') { const list = Object.keys(host.at); assert.ok(list.length, host.id); for (const id of list) { assert.ok(placeById.has(id), `${host.id}: ${id}`); const [low, high] = priceAt(host, id); assert.ok(low >= 0 && high >= low, `${host.id} ${id}`) } }
    if (host.sla) assert.ok(host.sla >= 99 && host.sla <= 100, host.id)
    assert.equal(!!host.runs, host.kind === 'managed', host.id)
  }
  assert.ok(HOSTS.length >= 80 && HOSTS.filter(host => host.sla && host.sla >= 99.9).length >= 30)
  assert.ok(priceAt(hostById.get('hetzner')!, 'singapore')[0] > priceAt(hostById.get('hetzner')!, 'falkenstein')[0])
  assert.equal(placesFor(hostById.get('aws-ec2')!, [['manila', 1]])[0].id, 'manila')
  assert.equal(away([['manila', 0.5], ['singapore', 0.5]], 'singapore'), delay('manila', 'singapore') / 2)
})
test('the way to the server counts, once for each answer', () => {
  const [here, there] = [solve(between('singapore', 'singapore')), solve(between('singapore', 'ashburn'))]
  near(there.ms - here.ms, delay('singapore', 'ashburn'))
  assert.equal(here.capacity, there.capacity)
  assert.equal(solve(between(undefined, 'ashburn')).ms, here.ms)
  const stack = between('manila', 'frankfurt')
  near(outside(journey(stack, solve(stack))), delay('manila', 'frankfurt'))
  assert.ok(advice(stack, solve(stack)).some(item => item.fix?.place === 'manila'))
})
test('an app far from its database waits for every query', () => {
  const stack = between('singapore', 'singapore')
  const split = { ...stack, nodes: stack.nodes.map(item => (item.id === 'd' ? { ...item, host: 'aws-rds', place: 'frankfurt' } : item)) }
  assert.ok(solve(split).ms - solve(stack).ms > delay('singapore', 'frankfurt') * 0.3)
  assert.ok(advice(split, solve(split)).some(item => /Keep the two in the same city/.test(item.text)))
})
test('a host at the edge is close to everybody', () => {
  const at = (host: string, place?: string) => { const stack = shop({ host, place }); return solve({ ...stack, nodes: stack.nodes.map(item => (item.kind === 'users' ? { ...item, place: WORLD } : item)).filter(item => !['d', 'c'].includes(item.id)), edges: stack.edges.filter(edge => !['d', 'c'].includes(edge.to)) }).ms }
  assert.ok(at('cloudflare') + 60 < at('aws-lambda', 'ashburn'))
})

// ---------------------------------------------------------------- custom servers
test('a custom server has the cores, memory and price its owner sets', () => {
  const mine = [{ ...newServer('my-a', 'Tower'), hardware: { cores: 6, ghz: 3, ipc: 1, smt: false, ramGb: 24, cost: 33 } }]
  const stack = shop({ mine, host: 'my-a', place: 'cebu' })
  const [group] = groups(stack, solve(stack))
  assert.deepEqual([group.host!.name, group.hardware!.cores, group.hardware!.ramGb, group.place, group.low], ['Tower', 6, 24, 'cebu', 33])
  near(solve(shop({ host: 'my-a', mine: [{ ...mine[0], hardware: { ...mine[0].hardware, ghz: 6 } }] })).capacity, solve(stack).capacity * 2, 0.02)
  // Saved and opened again, it is the same.
  const whole = { ...stack, scenario: { ...stack.scenario, payloadKb: 12 } }
  assert.deepEqual(check(JSON.parse(JSON.stringify(whole)))!.scenario, whole.scenario)
  const odd = check({ ...stack, scenario: { ...stack.scenario, mine: [{ id: 'my-a', name: '  ', hardware: { cores: 1e9, ramGb: 'x' } }, { id: 'evil', name: 'x' }], place: 'atlantis' } })!
  assert.deepEqual([odd.scenario.mine!.length, odd.scenario.mine![0].name, odd.scenario.mine![0].hardware.cores, odd.scenario.mine![0].hardware.ramGb, odd.scenario.place], [1, 'My server', 512, 4, undefined])
})
test('custom servers can be added, changed, used for one part and deleted', () => {
  commit(shop())
  addServer()
  const [first] = current().scenario.mine!
  assert.equal(current().scenario.host, first.id)
  patchHardware(first.id, { cores: 12, ramGb: 48 })
  assert.deepEqual([current().scenario.mine![0].hardware.cores, current().scenario.mine![0].hardware.ramGb, current().scenario.hardware], [12, 48, undefined])
  addServer('d')
  const second = current().scenario.mine![1]
  assert.deepEqual([current().scenario.host, current().nodes.find(item => item.id === 'd')!.host, second.name], [first.id, second.id, 'My server 2'])
  assert.equal(groups(current(), solve(current())).length, 2)
  removeServer(second.id); removeServer(first.id)
  assert.deepEqual([current().scenario.mine, current().scenario.host, current().nodes.find(item => item.id === 'd')!.host], [undefined, undefined, undefined])
  setHost('digitalocean')
  patchHardware('digitalocean', { cores: 5 })
  assert.equal(current().scenario.hardware!.cores, 5)
})
test('what version 5.1 saved still opens: the server of your own, and the network setting', () => {
  const old = { nodes: [{ id: 'u', kind: 'users', x: 0, y: 0 }, { id: 'r', kind: 'tech', ref: 'react-vite', x: 0, y: 114 }, { id: 'a', kind: 'tech', ref: 'ts-express', x: 0, y: 228, host: 'own' }], edges: [{ from: 'u', to: 'r', calls: 1 }, { from: 'r', to: 'a', calls: 1 }], scenario: { rps: 50, reads: 0.8, weight: 5, host: 'own', network: '3g', hardware: { cores: 10, ghz: 3, ipc: 1, smt: false, ramGb: 20, cost: 9 }, servers: 2 } }
  const stack = check(old)!
  const server = findHost(stack, stack.scenario.host)!
  assert.deepEqual([server.kind, server.hardware!.cores, server.home, stack.scenario.servers, stack.scenario.hardware], ['custom', 10, true, 2, undefined])
  assert.equal(stack.nodes.find(item => item.id === 'a')!.host, server.id)
  const net = stack.nodes.find(item => item.kind === 'net')!
  assert.deepEqual([net.ref, stack.edges.some(edge => edge.from === 'u' && edge.to === net.id), stack.edges.some(edge => edge.from === net.id && edge.to === 'r')], ['3g', true, true])
  assert.equal(new Set(stack.nodes.map(item => item.y)).size, 4)
  for (const id of ['hetzner', 'digitalocean', 'linode', 'vultr', 'contabo', 'aws-ec2', 'railway', 'render', 'fly', 'heroku', 'do-apps', 'vercel', 'cloudflare', 'netlify', 'aws-lambda', 'gcp-run', 'azure-functions', 'aws-ecs', 'gcp-gke', 'azure-aks', 'k8s', 'hetzner-metal', 'ovh-metal', 'scaleway-metal', 'minipc', 'raspberrypi', 'proxmox', 'coolify']) assert.equal(check({ ...old, scenario: { ...old.scenario, host: id } })!.scenario.host, id)
})

// ---------------------------------------------------------------- users, networks and conditions
test('a network adds its delay, and a mix lies between its parts', () => {
  const plain = solve(shop())
  near(solve(overNet(shop(), '4g')).ms - plain.ms, 60)
  const mix = solve(overNet(shop(), 'mix', { mix: { fibre: 50, '3g': 50 } })).ms - plain.ms
  near(mix, 156)
  assert.ok(solve(overNet(shop(), '3g')).p95 > solve(overNet(shop(), 'fibre')).p95)
  assert.equal(solve(overNet(shop(), '3g')).capacity, plain.capacity)
  assert.equal(grade(overNet(shop(), '3g'), solve(overNet(shop(), '3g'))), grade(shop(), plain))
})
test('groups of users share the traffic, and each feels its own distance', () => {
  const base = between('singapore', 'singapore', { rps: 120 })
  const stack = { ...base, nodes: [...base.nodes, node('v', 'users', 'abroad', { place: 'london', share: 0.5 })], edges: [...base.edges, { id: 'ev', from: 'v', to: 'r', calls: 1 }] }
  const result = solve(stack)
  near(result.nodes.u.arriving, 80)
  near(result.nodes.v.arriving, 40)
  near(result.nodes.a.arriving, 120)
  near(answerOf(stack, result), result.ms, 1e-6)
  const views = devices(stack, result)[0].views
  assert.equal(views.length, 2)
  assert.ok(views.find(view => view.who === 'Users abroad')!.loadMs > views.find(view => view.who === 'Users')!.loadMs + 500)
  const machines = { ...stack, nodes: stack.nodes.map(item => (item.id === 'v' ? { ...item, ref: 'sensors', device: undefined } : item)) }
  assert.equal(devices(machines, solve(machines))[0].views.length, 1)
})
test('every condition says something about every template, and what it offers helps', () => {
  for (const template of TEMPLATES) for (const scenario of [{}, { host: 'minipc' }, { host: 'aws-ecs', place: 'tokyo' }]) {
    const made = template.make()
    const stack: Stack = { ...made, nodes: [...made.nodes.map(item => (item.kind === 'users' ? { ...item, place: 'manila' } : item)), ...CONDITIONS.map((item, i) => node(`env${i}`, 'env', item.id))], scenario: { ...made.scenario, ...scenario } }
    const result = solve(stack)
    const list = effects(stack, result)
    assert.equal(list.length, CONDITIONS.length)
    for (const item of list) { assert.ok(item.text.length > 20 && item.brief && item.brief.length <= 24, `${template.id} ${item.ref}: ${item.brief}`); assert.doesNotMatch(item.text + item.brief, /NaN|undefined|Infinity|\$-/, `${template.id} ${item.ref}: ${item.text}`) }
    const sale = list.find(item => item.ref === 'sale')!
    if (sale.fix?.stack) assert.equal(effects(sale.fix.stack, solve(sale.fix.stack)).find(item => item.ref === 'sale')!.state, 'good', template.id)
    assert.doesNotMatch(markdown(stack, result, 'Test') + diagram(stack, result), /NaN|undefined|Infinity/)
  }
})
test('conditions change uptime and effort, and power cuts only what stands at home', () => {
  const withEnv = (stack: Stack, ref: string, more: Partial<StackNode> = {}) => ({ ...stack, nodes: [...stack.nodes, node('e', 'env', ref, more)] })
  const up = (stack: Stack) => uptime(stack, solve(stack)).share
  const [home, cloud] = [shop({ host: 'minipc' }), shop({ host: 'hetzner' })]
  assert.ok(up(withEnv(home, 'power')) < up(home) - 0.005 && up(withEnv(home, 'power', { cover: 100 })) === up(home))
  assert.equal(up(withEnv(cloud, 'power')), up(cloud))
  assert.ok(up(withEnv(cloud, 'night')) < up(cloud) && up(withEnv(cloud, 'storm')) < up(cloud))
  const days = (stack: Stack) => effort(stack, solve(stack)).days
  assert.ok(days(withEnv(cloud, 'payments')) > days(cloud) + 5 && days(withEnv(cloud, 'learning', { value: 50 })) > days(cloud) * 1.49)
  assert.equal(solve(withEnv(cloud, 'attack')).capacity, solve(cloud).capacity)
  assert.match(linkProblem(withEnv(cloud, 'sale'), 'u', 'e')!, /needs no links/)
})
test('every country in the list of cities has its law or none is claimed', () => {
  const countries = new Set(PLACES.map(place => place.country))
  for (const country of Object.keys(PRIVACY_LAWS)) assert.ok(countries.has(country), country)
})
test('parts from the environment find their place, and a template keeps them', () => {
  commit(emptyStack('manila'))
  addPart({ kind: 'tech', ref: 'ts-express' }); addPart({ kind: 'tech', ref: 'react-vite' })
  const net = addPart({ kind: 'net', ref: '4g' })!
  const kinds = (from: string) => current().edges.filter(edge => edge.from === from).map(edge => nodeName(current().nodes.find(item => item.id === edge.to)!))
  assert.deepEqual([kinds('users'), kinds(net)], [['4G'], ['React 19 + Vite']])
  const staff = addPart({ kind: 'users', ref: 'staff' })!
  assert.deepEqual([kinds(staff), current().nodes.find(item => item.id === staff)!.place], [['React 19 + Vite'], 'manila'])
  const fibre = addPart({ kind: 'net', ref: 'fibre' })!
  assert.deepEqual([kinds(staff), kinds(fibre), kinds('users')], [['Fibre or cable'], ['React 19 + Vite'], ['4G']])
  assert.equal(addPart({ kind: 'env', ref: 'sale' }), addPart({ kind: 'env', ref: 'sale' }))
  addPart({ kind: 'proxy', ref: 'caddy' })
  assert.ok(solve(current()).connected)
  const next = keepPlan(TEMPLATES[1].make())
  assert.deepEqual([next.nodes.filter(item => ['users', 'net', 'env'].includes(item.kind)).length, solve(next).connected], [5, true])
  for (const [i, a] of next.nodes.entries()) for (const b of next.nodes.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) >= 148 || Math.abs(a.y - b.y) >= 56, `${a.ref} covers ${b.ref}`)
  assert.ok(next.nodes.find(item => item.kind === 'env')!.y < 0 && next.nodes.filter(item => item.kind === 'users').every(item => item.y === 0))
  assert.deepEqual(check(JSON.parse(JSON.stringify(next)))!.nodes.map(item => [item.kind, item.ref, item.place]), next.nodes.map(item => [item.kind, item.ref, item.place]))
})

// ---------------------------------------------------------------- p50, p95 and p99
/** The same numbers in every run. */
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296 }
test('p50, p95 and p99 are those of a simulation, for one request and for several at once', () => {
  const roll = dice(11)
  const draw = (parts: Part[]) => {
    let x = roll()
    for (const { w, m, v } of parts) { x -= w; if (x <= 0) { const s2 = Math.log(1 + v / (m * m)); return Math.exp(Math.log(m) - s2 / 2 + Math.sqrt(s2) * Math.sqrt(-2 * Math.log(roll())) * Math.cos(2 * Math.PI * roll())) } }
    return parts.at(-1)!.m
  }
  for (const [rare, n] of [[0.004, 1], [0.03, 1], [0.004, 3], [0.03, 3], [0.01, 8], [0.1, 2]]) {
    // Most answers from the cache, some from the database, and a few wait for another service.
    const one = either([[1 - rare, either([[0.7, sure(20, 36)], [0.3, sure(45, 200)]])], [rare, sure(300, 3600)]])
    const guess = measure(then(one, slowest(one, n - 1)))
    const times = Array.from({ length: 40000 }, () => draw(one) + Math.max(0, ...Array.from({ length: n - 1 }, () => draw(one)))).sort((a, b) => a - b)
    for (const [key, share] of [['p50', 0.5], ['p95', 0.95], ['p99', 0.99]] as const) near(guess[key], times[Math.floor(share * times.length)], 0.08)
  }
  assert.deepEqual(measure(sure(Infinity, Infinity)), { ms: Infinity, p50: Infinity, p95: Infinity, p99: Infinity })
})
test('a rare slow call moves p99 and leaves p50 alone', () => {
  const at = (uses: number) => solve(stackOf([node('a', 'tech', 'go-gin'), node('s', 'svc', 'firebase-auth')], [['u', 'a'], ['a', 's', uses]]))
  const [never, some] = [at(0), at(0.02)]
  near(some.p50, never.p50, 0.05)
  assert.ok(some.p99 > never.p99 + 80 && some.p50 < some.p95 && some.p95 < some.p99, `${some.p99}`)
  near(some.ms - never.ms, 0.02 * (150 + 2), 0.2)
})

// ---------------------------------------------------------------- how users talk
const talking = (patch: Partial<StackNode>, scenario = {}, parts: StackNode[] = []): Stack => { const base = shop({ rps: 1, traffic: { by: 'users', daily: 86400, actions: 10, requests: 3, peak: 4 }, ...scenario }); return samePeople({ ...base, nodes: [...base.nodes.map(item => (item.id === 'u' ? { ...item, ...patch } : item)), ...parts] }, 'u', {}) }
test('the same people send fewer requests over GraphQL, and more when they poll', () => {
  const crowd = (patch: Partial<StackNode>) => crowds(talking(patch))[0]
  const rest = crowd({})
  near(rest.load.calls, 120)
  near(crowd({ api: 'graphql' }).load.calls, 40)
  near(crowd({ api: 'graphql' }).load.jobs, 120)
  near(rest.online, (86400 * 30 * 4) / 1440)
  near(crowd({ live: 'poll', every: 5 }).load.calls, 120 + rest.online / 5)
  near(crowd({ live: 'websocket', updates: 6 }).load.push, rest.online / 10)
  assert.equal(crowd({ live: 'websocket' }).load.open, rest.online)
  // All day long means all of them, and never more than there are.
  near(crowd({ minutes: 1440 }).online, 86400)
})
test('protocols that do not go together are put right', () => {
  const talk = (patch: Partial<StackNode>) => { const { api, live, format, http } = talkOf(node('u', 'users', '', patch)); return [api.id, live.id, format.id, http.id] }
  assert.deepEqual(talk({}), ['rest', 'none', 'json', 'h2'])
  assert.deepEqual(talk({ api: 'grpc', format: 'json', http: 'h1' }), ['grpc', 'none', 'protobuf', 'h2'])
  assert.deepEqual(talk({ api: 'link', live: 'sse' }), ['rest', 'sse', 'json', 'h2'])
  assert.deepEqual(talk({ api: 'link', live: 'websocket' }), ['link', 'websocket', 'json', 'h2'])
  const kept = check(JSON.parse(JSON.stringify(talking({ api: 'graphql', live: 'sse', format: 'msgpack', http: 'h3', minutes: 12, updates: 3, every: 9, kb: 40, actions: 7, requests: 2 }))))!.nodes[0]
  assert.deepEqual([kept.api, kept.live, kept.format, kept.http, kept.minutes, kept.updates, kept.every, kept.kb, kept.actions, kept.requests], ['graphql', 'sse', 'msgpack', 'h3', 12, 3, 9, 40, 7, 2])
  assert.equal(check({ ...talking({}), nodes: [{ id: 'u', kind: 'users', api: 'soap', live: 7, minutes: 1e9 }] } as never)!.nodes[0].api, undefined)
})
test('open connections stay on the app, unless a broker or a service holds them', () => {
  const alone = solve(talking({ live: 'mqtt' }))
  assert.ok(alone.nodes.a.open > 7000 && alone.nodes.p.open > 7000)
  const helped = solve(talking({ live: 'mqtt' }, {}, [node('m', 'db', 'mosquitto')]))
  assert.equal(helped.nodes.a.open, 0)
  near(helped.nodes.m.open, alone.nodes.a.open)
  assert.ok(solve(talking({ live: 'websocket', updates: 600 })).capacity < solve(talking({ live: 'websocket', updates: 6 })).capacity)
})
test('every backend gets a plain sentence for every protocol', () => {
  for (const tech of TECH_CATALOG) if (roleOf({ kind: 'tech', ref: tech.id }) === 'server') for (const what of [...Object.keys(APIS), ...Object.keys(LIVES)] as Array<ApiId | LiveId>) { const text = toolFor(tech.id, tech.name, what); if (text) { assert.match(text, /^.{12,}\.$/, `${tech.id} ${what}: ${text}`); assert.doesNotMatch(text, /undefined|built in built in/) } }
  assert.match(toolFor('ts-express', 'Express', 'socketio'), /socket\.io/)
  assert.match(toolFor('python-django', 'Django', 'websocket'), /Channels/)
})
test('for every protocol the numbers hold together, and each fix it offers helps', () => {
  for (const template of TEMPLATES) for (const [api, live] of [['graphql', 'subscriptions'], ['link', 'websocket'], ['grpc', 'none'], ['rest', 'sse'], ['rest', 'poll'], ['rest', 'longpoll'], ['link', 'mqtt'], ['link', 'nats'], ['rest', 'webrtc'], ['link', 'signalr'], ['link', 'socketio']] as Array<[ApiId, LiveId]>) for (const host of ['hetzner', ...HOSTS.filter(item => item.sockets).map(item => item.id)]) {
    const start = template.make()
    const made = arrange({ ...start, nodes: start.nodes.map(item => (item.kind === 'users' ? { ...item, place: 'manila', api, live } : item)), scenario: { ...start.scenario, host, place: hasCity(hostById.get(host)!, 'singapore') ? 'singapore' : undefined, traffic: { by: 'users', daily: 5000, actions: 10, requests: 3, peak: 3 } } })
    const stack = check(JSON.parse(JSON.stringify(made)))!
    const result = solve(stack)
    const name = `${template.id} ${api} ${live} at ${host}`
    if (!result.connected || result.overloaded) continue
    const [crowd] = crowds(stack)
    assert.ok(result.p50 <= result.p95 && result.p95 <= result.p99 && result.p99 < 60000, `${name}: ${result.p50} ${result.p95} ${result.p99}`)
    near(answerOf(stack, result), result.ms, 1e-6)
    const felt = feel(stack, result, crowd)!
    assert.ok(felt.action.p95 >= felt.request.p95 * 0.99 && (live === 'none') === !felt.update, name)
    const before = needs(stack, result, crowd)
    for (const item of before) {
      assert.doesNotMatch(item.name + item.text, /NaN|undefined|Infinity/, `${name}: ${item.text}`)
      if (!item.fix || item.fix.host) continue
      commit(stack)
      if (item.fix.stack) commit(item.fix.stack); else if (item.fix.part) addPart(item.fix.part)
      const next = needs(current(), solve(current()), crowds(current())[0])
      assert.ok(!next.some(other => other.text === item.text && other.state !== 'good'), `${name}: ${item.fix.label} leaves "${item.text}"`)
    }
  }
})
test('one way to talk beside another: the same people, and every time is known', () => {
  const stack = overNet(talking({ live: 'websocket' }, { host: 'hetzner', place: 'singapore', traffic: { by: 'users', daily: 8640, actions: 10, requests: 3, peak: 4 } }), '4g')
  const [asks, lives] = [askChoices(stack, 'u'), liveChoices(stack, 'u')]
  assert.deepEqual([asks.map(item => item.id), lives.length], [['rest', 'graphql', 'grpc', 'link'], Object.keys(LIVES).length - 1])
  for (const item of [...asks, ...lives]) assert.ok(item.mb > 0 && item.feel!.action.p99 >= item.feel!.action.p50, item.name)
  const update = (id: LiveId) => lives.find(item => item.id === id)!.feel!.update!.p50
  // News over an open link takes about half a round trip. Asking every five seconds takes half of that on average.
  assert.ok(update('websocket') < 60 && update('poll') > 2000 && update('poll') < 3500, `${update('websocket')} ${update('poll')}`)
  assert.ok(asks[1].feel!.action.p50 < asks[0].feel!.action.p50)
})
test('the first visit starts with DNS, TCP and TLS, and HTTP/3 saves a trip', () => {
  const visit = (http: 'h1' | 'h2' | 'h3') => { const base = between('manila', 'singapore'); const stack = overNet({ ...base, nodes: base.nodes.map(item => (item.id === 'u' ? { ...item, http } : item)) }, '4g'); return { stack, result: solve(stack), steps: journey(stack, solve(stack), 'u', true) } }
  const [two, three] = [visit('h2'), visit('h3')]
  const ms = (steps: ReturnType<typeof journey>, id: string) => steps.find(step => step.id === id)!.ms
  assert.ok(['dns', 'tcp', 'tls', 'page', 'script', 'run', 'net', 'travel', 'runtime', 'code', 'db', 'draw'].every(id => ms(two.steps, id) > 0))
  assert.equal(ms(three.steps, 'tcp'), 0)
  assert.ok(sumOf(three.steps, 'connect') < sumOf(two.steps, 'connect') - 90)
  // The Devices tab says the same.
  near(sumOf(two.steps), devices(two.stack, two.result)[0].loadMs, 1e-6)
  const [way] = entrances(two.stack, two.stack.nodes[0])
  assert.ok('app' in firstVisit(two.stack, two.result, crowds(two.stack)[0], way))
})
test('the load test is valid code for every way to talk, with p50, p95 and p99', () => {
  for (const api of Object.keys(APIS) as ApiId[]) for (const live of Object.keys(LIVES) as LiveId[]) {
    const stack = talking({ api, live, name: '2nd "screen" users' })
    const text = loadTest(stack, solve(stack))
    assert.doesNotMatch(text, /NaN|undefined|Infinity/, `${api} ${live}`)
    assert.match(text, /summaryTrendStats: \['avg', 'p\(50\)', 'p\(95\)', 'p\(99\)'/)
    assert.doesNotThrow(() => new Function(text.replace(/^import .*$/gm, '').replace(/^export (default )?/gm, '')), `${api} ${live}`)
  }
})

// ---------------------------------------------------------------- your own users
test('changing one group leaves the others alone, in people and in requests', () => {
  commit(emptyStack('manila')); addPart({ kind: 'tech', ref: 'ts-express' })
  const second = addPart({ kind: 'users', ref: '' })!
  const people = () => [amountOf(current(), 'users'), amountOf(current(), second)].map(Math.round)
  assert.deepEqual(people(), [50000, 10000])
  setAmount(second, 700)
  assert.deepEqual(people(), [50000, 700])
  const calls = current().scenario.rps
  patchUser(second, { api: 'graphql', live: 'websocket' })
  assert.deepEqual(people(), [50000, 700])
  assert.notEqual(current().scenario.rps, calls)
  countBy('rps')
  const before = amountOf(current(), 'users')
  setAmount(second, 40)
  near(amountOf(current(), 'users'), before)
  near(current().scenario.rps, before + 40, 0.02)
  // Another protocol keeps the people here too, so the number of requests follows.
  patchUser('users', { api: 'graphql' })
  near(amountOf(current(), 'users'), before / 3, 0.02)
  removeNode(second)
  near(current().scenario.rps, before / 3, 0.05)
})
test('a group gets a network, another one and none, and keeps its links', () => {
  commit(emptyStack('manila')); addPart({ kind: 'tech', ref: 'ts-express' }); addPart({ kind: 'tech', ref: 'react-vite' })
  const second = addPart({ kind: 'users', ref: '' })!
  const nets = (id: string) => netsOf(current(), id).map(item => item.ref)
  setNet(second, '4g'); setNet('users', 'wifi')
  assert.deepEqual([nets('users'), nets(second)], [['wifi'], ['4g']])
  setNet(second, 'satellite')
  assert.deepEqual([nets('users'), nets(second), current().nodes.filter(item => item.kind === 'net').length], [['wifi'], ['satellite'], 2])
  const all = solve(current())
  assert.ok(all.people[second].ms > 0 && all.people.users.ms > 0)
  setNet(second, undefined); setNet('users', undefined)
  assert.deepEqual([current().nodes.filter(item => item.kind === 'net').length, current().edges.filter(edge => edge.from === second).length, solve(current()).connected], [0, 1, true])
})
test('clear all starts over, keeps your own servers, and undo brings everything back', () => {
  commit(emptyStack('manila'))
  assert.ok(isClear(emptyStack()) && !isClear({ ...emptyStack(), nodes: [{ ...emptyStack().nodes[0], api: 'graphql' }] }))
  addPart({ kind: 'tech', ref: 'ts-express' }); addPart({ kind: 'env', ref: 'sale' }); addServer(); addPart({ kind: 'svc', ref: 's3' })
  const full = current()
  clearAll()
  assert.ok(isClear(current()))
  assert.deepEqual([current().nodes.length, current().edges.length, current().scenario.host, current().scenario.mine!.length], [1, 0, undefined, 1])
  undo()
  assert.deepEqual(current(), full)
})

// ---------------------------------------------------------------- services
test('every service has a price at any size, a logo that exists or an icon, and cities the app knows', () => {
  const use = (size: number): Use => ({ calls: size, gb: size / 1e3, kept: size / 1e4, people: size / 100, open: size / 1e3, minutes: size, updates: size, actions: size, servers: 2, country: 'Philippines' })
  assert.equal(new Set(SERVICES.map(item => item.id)).size, SERVICES.length)
  for (const service of SERVICES) {
    assert.ok(!service.logo || existsSync(`mobile/public/logos/${service.logo}`), service.id)
    assert.ok(service.id in Object.fromEntries(SERVICES.map(item => [item.id, 1])) && SERVICE_GROUPS[service.group] && service.short.length <= 22, service.id)
    const prices = [0, 1e3, 1e5, 1e7, 1e9].map(size => service.price(use(size)))
    assert.ok(prices.every((price, i) => Number.isFinite(price) && price >= 0 && (!i || price >= prices[i - 1] * 0.99)), `${service.id}: ${prices}`)
    assert.match(service.priced, /\.$/, service.id)
    if (typeof service.at === 'object') for (const id of Object.keys(service.at)) assert.ok(placeById.has(id), `${service.id}: ${id}`)
  }
})
test('every service finds its place in every template, and the numbers stay whole', () => {
  for (const template of TEMPLATES) for (const service of SERVICES) {
    const start = template.make()
    commit(arrange({ ...start, nodes: start.nodes.map(item => (item.kind === 'users' ? { ...item, place: 'cebu' } : item)), scenario: { ...start.scenario, host: 'digitalocean', place: 'singapore' } }))
    const was = solve(current())
    const id = addPart({ kind: 'svc', ref: service.id })!
    const stack = current()
    const result = solve(stack)
    const name = `${template.id} with ${service.id}`
    if (!was.connected) continue
    assert.ok(result.connected && stack.edges.some(edge => edge.from === id || edge.to === id), name)
    if (service.role !== 'tool') assert.ok(result.nodes[id].arriving > 0, name)
    near(answerOf(stack, result), result.ms, 1e-6)
    assert.doesNotMatch(markdown(stack, result, 'Test') + diagram(stack, result), /NaN|undefined|Infinity/, name)
    assert.deepEqual(check(JSON.parse(JSON.stringify(stack)))!.nodes.map(item => [item.kind, item.ref, item.x, item.y]), stack.nodes.map(item => [item.kind, item.ref, item.x, item.y]), name)
  }
})
test('a service stands in the city closest to the app until you choose one, like a server', () => {
  commit(emptyStack('manila')); addPart({ kind: 'tech', ref: 'ts-express' }); setHost('digitalocean', undefined, 'frankfurt')
  const id = addPart({ kind: 'svc', ref: 's3' })!
  const at = () => placeOf(current(), current().nodes.find(item => item.id === id)!)
  const wait = () => solve(current()).ms
  assert.equal(at(), 'frankfurt')
  const close = wait()
  patchNode(id, { place: 'sydney' })
  assert.equal(at(), 'sydney')
  near(wait() - close, 0.05 * delay('frankfurt', 'sydney'), 0.05)
  assert.equal(check(JSON.parse(JSON.stringify(current())))!.nodes.find(item => item.id === id)!.place, 'sydney')
  patchNode(id, { place: undefined }); setHost('digitalocean', undefined, 'singapore')
  assert.equal(at(), 'singapore')
  // A hosted database has a city of its own too.
  const db = addPart({ kind: 'db', ref: 'neon' })!
  const before = wait()
  patchNode(db, { place: 'frankfurt' })
  assert.ok(wait() > before + 100, `${before} ${wait()}`)
  assert.equal(check(JSON.parse(JSON.stringify(current())))!.nodes.find(item => item.id === db)!.place, 'frankfurt')
})
test('a CDN answers what it keeps, close to the user or in the one city you choose', () => {
  commit(emptyStack('manila')); addPart({ kind: 'tech', ref: 'ts-express' }); setHost('digitalocean', undefined, 'new-york')
  const far = solve(current())
  const id = addPart({ kind: 'svc', ref: 'cloudflare-cdn' })!
  patchNode(id, { hit: 0.9 })
  const stack = current()
  const app = stack.nodes.find(item => item.kind === 'tech')!.id
  const kept = solve(stack)
  near(kept.nodes[app].arriving, stack.scenario.rps * 0.1)
  near(kept.capacity, far.capacity * 10, 0.02)
  assert.ok(kept.p50 < 20 && kept.p95 > 200, `${kept.p50} ${kept.p95}`)
  patchNode(id, { place: 'new-york' })
  const pinned = solve(current())
  assert.ok(pinned.p50 > 200, String(pinned.p50))
  // It stays out of the project files, which know nothing about services.
  assert.ok(cost(stack, kept).lines.some(line => line.name === 'Cloudflare'))
})

test('a load balancer at the same provider is paid once', () => {
  const at = (extra: StackNode[]) => { const base = shop({ host: 'aws-ecs', place: 'singapore' }); const stack = { ...base, nodes: [...base.nodes, ...extra] }; return cost(stack, solve(stack)) }
  const [without, own] = [at([]), at([node('b', 'svc', 'aws-alb')])]
  assert.match(without.lines[0].name, /load balancer/)
  assert.doesNotMatch(own.lines[0].name, /load balancer/)
  near(own.low, without.low, 0.02)
})

// ---------------------------------------------------------------- production
test('each complete setup runs every part, has a price and no single part that stops it', () => {
  for (const template of TEMPLATES) for (const setup of SETUPS) {
    const start = template.make()
    if (!start.nodes.some(item => runsSomewhere(item))) continue
    const stack = setUp({ ...start, nodes: start.nodes.map(item => (item.kind === 'users' ? { ...item, place: 'manila' } : item)) }, setup)
    const result = solve(stack)
    const name = `${template.id} at ${setup.id}`
    assert.ok(cost(stack, result).known && cost(stack, result).low > 0, name)
    assert.ok(groups(stack, result).every(group => !group.stranded.length), name)
    assert.deepEqual(uptime(stack, result).single.map(item => item.ref).filter(ref => ref !== 'sqlite'), [], name)
    for (const item of stack.nodes) if (item.host) assert.ok(hasCity(findHost(stack, item.host)!, item.place) || findHost(stack, item.host)!.at === 'edge', `${name}: ${item.ref}`)
    assert.ok(readiness(stack, result).filter(item => item.state === 'poor').length === 0, `${name}: ${readiness(stack, result).filter(item => item.state === 'poor').map(item => item.text)}`)
  }
  assert.equal(offers(shop()).length, SETUPS.length)
})
test('the production check finds what is missing, and its fixes work', () => {
  const stack = shop({ host: 'hetzner', place: 'falkenstein', rps: 700 })
  const poor = (at: Stack) => readiness(at, solve(at)).filter(item => item.state === 'poor').map(item => item.id)
  assert.deepEqual(poor(stack), ['copies', 'data'])
  assert.ok(!poor(harden(stack, solve(stack))).includes('copies'))
  for (const item of readiness(stack, solve(stack))) if (item.fix?.stack) assert.ok(!poor(item.fix.stack).includes(item.id), item.id)
})

// ---------------------------------------------------------------- the numbered entries
test('every entry has a number, a history in order, and relatives that exist', () => {
  assert.deepEqual(Object.keys(STORIES).sort(), NUMBERED.map(entry => entry.id).sort())
  assert.equal(new Set(NUMBERED.map(entry => numberOf(entry.id))).size, NUMBERED.length)
  for (const [id, story] of Object.entries(STORIES)) {
    const years = story.moments.map(([year]) => year)
    assert.ok(years.every(year => year >= 1950 && year <= DEX_YEAR) && years.every((year, i) => !i || year >= years[i - 1]) && story.since === years[0], id)
    assert.ok(story.text.length > 60 && story.by && story.strong.length > 1 && story.weak.length > 1 && story.moments.every(([, what]) => what), id)
    for (const other of story.from) { assert.ok(entryOf(other) && other !== id, `${id}: ${other}`); assert.ok(family(other).to.some(entry => entry.id === id)) }
    for (const stat of stats(id)) assert.ok(stat.value >= 0 && stat.value <= 100 && stat.text && !/NaN|undefined/.test(stat.text), `${id}: ${stat.name}`)
    assert.ok(stats(id).length >= 3, id)
  }
  const [before, after] = turn(NUMBERED[0].id)
  assert.deepEqual([before.id, after.id], [NUMBERED.at(-1)!.id, NUMBERED[1].id])
})
test('ranks are in the order of the measurements, and versions belong to entries', () => {
  for (const id of Object.keys(BENCH)) { const place = rank(id)!; if (place.faster) assert.ok(BENCH[place.faster.id].json >= BENCH[id].json, id); assert.ok(place.at <= place.of && place.atLanguage <= place.ofLanguage, id) }
  for (const [id, release] of Object.entries(releases as Record<string, { v: string; at: string }>)) { assert.ok(entryOf(id), id); assert.match(release.at, /^20[12]\d-\d\d-\d\d$/, id); assert.ok(+release.at.slice(0, 4) >= STORIES[id].since && +release.at.slice(0, 4) <= DEX_YEAR, `${id} ${release.at}`); assert.ok(/\d/.test(release.v), id) }
  assert.equal(cityOf(WORLD), 'All over the world')
})
if (process.env.PRINT_CODE) test('print a share code for the scaffold check', async () => console.log(`CODE ${await shareCode(TEMPLATES.find(item => item.id === process.env.PRINT_CODE)!.make())}`))
