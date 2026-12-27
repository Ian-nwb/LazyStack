/**
 * What surrounds a stack and is not technology: who uses it, on what connection, and under what conditions. Each item can
 * be added to the canvas like any other part and changes the estimate. The figures are typical values, not measurements.
 */
export type Icon = 'users' | 'phone' | 'office' | 'school' | 'field' | 'globe' | 'plug' | 'sensor' | 'bot' | 'admin' | 'cable' | 'wifi' | 'crowd' | 'signal' | 'weak' | 'satellite' | 'mix' | 'sale' | 'growth' | 'clock' | 'moon' | 'power' | 'line' | 'attack' | 'coin' | 'offline' | 'lock' | 'card' | 'learn' | 'storm'

// ---------------------------------------------------------------- people
export type DeviceId = 'newphone' | 'phone' | 'budget' | 'laptop' | 'oldpc' | 'machine'
/** `cpu` is the time to run 1 KB of JavaScript, in ms. A machine has no screen to draw. */
export const DEVICES: Record<DeviceId, { label: string; cpu: number }> = {
  newphone: { label: 'New phone', cpu: 0.5 }, phone: { label: 'Mid-range phone', cpu: 1 }, budget: { label: 'Budget phone', cpu: 2 }, laptop: { label: 'Laptop', cpu: 0.5 }, oldpc: { label: 'Old computer', cpu: 1.2 }, machine: { label: 'A machine, not a person', cpu: 0 }
}
/** `short` is for the canvas, where the usual name has no room. */
export interface Group { id: string; name: string; short?: string; about: string; icon: Icon; device?: DeviceId; /** Share next to the main group, which has 1. */ share: number; /** Where they usually are, when that is not where the rest is. */ place?: string }
export const GROUPS: Group[] = [
  { id: 'customers', name: 'Customers on phones', short: 'Customers', about: 'Most people today. Their phone and signal decide how fast it feels.', icon: 'phone', device: 'phone', share: 1 },
  { id: 'staff', name: 'Office staff', about: 'Few people who use it all day, on good computers.', icon: 'office', device: 'laptop', share: 0.5 },
  { id: 'students', name: 'Students', about: 'Many at the same moment, on older devices and shared Wi-Fi.', icon: 'school', device: 'budget', share: 1 },
  { id: 'field', name: 'Field workers', about: 'Riders, technicians and nurses, often with a poor signal.', icon: 'field', device: 'budget', share: 0.5 },
  { id: 'abroad', name: 'Users abroad', about: 'The same product, a long way from your server.', icon: 'globe', device: 'phone', share: 0.5, place: 'world' },
  { id: 'partners', name: 'Other systems', about: 'Partners that call your API by themselves.', icon: 'plug', device: 'machine', share: 0.5 },
  { id: 'sensors', name: 'Sensors and devices', short: 'Sensors', about: 'They send small messages day and night.', icon: 'sensor', device: 'machine', share: 1 },
  { id: 'bots', name: 'Search engines and bots', short: 'Bots', about: 'Often a tenth or more of all requests. They read and never buy.', icon: 'bot', device: 'machine', share: 0.2, place: 'ashburn' },
  { id: 'admins', name: 'Admins', about: 'A handful of people behind the heaviest pages.', icon: 'admin', device: 'laptop', share: 0.1 }
]
export const groupById = new Map(GROUPS.map(group => [group.id, group]))
export const MAX_GROUPS = 8

