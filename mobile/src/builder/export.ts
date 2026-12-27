import { cost, costText, downtime, effort, groups, uptime, working } from '../../../src/planner/analysis'
import { DEVICES } from '../../../src/planner/data/environment'
import { WORLD, cityOf, countryOf } from '../../../src/planner/data/places'
import { talkName, type LiveId } from '../../../src/planner/data/protocols'
import { crowds, deviceOf, evaluate, findHost, habitsOf, holderOf, hostOf, isNear, isServerless, netTime, nodeName, placeOf, roleOf, storedOf, type Crowd, type Result, type Stack, type StackNode } from '../../../src/planner/engine'
import { percent, short, time } from '../../../src/planner/format'
import { journey } from '../../../src/planner/journey'
import { effects } from '../../../src/planner/outlook'
import { NODE_H, NODE_W, toSettings } from './store'

const cell = (text: string) => text.replace(/\|/g, '\\|')
const real = (node: StackNode) => !['users', 'net', 'env'].includes(node.kind)
const where = (stack: Stack, node: StackNode) => (node.kind === 'svc' && isNear(stack, node) ? 'its provider, close to every user' : [node.kind === 'svc' ? 'its provider' : hostOf(stack, node)?.name, cityOf(placeOf(stack, node))].filter(Boolean).join(', '))
/** A report to paste into a README or a ticket. */
export function markdown(stack: Stack, result: Result, title: string): string {
  const price = cost(stack, result)
  const up = uptime(stack, result)
  const work = effort(stack, result)
  const parts = stack.nodes.filter(real)
  const people = stack.nodes.filter(node => node.kind === 'users')
  const around = effects(stack, result)
  const overNet = (node: StackNode) => stack.edges.filter(edge => edge.from === node.id).map(edge => stack.nodes.find(item => item.id === edge.to)!).filter(item => item.kind === 'net').map(nodeName).join(', ')
  const names = new Map(stack.nodes.map(node => [node.id, nodeName(node)]))
  return [
    `# ${title}`, '',
    '| | |', '|---|---|',
    `| Planned traffic | ${short(stack.scenario.rps)} requests per second at the busiest time |`,
    ...(result.connected ? [`| Can carry | ${short(result.capacity)} requests per second |`, `| Response time | p50 ${time(result.p50)}, p95 ${time(result.p95)}, p99 ${time(result.p99)} |`] : []),
    ...(price.known ? [`| Cost | ${costText(price)} a month |`] : []),
    ...(result.connected ? [`| Uptime | ${(up.share * 100).toFixed(2)}%, about ${downtime(up.minutesPerYear)} down a year |`] : []),
    `| Time to build | about ${Math.max(1, Math.round(work.weeks))} weeks |`, '',
    '## Users', '', '| Group | Where | Talks over | Requests/s | p50 | p95 | p99 | Device | Network |', '|---|---|---|---|---|---|---|---|---|',
    ...people.map(node => { const crowd = crowds(stack).find(item => item.node.id === node.id)!; const feels = result.people[node.id]; const country = countryOf(node.place); const device = deviceOf(node); return `| ${cell(nodeName(node))} | ${node.place === WORLD ? 'all over the world' : country ? `${cityOf(node.place)}, ${country}` : ''} | ${talkName(crowd.talk.api, crowd.talk.live)}, ${crowd.talk.format.name}, ${crowd.talk.http.name} | ${short(crowd.load.calls)} | ${feels ? time(feels.p50) : ''} | ${feels ? time(feels.p95) : ''} | ${feels ? time(feels.p99) : ''} | ${device ? DEVICES[device].label : 'the usual one for the network'} | ${overNet(node)} |` }), '',
    '## Parts', '', '| Part | Runs on | Copies | Cores each | Busy |', '|---|---|---|---|---|',
    ...parts.map(node => { const client = roleOf(node) === 'client'; const free = isServerless(stack, node) || node.kind === 'svc'; return `| ${cell(nodeName(node))} | ${client ? 'the user’s device' : cell(where(stack, node) || 'not chosen')} | ${client ? '' : free ? 'automatic' : node.copies} | ${client || free ? '' : node.cores} | ${!client && !free && result.nodes[node.id] ? percent(result.nodes[node.id].load) : ''} |` }), '',
    '## Links', '', ...stack.edges.map(edge => `- ${names.get(edge.from)} to ${names.get(edge.to)}`), '',
    '## Servers', '', ...groups(stack, result).filter(group => group.host).map(group => `- ${group.host!.name}${group.place ? ` in ${cityOf(group.place)}` : ''}: ${group.hardware ? `${group.servers} × ${group.hardware.cores} cores and ${group.hardware.ramGb} GB` : 'scales by itself'}`), '',
    ...(price.lines.length ? ['## Cost a month', '', ...price.lines.map(line => `- ${line.name}: ${costText(line)}`), ''] : []),
    ...(around.length ? ['## What to expect', '', ...around.map(item => `- **${item.name}**: ${item.text}`), ''] : []),
    ...(result.connected && Number.isFinite(result.ms) ? ['## Step by step', '', '| Step | Later requests | First visit |', '|---|---|---|', ...steps(stack, result), ''] : []),
    ...(result.connected ? ['## How it is worked out', '', ...working(stack, result).map(step => `- **${step.name}**: ${step.how} = ${step.value}`), ''] : []),
    'These are estimates from LazyStack Pocket. Test before you rely on them.', ''
  ].join('\n')
}
function steps(stack: Stack, result: Result): string[] {
  const [later, first] = [journey(stack, result), journey(stack, result, undefined, true)]
  return later.flatMap((step, i) => (step.ms || first[i].ms ? [`| ${step.name} | ${step.ms ? time(step.ms) : ''} | ${first[i].ms ? time(first[i].ms) : ''} |`] : []))
}
/** The project file that `lazystack scaffold --config` and the desktop app open. */
export const blueprint = (stack: Stack) => `${JSON.stringify(toSettings(stack), null, 2)}\n`
/** The same Compose file LazyStack writes. Loaded only when asked for: it brings the generator along. */
export async function compose(stack: Stack): Promise<string> {
  const { generateDockerCompose } = await import('../../../electron/scaffolding/templates/docker')
  return generateDockerCompose(toSettings(stack))
}

