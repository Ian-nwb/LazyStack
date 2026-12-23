import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DATABASE_CATALOG } from '../../src/data/databases'
import { TECH_CATALOG } from '../../src/data/frameworks'
import { ARCHITECTURE_PRESETS } from '../../src/data/structurePresets'
import { TESTING_TOOLS } from '../../src/data/testingTools'
import { decodeStack } from '../../src/utils/shareCode'
import { TEMPLATES, arrange, emptyStack, fromSettings, shareCode } from '../src/builder/store'
import { DATABASE_NOTES } from '../src/data/databases'
import { FRAMEWORK_NOTES } from '../src/data/frameworks'
import { GUIDES, LAYOUT_NOTES, TESTING_NOTES } from '../src/data/guides'
import { RUNTIMES } from '../src/data/runtimes'
import { BENCH, evaluate, ideas, linkProblem, roleOf, solve, techSpeed, waitChance, warnings, type Stack, type StackNode } from '../src/engine'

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
  assert.doesNotMatch(JSON.stringify([GUIDES, FRAMEWORK_NOTES, DATABASE_NOTES, RUNTIMES]), /\p{Extended_Pictographic}/u)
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
if (process.env.PRINT_CODE) test('print a share code for the scaffold check', async () => console.log(`CODE ${await shareCode(TEMPLATES.find(item => item.id === process.env.PRINT_CODE)!.make())}`))
