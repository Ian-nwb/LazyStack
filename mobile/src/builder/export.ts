import { cost, costText, downtime, effort, groups, uptime, working } from '../analysis'
import { DEVICES } from '../data/environment'
import { WORLD, cityOf, countryOf } from '../data/places'
import { deviceOf, findHost, hostOf, isServerless, netTime, nodeName, placeOf, roleOf, type Result, type Stack, type StackNode } from '../engine'
import { short, time } from '../format'
import { effects } from '../outlook'
import { NODE_H, NODE_W, toSettings } from './store'

const cell = (text: string) => text.replace(/\|/g, '\\|')
const real = (node: StackNode) => !['users', 'net', 'env'].includes(node.kind)
const where = (stack: Stack, node: StackNode) => [hostOf(stack, node)?.name, cityOf(placeOf(stack, node))].filter(Boolean).join(', ')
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
    ...(result.connected ? [`| Can carry | ${short(result.capacity)} requests per second |`, `| Response time | ${time(result.ms)} typical, ${time(result.p95)} for the slowest 5%, ${time(result.p99)} for the slowest 1% |`] : []),
    ...(price.known ? [`| Cost | ${costText(price)} a month |`] : []),
    ...(result.connected ? [`| Uptime | ${(up.share * 100).toFixed(2)}%, about ${downtime(up.minutesPerYear)} down a year |`] : []),
    `| Time to build | about ${Math.max(1, Math.round(work.weeks))} weeks |`, '',
    '## Users', '', '| Group | Where | Requests/s | Device | Network |', '|---|---|---|---|---|',
    ...people.map(node => { const country = countryOf(node.place); const device = deviceOf(node); return `| ${cell(nodeName(node))} | ${node.place === WORLD ? 'all over the world' : country ? `${cityOf(node.place)}, ${country}` : ''} | ${short(result.nodes[node.id]?.arriving ?? 0)} | ${device ? DEVICES[device].label : ''} | ${overNet(node)} |` }), '',
    '## Parts', '', '| Part | Runs on | Copies | Cores each | Busy |', '|---|---|---|---|---|',
    ...parts.map(node => { const client = roleOf(node) === 'client'; const free = isServerless(stack, node); return `| ${cell(nodeName(node))} | ${client ? 'the user’s device' : cell(where(stack, node) || 'not chosen')} | ${client ? '' : free ? 'automatic' : node.copies} | ${client || free ? '' : node.cores} | ${!client && !free && Number.isFinite(result.nodes[node.id]?.load) ? `${Math.round(result.nodes[node.id].load * 100)}%` : ''} |` }), '',
    '## Links', '', ...stack.edges.map(edge => `- ${names.get(edge.from)} to ${names.get(edge.to)}`), '',
    '## Servers', '', ...groups(stack, result).filter(group => group.host).map(group => `- ${group.host!.name}${group.place ? ` in ${cityOf(group.place)}` : ''}: ${group.hardware ? `${group.servers} × ${group.hardware.cores} cores and ${group.hardware.ramGb} GB` : 'scales by itself'}`), '',
    ...(around.length ? ['## What to expect', '', ...around.map(item => `- **${item.name}**: ${item.text}`), ''] : []),
    ...(result.connected ? ['## How it is worked out', '', ...working(stack, result).map(step => `- **${step.name}**: ${step.how} = ${step.value}`), ''] : []),
    'These are estimates from LazyStack Pocket. Test before you rely on them.', ''
  ].join('\n')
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
  const boxes = stack.nodes.map(node => {
    const { x, y } = at.get(node.id)!
    const role = roleOf(node)
    const sub = role === 'users' ? [node.place === WORLD ? 'worldwide' : cityOf(node.place), `${short(result.nodes[node.id]?.arriving ?? 0)} requests/s`].filter(Boolean).join(', ') : role === 'net' ? `adds ${time(netTime(node).mean)}` : role === 'env' ? briefs.get(node.id) ?? '' : role === 'client' ? 'on the user’s device' : [findHost(stack, node.host) ? where(stack, node) : hostOf(stack, node)?.name, isServerless(stack, node) ? '' : node.copies > 1 ? `×${node.copies}` : ''].filter(Boolean).join(', ') || (result.nodes[node.id]?.arriving ? `${short(result.nodes[node.id].arriving)}/s` : '')
    return `<g><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="10" fill="#fff" stroke="#a1a1aa"${role === 'env' ? ' stroke-dasharray="4 3"' : ''}/><text x="${x}" y="${sub ? y - 3 : y + 5}" text-anchor="middle" font-size="14" font-weight="600" fill="#18181b">${escape(cut(nodeName(node), 21))}</text>${sub ? `<text x="${x}" y="${y + 15}" text-anchor="middle" font-size="11.5" fill="#52525b">${escape(cut(sub, 27))}</text>` : ''}</g>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width.toFixed(0)} ${height.toFixed(0)}" width="${width.toFixed(0)}" height="${height.toFixed(0)}" font-family="system-ui, sans-serif"><defs><marker id="a" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 8 4 0 8z" fill="#71717a"/></marker></defs><rect width="100%" height="100%" fill="#fafafa"/>${lines.join('')}${boxes.join('')}</svg>\n`
}
