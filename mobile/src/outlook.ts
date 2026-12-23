/**
 * What the conditions around a stack do to it, what it still needs before real users arrive, and complete setups at
 * several providers. Everything is worked out with the same model as the rest. Pure functions, no UI.
 */
import { CITY_LOST_YEARS, REPAIR_HOURS, TARGET, atHome, autoSize, citiesOf, cost, costText, devices, dollars, downtime, effort, groups, uptime } from './analysis'
import { PRIVACY_LAWS, conditionById, countryName, inEu } from './data/environment'
import { HOSTS, away, closest, hostById, offers as hasCity, type Host } from './data/hosts'
import { WORLD, cityOf, countryOf } from './data/places'
import { nativeApp } from './data/planning'
import { audienceOf, conditionOf, evaluate, findHost, hostOf, isManaged, isServerless, lacksStandby, nodeName, placeOf, roleOf, runsSomewhere, shortName, solve, uncovered, valueOf, DEFAULT_TRAFFIC, type Result, type Stack, type StackNode } from './engine'
import { short, time } from './format'

export type State = 'good' | 'fair' | 'poor'
export interface Fix { label: string; stack?: Stack; part?: { kind: 'tech' | 'db' | 'proxy'; ref: string }; host?: true; open?: string }
/** `brief` fits on the canvas. */
export interface Effect { id: string; ref: string; name: string; brief: string; state: State; text: string; more?: string[]; fix?: Fix }