// ---------------------------------------------------------------- connections
/** `rtt` in ms from the device into the internet, without the way to your server. `jitter` is how much it varies. */
export interface Net { id: string; name: string; short?: string; about: string; icon: Icon; rtt: number; mbps: number; jitter: number; device: DeviceId }
export const NETS: Net[] = [
  { id: 'fibre', name: 'Fibre or cable', short: 'Fibre', about: 'A wired line at home or at work.', icon: 'cable', rtt: 12, mbps: 200, jitter: 0.15, device: 'laptop' },
  { id: 'lan', name: 'Office network', about: 'Your server and your users are in the same building.', icon: 'office', rtt: 3, mbps: 500, jitter: 0.1, device: 'laptop' },
  { id: 'wifi', name: 'Wi-Fi', about: 'At home or at work, with a normal line behind it.', icon: 'wifi', rtt: 25, mbps: 50, jitter: 0.3, device: 'laptop' },
  { id: '5g', name: '5G', about: 'A good mobile signal in a city.', icon: 'signal', rtt: 35, mbps: 80, jitter: 0.4, device: 'phone' },
  { id: '4g', name: '4G', about: 'What most phones have most of the time.', icon: 'signal', rtt: 60, mbps: 9, jitter: 0.5, device: 'phone' },
  { id: '3g', name: 'Slow 3G', about: 'Older networks, or 4G that is full.', icon: 'signal', rtt: 300, mbps: 1.6, jitter: 0.6, device: 'budget' },
  { id: 'public', name: 'Crowded Wi-Fi', about: 'A café, a school or a mall: many people on one line.', icon: 'crowd', rtt: 80, mbps: 4, jitter: 0.8, device: 'phone' },
  { id: 'weak', name: 'Weak or moving signal', short: 'Weak signal', about: 'On the road, in a basement or far from a tower.', icon: 'weak', rtt: 180, mbps: 1.5, jitter: 1, device: 'phone' },
  { id: 'satellite', name: 'Satellite', about: 'Low satellites such as Starlink, far from any cable.', icon: 'satellite', rtt: 40, mbps: 100, jitter: 0.4, device: 'laptop' },
  { id: 'mix', name: 'Mixed networks', short: 'Mixed', about: 'Some of each. You set how much.', icon: 'mix', rtt: 0, mbps: 0, jitter: 0, device: 'phone' }
]
export const netById = new Map(NETS.map(net => [net.id, net]))
/** Percent of the users on each network, until you set your own. */
export const DEFAULT_MIX: Record<string, number> = { wifi: 45, '4g': 40, '5g': 15 }
/** A mix as its parts, each with its share from 0 to 1. Any other network is one part. */
export function netParts(id: string, mix?: Record<string, number>): Array<[Net, number]> {
  if (id !== 'mix') { const net = netById.get(id); return net ? [[net, 1]] : [] }
  const list = Object.entries(mix ?? DEFAULT_MIX).filter(([key, part]) => part > 0 && key !== 'mix' && netById.has(key))
  const total = list.reduce((sum, [, part]) => sum + part, 0)
  return total ? list.map(([key, part]) => [netById.get(key)!, part / total]) : netParts('mix', DEFAULT_MIX)
}

// ---------------------------------------------------------------- conditions
export interface Field { label: string; hint: string; unit: string; min: number; max: number; value: number }
export interface Condition {
  id: string; name: string; short?: string; about: string; icon: Icon
  field?: Field
  /** Percent of it that something else takes over, such as a generator. */
  cover?: { label: string; hint: string }
  /** Extra working days to build for it. */
  days?: number
}
export const CONDITIONS: Condition[] = [
  { id: 'sale', name: 'Sale day or launch', short: 'Sale day', about: 'Payday sales, enrolment, a mention on TV: many times the normal traffic for a few hours.', icon: 'sale', field: { label: 'Times the busiest hour', hint: '3 to 10 is common.', unit: '×', min: 1, max: 1000, value: 5 } },
  { id: 'growth', name: 'Growing every month', short: 'Growth', about: 'More users each month, until something fills up.', icon: 'growth', field: { label: 'More users each month', hint: '5 to 10% is good for a young product.', unit: '%', min: 0.5, max: 200, value: 10 } },
  { id: 'hours', name: 'Office hours only', short: 'Office hours', about: 'Nobody is there at night or at the weekend, and everybody arrives at nine.', icon: 'clock', field: { label: 'Hours open each working day', hint: 'Five days a week.', unit: 'h', min: 1, max: 24, value: 9 } },
  { id: 'night', name: 'Nobody on call', short: 'No one on call', about: 'What breaks at night stays broken until someone wakes up.', icon: 'moon', field: { label: 'Hours until someone looks', hint: 'At night or at the weekend.', unit: 'h', min: 1, max: 72, value: 8 } },
  { id: 'power', name: 'Power cuts', about: 'Brownouts and storms. They reach every machine that stands at home or in the office.', icon: 'power', field: { label: 'Hours without power each month', hint: 'Count the planned ones too.', unit: 'h', min: 0.5, max: 300, value: 4 }, cover: { label: 'Covered by a battery or generator', hint: 'A small UPS lasts 10 to 30 minutes.' } },
  { id: 'line', name: 'One internet line', short: 'One line', about: 'When the line is down, nobody reaches a server that stands behind it.', icon: 'line', field: { label: 'Hours it is down each month', hint: 'Look at your last few months.', unit: 'h', min: 0.5, max: 300, value: 3 }, cover: { label: 'Covered by a second line', hint: 'Such as mobile data from another company.' } },
  { id: 'storm', name: 'One location can fail', short: 'A lost city', about: 'A flood, a fire or a provider with a bad day takes everything in one city.', icon: 'storm', field: { label: 'Hours to start again elsewhere', hint: 'From your backups. Try it once to know.', unit: 'h', min: 0.5, max: 720, value: 24 } },
  { id: 'attack', name: 'Attacks and abuse', short: 'Attacks', about: 'Floods of requests, stolen passwords tried one by one, scrapers.', icon: 'attack', field: { label: 'Times your normal traffic', hint: 'Even a small attack is 10 to 50 times.', unit: '×', min: 2, max: 10000, value: 20 } },
  { id: 'data', name: 'Users pay for data', short: 'Paid data', about: 'Prepaid users count megabytes, and leave a page that eats them.', icon: 'coin', field: { label: 'Price of 1 GB', hint: 'In dollars.', unit: '$', min: 0.01, max: 50, value: 1 } },
  { id: 'offline', name: 'Must work offline', short: 'Offline use', about: 'In the field, on a plane or during an outage, people go on working and sync later.', icon: 'offline', days: 10 },
  { id: 'personal', name: 'Personal data', about: 'Names, addresses, health or school records. The law has something to say about these.', icon: 'lock', days: 5 },
  { id: 'payments', name: 'Takes payments', about: 'Money must never be lost or taken twice.', icon: 'card', days: 6 },
  { id: 'learning', name: 'New to this stack', short: 'New tools', about: 'The team has not built with these tools before.', icon: 'learn', field: { label: 'Slower at first', hint: 'A third is common for the first project.', unit: '%', min: 5, max: 300, value: 30 } }
]
export const conditionById = new Map(CONDITIONS.map(item => [item.id, item]))