const escape = (text: string) => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`)
const cut = (text: string, length: number) => (text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text)
/** The picture on the canvas as a file of its own, in light colours for documents. */
export function diagram(stack: Stack, result: Result): string {
  const pad = 28
  const [w, h] = [NODE_W + 20, NODE_H]
  const [xs, ys] = [stack.nodes.map(node => node.x * 1.14), stack.nodes.map(node => node.y)]
  const [left, top] = [Math.min(...xs) - w / 2 - pad, Math.min(...ys) - h / 2 - pad]
  const [width, height] = [Math.max(...xs) + w / 2 + pad - left, Math.max(...ys) + h / 2 + pad - top]
  const at = new Map(stack.nodes.map((node, i) => [node.id, { x: xs[i] - left, y: ys[i] - top }]))
  const lines = stack.edges.map(edge => { const [a, b] = [at.get(edge.from)!, at.get(edge.to)!]; const [y1, y2] = [a.y + h / 2, b.y - h / 2 - 5]; const bend = Math.max(22, Math.abs(y2 - y1) / 2); return `<path d="M${a.x} ${y1} C${a.x} ${y1 + bend} ${b.x} ${y2 - bend} ${b.x} ${y2}" fill="none" stroke="#71717a" stroke-width="1.5" marker-end="url(#a)"/>` })
  const briefs = new Map(effects(stack, result).map(item => [item.id, item.brief]))
  const talks = new Map(crowds(stack).map(({ node, talk }) => [node.id, talkName(talk.api, talk.live)]))
  const boxes = stack.nodes.map(node => {
    const { x, y } = at.get(node.id)!
    const role = roleOf(node)
    const sub = role === 'users' ? [node.place === WORLD ? 'worldwide' : cityOf(node.place), `${short(result.nodes[node.id]?.arriving ?? 0)} requests/s`].filter(Boolean).join(', ') : role === 'net' ? `adds ${time(netTime(node).mean)}` : role === 'env' ? briefs.get(node.id) ?? '' : role === 'client' ? 'on the user’s device' : role === 'cdn' ? `answers ${percent(storedOf(node))} itself` : [node.kind === 'svc' ? cityOf(placeOf(stack, node)) : findHost(stack, node.host) ? where(stack, node) : hostOf(stack, node)?.name, isServerless(stack, node) || node.kind === 'svc' ? '' : node.copies > 1 ? `×${node.copies}` : ''].filter(Boolean).join(', ') || (result.nodes[node.id]?.arriving ? `${short(result.nodes[node.id].arriving)}/s` : '')
    return `<g><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="10" fill="#fff" stroke="#a1a1aa"${role === 'env' ? ' stroke-dasharray="4 3"' : ''}/><text x="${x}" y="${sub ? y - 3 : y + 5}" text-anchor="middle" font-size="14" font-weight="600" fill="#18181b">${escape(cut(nodeName(node), 21))}</text>${sub ? `<text x="${x}" y="${y + 15}" text-anchor="middle" font-size="11.5" fill="#52525b">${escape(cut(sub, 27))}</text>` : ''}${talks.has(node.id) ? `<rect x="${x - 76}" y="${y - h / 2 - 10}" width="152" height="18" rx="7" fill="#fafafa" stroke="#a1a1aa"/><text x="${x}" y="${y - h / 2 + 3}" text-anchor="middle" font-size="11" font-weight="600" fill="#52525b">${escape(cut(talks.get(node.id)!, 25))}</text>` : ''}</g>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width.toFixed(0)} ${height.toFixed(0)}" width="${width.toFixed(0)}" height="${height.toFixed(0)}" font-family="system-ui, sans-serif"><defs><marker id="a" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 8 4 0 8z" fill="#71717a"/></marker></defs><rect width="100%" height="100%" fill="#fafafa"/>${lines.join('')}${boxes.join('')}</svg>\n`
}

// ---------------------------------------------------------------- load test
/** A name that JavaScript accepts, and that no other group has. */
function functionName(name: string, taken: Set<string>): string {
  const words = name.normalize('NFKD').replace(/[^\w\s-]/g, '').split(/[\s_-]+/).filter(Boolean)
  const base = words.map((word, i) => (i ? word[0].toUpperCase() + word.slice(1) : word.toLowerCase())).join('').replace(/^(?=\d|$)/, 'users')
  let id = base
  for (let n = 2; taken.has(id); n++) id = `${base}${n}`
  taken.add(id)
  return id
}
/** One connection for each virtual user, open for the whole test, with the greeting that each protocol expects. */
function socket({ talk: { live, api } }: Crowd, id: string, seconds: number, pause: number): string[] {
  const [path, protocol] = live.id === 'socketio' ? ['/socket.io/?EIO=4&transport=websocket', ''] : live.id === 'signalr' ? ['/hub', ''] : live.id === 'subscriptions' ? ['/graphql', ", 'graphql-transport-ws'"] : ['/ws', '']
  const message = live.id === 'socketio' ? "'42' + JSON.stringify(['message', data])" : live.id === 'signalr' ? "JSON.stringify({ type: 1, target: 'Send', arguments: [data] }) + '\\x1e'" : 'JSON.stringify(data)'
  const hello: Partial<Record<LiveId, string>> = { signalr: "socket.send('{\"protocol\":\"json\",\"version\":1}\\x1e'); start()", subscriptions: "socket.send(JSON.stringify({ type: 'connection_init' }))", socketio: '' }
  const greeting = hello[live.id] ?? 'start()'
  return [
    `const ${id}Delay = new Trend('${id}_message', true)`,
    `export function ${id}Live() {`,
    `  const socket = new WebSocket(BASE.replace(/^http/, 'ws') + '${path}'${protocol})`,
    '  const start = () => {',
    ...(live.id === 'subscriptions' ? ["    socket.send(JSON.stringify({ id: '1', type: 'subscribe', payload: { query: 'subscription { news { id } }' } }))"] : []),
    ...(api.id === 'link' ? [`    const timer = setInterval(() => { const data = { at: Date.now() }; socket.send(${message}) }, ${Math.max(200, Math.round(pause * 1000))})`, `    setTimeout(() => clearInterval(timer), ${(seconds - 2) * 1000})`] : []),
    `    setTimeout(() => socket.close(), ${seconds * 1000})`,
    '  }',
    ...(greeting ? [`  socket.onopen = () => { ${greeting} }`] : []),
    '  socket.onmessage = event => {',
    '    const text = String(event.data)',
    ...(live.id === 'socketio' ? ["    if (text[0] === '0') { socket.send('40'); return }", "    if (text === '2') { socket.send('3'); return }", "    if (text.startsWith('40')) { start(); return }"] : []),
    ...(live.id === 'subscriptions' ? ["    if (text.includes('connection_ack')) { start(); return }", "    if (text.includes('\"ping\"')) { socket.send(JSON.stringify({ type: 'pong' })); return }"] : []),
    '    // When your app sends `at` back, or puts the time into its news, this measures how long it took.',
    '    const at = text.match(/"at":(\\d+)/)',
    `    if (at) ${id}Delay.add(Date.now() - Number(at[1]))`,
    '  }',
    '}', ''
  ]
}
/** A script for k6 that sends the planned traffic the way each group of users does. */
export function loadTest(stack: Stack, result: Result): string {
  const [ramp, hold] = [60, 180]
  const taken = new Set(['http', 'check', 'grpc', 'client', 'options', 'json'])
  const groups = crowds(stack).filter(crowd => result.people[crowd.node.id])
  // The machine that tests has a network of its own, so the one of the users does not belong in the limits.
  const near = evaluate(stack, undefined, { nets: false })
  const { goals = {}, reads } = stack.scenario
  const scenarios: string[] = []
  const limits: string[] = []
  const bodies: string[] = []
  const notes: string[] = []
  let [sockets, posts, calls] = [false, false, false]
  /** A name in a comment stays on its line. */
  const called = (node: StackNode) => nodeName(node).replace(/\s+/g, ' ')
  for (const crowd of groups) {
    const { node, talk: { api, live }, load, asks, online } = crowd
    const id = functionName(called(node), taken)
    const habits = habitsOf(stack, node)
    const each = api.calls(habits.requests)
    const feels = near.people[node.id]
    const stages = (target: string) => `[{ duration: '${ramp}s', target: ${target} }, { duration: '${hold}s', target: ${target} }]`
    const arrivals = (rate: number, exec: string, tag: string) => { scenarios.push(`    ${tag}: { executor: 'ramping-arrival-rate', exec: '${exec}', startRate: 1, timeUnit: '1s', preAllocatedVUs: ${Math.min(500, Math.max(5, Math.ceil(rate * 0.5)))}, maxVUs: ${Math.min(5000, Math.max(50, Math.ceil(rate * 5)))}, stages: ${stages(`rate(${+rate.toPrecision(3)})`)} }`) }
    const limit = (metric: string) => { const [p95, p99] = [goals.p95 ?? Math.ceil(feels.p95), goals.p99 ?? Math.ceil(feels.p99)]; if (Number.isFinite(p95) && Number.isFinite(p99)) limits.push(`    '${metric}': ['p(95)<${p95}', 'p(99)<${Math.max(p95, p99)}']`) }
    bodies.push(`// ${called(node)}: ${talkName(api, live)}, about ${short(load.calls)} a second and ${short(online)} people online at once`)
    if (api.id !== 'link' && asks > 0) {
      arrivals(asks / each, id, id)
      const more = Math.max(0, Math.round(each) - 1)
      if (api.id === 'grpc') { calls = true; limit(`grpc_req_duration{scenario:${id}}`); bodies.push(`export function ${id}() {`, `  if (__ITER === 0) client.connect(BASE.replace(/^https?:\\/\\//, ''), { plaintext: BASE.startsWith('http:') })`, `  const answer = client.invoke('app.Items/List', { page: 1 })`, `  check(answer, { ok: r => r && r.status === grpc.StatusOK })`, `}`, '') }
      else {
        limit(`http_req_duration{scenario:${id}}`)
        if (api.id === 'graphql') { posts = true; bodies.push(`export function ${id}() {`, `  const answer = http.post(\`\${BASE}/graphql\`, JSON.stringify({ query: '{ items(first: 20) { id name } }' }), json)`, `  check(answer, { ok: r => r.status === 200 })`, `}`, '') }
        else { posts = true; bodies.push(`export function ${id}() {`, `  check(http.request(...ask(1)), { ok: r => r.status < 400 })`, ...(more ? [`  // The other requests of the same action, all at once.`, `  http.batch([${Array.from({ length: Math.min(more, 20) }, (_, i) => `ask(${i + 2})`).join(', ')}])`] : []), `}`, '') }
      }
    }
    const holder = holderOf(stack, live)
    if (live.id === 'poll') { arrivals(load.calls - asks, `${id}News`, `${id}_news`); limit(`http_req_duration{scenario:${id}_news}`); bodies.push(`export const ${id}News = () => { http.get(\`\${BASE}/api/news\`) }`, '') }
    else if (live.id === 'sse' || live.id === 'longpoll') { scenarios.push(`    ${id}_open: { executor: 'ramping-vus', exec: '${id}Open', startVUs: 0, stages: ${stages(`rate(${Math.ceil(load.open)})`)} }`); bodies.push(`// k6 keeps the connection open, but it cannot measure single events.`, `export const ${id}Open = () => { http.get(\`\${BASE}/events\`, { timeout: '${live.id === 'sse' ? 60 : 30}s', headers: { Accept: '${live.id === 'sse' ? 'text/event-stream' : 'application/json'}' } }) }`, '') }
    else if (['mqtt', 'nats', 'webrtc'].includes(live.id)) notes.push(`// ${called(node)}: k6 does not speak ${live.name}. ${live.id === 'mqtt' ? 'emqtt-bench tests a broker.' : live.id === 'nats' ? '`nats bench` tests a server.' : 'Test calls with real browsers.'}`)
    else if (live.open && holder) notes.push(`// ${called(node)}: ${called(holder)} holds the connections, so there is nothing to test on your side.`)
    else if (live.open) { sockets = true; scenarios.push(`    ${id}_live: { executor: 'ramping-vus', exec: '${id}Live', startVUs: 0, gracefulStop: '10s', stages: ${stages(`rate(${Math.ceil(load.open)})`)} }`); if (api.id === 'link') limit(`${id}_message`); bodies.push(...socket(crowd, id, 60, api.id === 'link' && asks ? online / asks : 0)) }
  }
  return [
    '// Written by LazyStack Pocket. It sends the planned traffic and prints p50, p95 and p99.',
    '// 1. Install k6, version 1.6 or newer (grafana.com/docs/k6).', '// 2. Put real paths of your app in the functions at the end.', '// 3. k6 run -e BASE=https://staging.example.com this-file.js',
    '// Test only what is yours. -e SCALE=0.1 sends a tenth of the traffic.', ...notes,
    "import http from 'k6/http'", "import { check } from 'k6'", ...(sockets ? ["import { Trend } from 'k6/metrics'", "import { WebSocket } from 'k6/websockets'"] : []), ...(calls ? ["import grpc from 'k6/net/grpc'"] : []), '',
    "const BASE = __ENV.BASE || 'http://localhost:3000'", 'const rate = planned => Math.max(1, Math.round(planned * Number(__ENV.SCALE || 1)))', '',
    'export const options = {', "  summaryTrendStats: ['avg', 'p(50)', 'p(95)', 'p(99)', 'max'],", '  scenarios: {', scenarios.join(',\n'), '  },',
    `  // ${goals.p95 || goals.p99 ? 'Your goals, and for the rest what' : 'What'} Pocket expects without the users' own network. A cross in the summary means slower.`, '  thresholds: {', limits.join(',\n'), '  }', '}', '',
    ...(calls ? ['// Put your .proto file beside this one.', 'const client = new grpc.Client()', "client.load(['.'], 'app.proto')", ''] : []),
    ...(posts ? [`const json = { headers: { 'Content-Type': 'application/json' } }`] : []),
    ...(bodies.some(line => line.includes('ask(1)')) ? [`/** ${Math.round(reads * 100)} of 100 requests read, the others write. */`, `const ask = page => (Math.random() < ${reads} ? ['GET', \`\${BASE}/api/items?page=\${page}\`] : ['POST', \`\${BASE}/api/items\`, JSON.stringify({ name: 'Load test' }), json])`, ''] : ['']),
    ...bodies
  ].join('\n')
}