const servers = (stack: Stack, result: Result) => stack.nodes.filter(node => roleOf(node) === 'server' && result.nodes[node.id]?.arriving)
const listed = (items: string[]) => { const list = [...new Set(items)]; return list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0] ?? '' }
const names = (nodes: StackNode[]) => listed(nodes.map(shortName))
const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`
const without = (stack: Stack, id: string): Stack => ({ ...stack, nodes: stack.nodes.filter(node => node.id !== id) })
const busiest = (result: Pick<Result, 'nodes'>) => Math.max(0, ...Object.values(result.nodes).map(node => node.load))
const down = (stack: Stack, result: Result) => uptime(stack, result).minutesPerYear
const times = (value: number) => (value >= 10 ? short(Math.round(value)) : String(+value.toFixed(1)))
/** More copies and cores for this much traffic, and the traffic itself as it was. */
function sizedFor(stack: Stack, rps: number): { stack: Stack; stuck?: string } {
  const next = autoSize({ ...stack, scenario: { ...stack.scenario, rps } })
  return { stack: { ...next.stack, scenario: stack.scenario }, stuck: next.stuck }
}
const priceAtLoad = (stack: Stack, rps: number) => { const at: Stack = { ...stack, scenario: { ...stack.scenario, rps, servers: undefined } }; return cost(at, evaluate(at) as Result) }

type Work = (stack: Stack, result: Result, node: StackNode, value: number) => Omit<Effect, 'id' | 'ref' | 'name'>
const EFFECTS: Record<string, Work> = {
  sale(stack, result, _, value) {
    const rps = stack.scenario.rps * value
    const then = evaluate(stack, rps)
    const room = result.capacity / stack.scenario.rps
    const start = `${short(rps)} requests per second arrive then.`
    if (!then.overloaded && busiest(then) <= TARGET + 1e-6) return { brief: 'It fits', state: 'good', text: `${start} The stack takes that with room to spare, and a typical answer takes ${time(then.ms)}.` }
    const sized = sizedFor(stack, rps)
    const [a, b] = [priceAtLoad(stack, stack.scenario.rps), priceAtLoad(sized.stack, rps)]
    const price = a.known && b.high > a.high ? ` That costs ${costText(b)} instead of ${costText(a)}, for a month at that size.` : ''
    return {
      brief: then.overloaded ? `Full at ${times(room)}×` : 'Almost full', state: then.overloaded ? 'poor' : 'fair',
      text: `${start} ${then.overloaded ? `The stack is full at ${short(result.capacity)}, which is ${times(room)} times the busiest hour.` : `The stack still answers, in ${time(then.ms)} instead of ${time(result.ms)}, but nothing else may go wrong.`}${sized.stuck ? ` More machines do not help ${sized.stuck}, so give it less to do: a cache, a queue or a waiting room.` : price}`,
      more: ['Test with that much traffic a week before.', 'Put pages that are the same for everyone in a cache.', 'Let people wait in a line when it is full, instead of letting everything fail.'],
      fix: sized.stuck ? undefined : { label: 'Size for it', stack: sized.stack }
    }
  },
  growth(stack, result, _, value) {
    const each = Math.log(1 + value / 100)
    const [busy, full] = [TARGET, 1].map(part => Math.log((result.capacity * part) / stack.scenario.rps) / each)
    const year = (1 + value / 100) ** 12
    const told = `In a year you have ${times(year)} times the users.`
    if (!Number.isFinite(result.capacity)) return { brief: 'Grows along', state: 'good', text: `${told} The platform adds copies as you grow, and the bill grows with them.` }
    const sized = year < 1000 ? sizedFor(stack, stack.scenario.rps * year) : undefined
    const later = sized && !sized.stuck ? priceAtLoad(sized.stack, stack.scenario.rps * year) : undefined
    const when = (months: number) => (months < 1 ? 'less than a month' : months < 36 ? `about ${plural(Math.round(months), 'month')}` : `about ${Math.round(months / 12)} years`)
    return {
      brief: full <= 0 ? 'Full already' : busy <= 0 ? 'Busy already' : full < 24 ? `Full in ${Math.max(1, Math.round(full))} mo` : 'Years of room', state: busy >= 12 ? 'good' : busy >= 3 ? 'fair' : 'poor',
      text: `${full <= 0 ? 'The stack is full already.' : `The stack is ${busy > 0 ? `busy (70%) in ${when(busy)} and ` : ''}full in ${when(full)}.`} ${told}${later?.known ? ` Enough servers for them cost ${costText(later)} a month.` : ''}`,
      fix: busy < 12 && sized && !sized.stuck ? { label: 'Size for a year', stack: sized.stack } : undefined
    }
  },
  hours(stack, result, _, value) {
    const idle = 1 - (value * 5) / 168
    const peak = stack.scenario.traffic?.by === 'users' ? stack.scenario.traffic.peak : undefined
    const least = 24 / value
    const rented = groups(stack, result).filter(group => group.hardware && group.host && !['self', 'metal', 'custom', 'managed'].includes(group.host.kind))
    const saved = rented.reduce((sum, group) => sum + (group.low - (group.host!.fee ?? 0)) * idle, 0)
    const wrong = peak !== undefined && peak < least
    return {
      brief: `Idle ${Math.round(idle * 100)}% of the week`, state: wrong ? 'fair' : 'good',
      text: `Nobody uses it ${Math.round(idle * 100)}% of the week, so updates and backups disturb no one then.${saved >= 5 ? ` Servers that are switched off at those times can save up to ${dollars(saved)} a month, if the provider bills by the hour.` : ''}${wrong ? ` Everybody comes within ${value} hours, so the busiest time is at least ${times(least)} times the average. Yours is set to ${times(peak)}.` : ''}`,
      fix: wrong ? { label: 'Correct it', stack: withPeak(stack, Math.min(100, +(least * 1.5).toFixed(1))) } : undefined
    }
  },
  night(stack, result, node, value) {
    const [now, day] = [down(stack, result), down(without(stack, node.id), result)]
    const { single } = uptime(stack, result)
    return {
      brief: `${downtime(now)} down a year`, state: now <= 526 ? 'good' : now <= 5260 ? 'fair' : 'poor',
      text: `Half of all failures end with a restart. Most of the others start at night or at the weekend and last until someone looks, here ${plural(value, 'hour')} instead of about ${REPAIR_HOURS}. That makes about ${downtime(now)} a year instead of ${downtime(day)}.`,
      more: ['Let a monitor call your phone, not only send an e-mail.', 'Write down how to restart each part, so that anyone can.', 'Do not deploy on a Friday afternoon.'],
      fix: single.length ? { label: 'Add second copies', stack: harden(stack, result) } : undefined
    }
  },
  power: (stack, result, node, value) => outage(stack, result, node, value, 'without power', 'The provider’s data centre has batteries and generators, so a power cut where you are does not reach it. Your users’ own power is another matter.'),
  line: (stack, result, node, value) => outage(stack, result, node, value, 'without internet', 'Your servers stand in a data centre with several lines, so your own line does not matter to them.'),
  storm(stack, result, _, value) {
    const cities = citiesOf(stack, result).map(id => (id === 'home' ? 'your own place' : cityOf(id)))
    if (!stack.scenario.host) return { brief: 'No host yet', state: 'fair', text: 'Choose where it runs to see what one lost city takes with it.', fix: { label: 'Choose a host', host: true } }
    const where = cities.length ? cities.join(', ') : 'one city'
    return {
      brief: `Back in ${plural(value, 'hour')}`, state: value <= 4 ? 'good' : value <= 24 ? 'fair' : 'poor',
      text: `${cities.length > 1 ? `Your parts are in ${where} and need each other, so losing one city stops everything.` : `Everything is in ${where}.`} You are back after ${plural(value, 'hour')}, with what the last backup in another city holds. The uptime counts that once in ${CITY_LOST_YEARS} years.`,
      more: ['Keep a copy of the backups in another city, and with another account.', 'Keep the setup in code, so that you can build it again elsewhere.', 'Restore a backup once, on purpose, and write down how long it took.']
    }
  },
  attack(stack, result, _, value) {
    const rps = stack.scenario.rps * value
    const then = evaluate(stack, rps)
    const byId = new Map(stack.nodes.map(node => [node.id, node]))
    const doors = stack.edges.filter(edge => ['users', 'net', 'client'].includes(roleOf(byId.get(edge.from)!)) && runsSomewhere(byId.get(edge.to)!)).map(edge => byId.get(edge.to)!)
    const shielded = doors.length > 0 && doors.every(node => { const host = hostOf(stack, node); return host?.cdn || host?.at === 'edge' })
    const proxy = stack.nodes.find(node => node.kind === 'proxy')
    const limit: Record<string, string> = { nginx: 'limit_req', traefik: 'the RateLimit middleware', caddy: 'the rate_limit plugin', apache: 'mod_evasive' }
    const bill = servers(stack, result).filter(node => isServerless(stack, node))
    const start = `${short(rps)} requests per second arrive.`
    const more = [proxy ? `Limit how many requests one address may send, with ${limit[proxy.ref] ?? 'a rate limit'} in ${nodeName(proxy)}.` : 'Limit how many requests one address may send, in a proxy in front of your app.', 'Limit login attempts for each account, and offer two-step login.', 'Put a CDN with protection against floods in front, such as Cloudflare.', ...(bill.length ? [`Set a spending limit: ${hostOf(stack, bill[0])!.name} starts copies for the attacker too, and you pay for them.`] : [])]
    if (shielded) return { brief: 'Filtered in front', state: then.overloaded ? 'fair' : 'good', text: `${start} ${names(doors)} sits behind its provider’s own network, which stops the plain floods. Clever ones still look like users.`, more }
    return { brief: then.overloaded ? `Full at ${times(result.capacity / stack.scenario.rps)}×` : 'It holds', state: then.overloaded ? (proxy ? 'fair' : 'poor') : 'good', text: `${start} ${then.overloaded ? `The stack is full at ${short(result.capacity)}, so your real users get no answer either. More servers are not the way out; turning the bad requests away early is.` : 'The stack can answer all of them, but you would rather not.'}`, more, fix: then.overloaded && !proxy ? { label: 'Add Nginx', part: { kind: 'proxy', ref: 'nginx' } } : undefined }
  },
  data(stack, result, _, value) {
    const { payloadKb = 12, traffic } = stack.scenario
    const { actions, requests } = { ...DEFAULT_TRAFFIC, ...(traffic?.by === 'users' ? traffic : {}) }
    const month = (payloadKb * actions * requests * 30) / 1024
    const first = devices(stack, result).map(item => (item.kind === 'app' ? { name: item.name, mb: item.appMb, what: 'To install' } : { name: item.name, mb: (item.kb + 120 + payloadKb) / 1024, what: 'A first visit to' }))
    const money = (mb: number) => { const price = (mb / 1024) * value; return price < 0.01 ? 'less than a cent' : `$${price.toFixed(2)}` }
    const size = (mb: number) => (mb >= 1 ? `${+mb.toPrecision(2)} MB` : `${Math.round(mb * 1024)} KB`)
    return { brief: `${size(month)} a month each`, state: month <= 150 ? 'good' : month <= 600 ? 'fair' : 'poor', text: `Someone who uses it every day loads about ${size(month)} a month, which costs them ${money(month)}.${first.map(item => ` ${item.what} ${item.name} takes ${size(item.mb)}, ${money(item.mb)}.`).join('')}`, more: ['Send lists page by page, and only the fields the screen shows.', 'Compress answers, and send pictures as WebP or AVIF in the size they are shown.', 'Let the browser keep files, so that the second visit loads almost nothing.'] }
  },
  offline(stack) {
    const apps = stack.nodes.filter(node => roleOf(node) === 'client')
    const [native, web] = [apps.filter(node => nativeApp(node.ref)), apps.filter(node => !nativeApp(node.ref))]
    const more = ['Give each change an id made on the device, so that sending it twice does no harm.', 'Decide who wins when two people changed the same thing.', 'Show what has not been sent yet.']
    if (native.length) return { brief: '+10 days', state: 'good', text: `${names(native)} can keep its data in a database on the device and send it later. Count about 10 more days to build that well.`, more }
    if (web.length) return { brief: '+10 days', state: 'fair', text: `${names(web)} runs in the browser, so it needs a service worker and IndexedDB. Safari throws that data away after seven days without a visit, unless the app is on the home screen. Count about 10 more days.`, more }
    return { brief: 'No app for it', state: 'poor', text: 'Pages that the server draws need the server each time. Add a web or mobile app that keeps its data on the device.', more }
  },
  personal(stack) {
    const stores = stack.nodes.filter(node => roleOf(node) === 'store')
    const people = [...new Set(audienceOf(stack).map(([place]) => place))]
    const lands = [...new Set(people.map(countryOf).filter((land): land is string => !!land))]
    const kept = [...new Set(stores.map(node => countryOf(placeOf(stack, node))).filter((land): land is string => !!land))]
    const laws = lands.filter(land => PRIVACY_LAWS[land]).map(land => (land === 'United States' ? `The United States has ${PRIVACY_LAWS[land]}.` : `Your users are in ${countryName(land)}, where ${PRIVACY_LAWS[land]} applies.`))
    const abroad = kept.filter(land => lands.length && !lands.includes(land) && !(inEu(land) && lands.every(inEu)))
    return {
      brief: '+5 days', state: !people.length || !kept.length || abroad.length ? 'fair' : 'good',
      text: `${laws.length ? laws.join(' ') : people.includes(WORLD) ? 'With users everywhere, many laws apply at once. The GDPR is the strictest that most products meet.' : 'Say where your users are to see which law applies.'}${abroad.length ? ` The data is kept in ${abroad.map(countryName).join(' and ')}, so look up the rules for sending it abroad and name the country in your privacy notice.` : kept.length ? ` The data stays in ${kept.map(countryName).join(' and ')}.` : ''} Count about 5 more days. This is a pointer, not legal advice.`,
      more: ['Ask only for what you use, and delete it when you no longer do.', 'Encrypt the disks and the backups.', 'Let people see, correct and delete what you keep about them.', 'Keep a log of who opened which record.', `Know whom to tell after a leak.${lands.some(land => inEu(land) || land === 'Philippines' || land === 'United Kingdom') ? ' You have 72 hours.' : ''}`]
    }
  },
  payments(stack) {
    const stores = stack.nodes.filter(node => roleOf(node) === 'store')
    const safe = stores.filter(node => ['postgres', 'pgvector', 'timescaledb', 'mysql', 'mariadb', 'cockroachdb', 'supabase', 'neon', 'planetscale'].includes(node.ref))
    const twice = safe.some(node => node.copies > 1 || isManaged(stack, node))
    return {
      brief: '+6 days', state: safe.length && twice ? 'good' : safe.length ? 'fair' : 'poor',
      text: `${!safe.length ? 'Keep orders and payments in an SQL database with transactions, such as PostgreSQL. None is here yet.' : twice ? `${names(safe)} keeps an order and its payment together or not at all, and has a second copy.` : `${names(safe)} keeps an order and its payment together or not at all, but there is only one copy of it.`} Count about 6 more days.`,
      more: ['Use a payment provider’s own page, so that card numbers never reach your server.', 'Send a key with each payment, so that a second try does not charge twice.', 'Believe the provider’s signed message, not the page the customer comes back to.', 'Compare your list with the provider’s every day.'],
      fix: safe.length ? undefined : { label: 'Add PostgreSQL', part: { kind: 'db', ref: 'postgres' } }
    }
  },
  learning(stack, result, node, value) {
    const [now, before] = [effort(stack, result).weeks, effort(without(stack, node.id), result).weeks].map(weeks => Math.max(1, Math.round(weeks)))
    return { brief: `+${Math.round(value)}% time`, state: value <= 30 ? 'good' : value <= 60 ? 'fair' : 'poor', text: `The first version takes about ${plural(now, 'week')} instead of ${before}.`, more: ['Build one small feature from the screen to the database first.', 'Change one new thing at a time: a known language with a new database, or the other way round.'] }
  }
}
/** Power cuts and broken lines reach only what stands at home or in the office. */
function outage(stack: Stack, result: Result, node: StackNode, value: number, how: string, elsewhere: string): Omit<Effect, 'id' | 'ref' | 'name'> {
  const mine = atHome(stack, result)
  if (!mine.length) return stack.scenario.host || stack.nodes.some(item => item.host) ? { brief: 'Does not reach it', state: 'good', text: elsewhere } : { brief: 'No host yet', state: 'fair', text: 'Choose where it runs. Only a server at home or in the office feels this.', fix: { label: 'Choose a host', host: true } }
  const hours = uncovered(node)
  const minutes = Math.round(hours * 12 * 60)
  return { brief: hours ? `${downtime(minutes)} a year` : 'Covered', state: hours <= 0.05 ? 'good' : hours <= 0.75 ? 'fair' : 'poor', text: `${names(mine)} ${mine.length > 1 ? 'stand' : 'stands'} at home or in the office. ${plural(value, 'hour')} ${how} each month${node.cover ? `, ${node.cover}% of them covered,` : ''} ${hours ? `stop it for ${downtime(minutes)} a year.` : 'no longer stop it.'}` }
}
const withPeak = (stack: Stack, peak: number): Stack => { const traffic = { ...DEFAULT_TRAFFIC, ...stack.scenario.traffic, peak }; return { ...stack, scenario: { ...stack.scenario, traffic, rps: Math.max(1, Math.round((traffic.daily * traffic.actions * traffic.requests * peak) / 86400)) } } }

/** What each condition on the canvas means for this stack. */
export function effects(stack: Stack, result: Result): Effect[] {
  return stack.nodes.filter(node => node.kind === 'env' && EFFECTS[node.ref]).map(node => {
    const base = { id: node.id, ref: node.ref, name: nodeName(node) }
    if (!result.connected) return { ...base, brief: conditionById.get(node.ref)!.field ? `${times(valueOf(node))}${conditionById.get(node.ref)!.field!.unit === '×' ? '×' : ''}` : 'Noted', state: 'good', text: 'Link a backend to the users to see what this does.' }
    return { ...base, ...EFFECTS[node.ref](stack, result, node, valueOf(node)) }
  })
}

// ---------------------------------------------------------------- ready for production
export interface Check extends Omit<Effect, 'brief' | 'ref' | 'more'> {}
/** Two of everything that every answer needs, on two servers. */
export function harden(stack: Stack, result: Result): Stack {
  const single = new Set(uptime(stack, result).single.map(node => node.id))
  const nodes = stack.nodes.map(node => (single.has(node.id) && !['sqlite', 'pocketbase'].includes(node.ref) ? { ...node, copies: Math.max(2, node.copies) } : node))
  const main = nodes.some(node => single.has(node.id) && !findHost(stack, node.host))
  return { ...stack, nodes, scenario: { ...stack.scenario, ...(main && stack.scenario.host ? { servers: Math.max(2, stack.scenario.servers ?? 1) } : {}) } }
}
/** Hosts that run this database for you, those of the same provider first. */
export function managedFor(ref: string, by?: string): Host[] {
  const list = HOSTS.filter(host => host.runs?.includes(ref))
  const BIG = ['aws', 'google', 'azure', 'digitalocean']
  return [...list.filter(host => host.by === by), ...list.filter(host => host.by !== by && !BIG.includes(host.by ?? '')), ...list.filter(host => host.by !== by && BIG.includes(host.by ?? ''))]
}
export function readiness(stack: Stack, result: Result): Check[] {
  const list: Check[] = []
  const add = (id: string, name: string, state: State, text: string, fix?: Fix) => list.push({ id, name, state, text, fix })
  const host = findHost(stack, stack.scenario.host)
  if (!host) add('host', 'It has a place to run', 'poor', 'No host is chosen yet.', { label: 'Choose a host', host: true })
  const load = busiest(result)
  const sized = load > TARGET ? sizedFor(stack, stack.scenario.rps) : undefined
  add('room', 'Room at the busiest time', load <= TARGET + 1e-6 ? 'good' : load < 1 ? 'fair' : 'poor', load <= TARGET + 1e-6 ? `The busiest part is at ${Math.round(load * 100)}%.` : `The busiest part is at ${Math.round(load * 100)}%. ${sized?.stuck ? `More machines do not help ${sized.stuck}.` : 'Keep it under 70%.'}`, sized && !sized.stuck ? { label: 'Auto-size', stack: sized.stack } : undefined)
  const { single } = uptime(stack, result)
  const files = single.filter(node => ['sqlite', 'pocketbase'].includes(node.ref))
  const others = single.filter(node => !files.includes(node))
  add('copies', 'One failure does not stop it', single.length ? 'poor' : 'good', single.length ? `${others.length ? `${names(others)} ${others.length > 1 ? 'have' : 'has'} no second copy on a second server.` : ''}${files.length ? ` ${names(files)} keeps its data in one file, so it cannot have one.` : ''}`.trim() : 'Everything on the way has a second copy, or a provider that takes care of it.', others.length ? { label: 'Add copies', stack: harden(stack, result) } : undefined)
  const stores = stack.nodes.filter(node => roleOf(node) === 'store' && result.nodes[node.id]?.arriving)
  const alone = stores.filter(node => !isManaged(stack, node))
  if (stores.length) {
    const offer = alone.map(node => managedFor(node.ref, host?.by)[0]).find(Boolean)
    const move = offer && alone.filter(node => offer.runs!.includes(node.ref))
    const lone = stores.filter(node => lacksStandby(stack, node))
    if (!alone.length && lone.length) add('data', 'The data is safe', 'fair', `The provider keeps backups. ${names(lone)} ${lone.length > 1 ? 'have' : 'has'} no standby yet that takes over when it fails.`, { label: 'Add a standby', stack: { ...stack, nodes: stack.nodes.map(node => (lone.includes(node) ? { ...node, copies: 2 } : node)) } })
    else add('data', 'The data is safe', !alone.length ? 'good' : alone.some(node => node.copies === 1) ? 'poor' : 'fair', !alone.length ? 'The provider keeps backups and a standby.' : `You run ${names(alone)} yourself, so backups are your job. Keep one in another city, and restore it once to be sure.`, offer && move ? { label: `Use ${offer.name}`, stack: { ...stack, nodes: stack.nodes.map(node => (move.includes(node) ? { ...node, copies: offer.pair ? Math.max(2, node.copies) : node.copies, host: offer.id, place: closest(offer, stack.scenario.place ? [[stack.scenario.place, 1]] : audienceOf(stack)) } : node)) } } : undefined)
  }
  if (host) add('promise', 'The provider promises uptime', host.sla && host.sla >= 99.9 ? 'good' : 'fair', host.sla ? `${host.name} promises ${host.sla}%${host.slaFor ? ` ${host.slaFor}` : ''}, and gives money back when it is less.` : host.home ? 'It stands at your own place, so nobody promises anything. Count power cuts and your internet line.' : `No promise is listed for ${host.name}. Ask before you rely on it.`)
  const users = audienceOf(stack)
  const { place } = stack.scenario
  if (host && host.at !== 'edge') {
    const start = stack.nodes.find(node => node.kind === 'users')
    if (!users.length || !place) add('near', 'Close to the users', 'fair', !place ? 'Choose the city it runs in.' : 'Say where your users are.', !place ? { label: 'Choose it', host: true } : start && { label: 'Set it', open: start.id })
    else { const ms = away(users, place); add('near', 'Close to the users', ms <= 80 ? 'good' : ms <= 160 ? 'fair' : 'poor', ms < 1 ? 'It runs in the same city as your users.' : `${cityOf(place)} is ${Math.round(ms)} ms away, there and back.`, ms > 80 ? { label: 'Choose a city', host: true } : undefined) }
  }
  const watched = stack.nodes.some(node => node.ref === 'otel-lgtm')
  add('watch', 'You notice first', watched ? 'good' : 'fair', watched ? 'Grafana shows when something is slow or down.' : 'Nothing watches it yet, so your users will tell you.', watched ? undefined : { label: 'Add Grafana', part: { kind: 'db', ref: 'otel-lgtm' } })
  const door = stack.nodes.some(node => node.kind === 'proxy') || servers(stack, result).every(node => hostOf(stack, node)?.balances)
  add('door', 'A safe front door', door ? 'good' : 'fair', door ? 'Something in front handles HTTPS and shares the traffic between copies.' : 'Your app faces the internet directly. A proxy adds HTTPS and shares the traffic between copies.', door ? undefined : { label: 'Add Caddy', part: { kind: 'proxy', ref: 'caddy' } })
  const sale = conditionOf(stack, 'sale')
  if (sale) { const effect = effects(stack, result).find(item => item.id === sale.id)!; add('sale', nodeName(sale), effect.state, effect.text, effect.fix) }
  return list
}

/** Complete setups: apps on one host, each database where someone else runs it, two of whatever is left. */
export interface Setup { id: string; name: string; about: string; app: string; /** For parts that need a server of their own. */ server: string }
export const SETUPS: Setup[] = [
  { id: 'hetzner', name: 'Hetzner', about: 'Two of your own servers. The cheapest, and the most work.', app: 'hetzner', server: 'hetzner' },
  { id: 'digitalocean', name: 'DigitalOcean', about: 'App Platform and managed databases. The least to learn.', app: 'do-apps', server: 'digitalocean' },
  { id: 'google', name: 'Google Cloud', about: 'Cloud Run and managed databases. It grows and shrinks by itself.', app: 'gcp-run', server: 'gcp-gce' },
  { id: 'aws', name: 'AWS', about: 'ECS and managed databases in two zones. The largest choice.', app: 'aws-ecs', server: 'aws-ec2' },
  { id: 'azure', name: 'Azure', about: 'Container Apps and managed databases. At home with .NET and Microsoft accounts.', app: 'azure-container-apps', server: 'azure-vm' }
]
export function setUp(stack: Stack, setup: Setup): Stack {
  const app = hostById.get(setup.app)!
  const people = audienceOf(stack)
  const place = !people.length && hasCity(app, stack.scenario.place) ? stack.scenario.place : closest(app, people)
  const beside = (host: Host) => closest(host, place ? [[place, 1]] : people)
  const nodes = stack.nodes.map((node): StackNode => {
    if (!runsSomewhere(node) || isCatalogManaged(node)) return node.kind === 'tech' ? { ...node, host: undefined, place: undefined } : node
    const role = roleOf(node)
    const plain = { ...node, host: undefined, place: undefined }
    const file = ['sqlite', 'pocketbase'].includes(node.ref)
    // Hetzner has no databases of its own to rent, so two copies of yours it is.
    const offer = role === 'server' || role === 'job' || role === 'proxy' || setup.id === 'hetzner' ? undefined : managedFor(node.ref, app.by)[0]
    if (offer) return { ...plain, copies: offer.pair ? Math.max(2, node.copies) : node.copies, host: offer.id, place: beside(offer) }
    const twice = file ? node.copies : Math.max(2, node.copies)
    if (role === 'server' || role === 'job' || role === 'proxy' || setup.app === setup.server) return { ...plain, copies: app.kind === 'serverless' && role !== 'proxy' ? node.copies : role === 'tool' ? node.copies : twice }
    const server = hostById.get(setup.server)!
    return { ...plain, copies: role === 'tool' ? node.copies : twice, host: server.id, place: beside(server) }
  })
  return { ...stack, nodes, scenario: { ...stack.scenario, host: app.id, place, hardware: undefined, servers: app.kind === 'serverless' ? undefined : 2, distance: stack.scenario.distance === 'regions' ? undefined : stack.scenario.distance } }
}
const isCatalogManaged = (node: StackNode) => node.kind === 'db' && ['supabase', 'firebase', 'convex', 'planetscale', 'neon', 'turso', 'upstash'].includes(node.ref)
export interface Offer { setup: Setup; stack: Stack; cost: string; down: string; ms: number; city: string; /** Work to keep it running, out of 10. */ upkeep: number; /** What runs somewhere else, by host. */ rest: string }
const elsewhere = (stack: Stack) => { const map = new Map<string, StackNode[]>(); for (const node of stack.nodes) if (node.host) map.set(node.host, [...(map.get(node.host) ?? []), node]); return [...map].map(([id, nodes]) => `${listed(nodes.map(shortName))} on ${findHost(stack, id)?.name}`).join('; ') }
/** Every setup with its price, uptime and speed for this stack, cheapest first. */
export function offers(stack: Stack): Offer[] {
  return SETUPS.map(setup => { const next = setUp(stack, setup); const result = solve(next); const price = cost(next, result); return { setup, stack: next, cost: costText(price), low: price.low + price.high, down: downtime(uptime(next, result).minutesPerYear), ms: result.ms, city: cityOf(next.scenario.place), upkeep: effort(next, result).upkeep, rest: elsewhere(next) } }).sort((a, b) => a.low - b.low)
}