/** The main privacy law of each country, as it reads after "where". Not legal advice, only the name to look up. */
const EU = 'the GDPR'
export const PRIVACY_LAWS: Record<string, string> = {
  Philippines: 'the Data Privacy Act of 2012', Singapore: 'the Personal Data Protection Act of 2012', Malaysia: 'the Personal Data Protection Act of 2010', Indonesia: 'the Personal Data Protection Law of 2022', Thailand: 'the Personal Data Protection Act of 2019', Vietnam: 'the Personal Data Protection Law of 2025',
  'Hong Kong': 'the Personal Data (Privacy) Ordinance', Taiwan: 'the Personal Data Protection Act', Japan: 'the Act on the Protection of Personal Information', 'South Korea': 'the Personal Information Protection Act', China: 'the Personal Information Protection Law of 2021', India: 'the Digital Personal Data Protection Act of 2023', 'Sri Lanka': 'the Personal Data Protection Act of 2022',
  Australia: 'the Privacy Act of 1988', 'New Zealand': 'the Privacy Act of 2020', 'United Kingdom': 'the UK GDPR', Switzerland: 'the Federal Act on Data Protection', 'United States': 'no single federal law, but state laws such as California’s CCPA', Canada: 'PIPEDA', Mexico: 'the federal law on personal data held by private parties', Brazil: 'the LGPD', Argentina: 'the Personal Data Protection Law 25.326', Chile: 'Law 21.719 on personal data', Colombia: 'Law 1581 of 2012', Peru: 'the Personal Data Protection Law 29733',
  'United Arab Emirates': 'Federal Decree-Law 45 of 2021', 'Saudi Arabia': 'the Personal Data Protection Law', Qatar: 'Law 13 of 2016 on personal data', Bahrain: 'the Personal Data Protection Law of 2018', Israel: 'the Protection of Privacy Law', Turkey: 'the Personal Data Protection Law 6698', Egypt: 'the Personal Data Protection Law of 2020', 'South Africa': 'POPIA', Nigeria: 'the Data Protection Act of 2023', Kenya: 'the Data Protection Act of 2019', Ukraine: 'the Law on Personal Data Protection',
  ...Object.fromEntries('Germany France Spain Romania Portugal Poland Netherlands Italy Ireland Greece Finland Denmark Sweden Czechia Belgium Austria Norway'.split(' ').map(country => [country, EU]))
}
export const inEu = (country: string | undefined) => PRIVACY_LAWS[country ?? ''] === EU
/** "the" where English wants it. */
export const countryName = (country: string) => (/^(Philippines|United|Netherlands)/.test(country) ? `the ${country}` : country)
