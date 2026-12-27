/** The library as numbered entries: what each is like in numbers, how it ranks, and what it is related to. Pure functions, no UI. */
import { DB_KIND, ENTRIES, type Entry } from './catalog'
import { DATABASE_NOTES } from '../../src/planner/data/databases'
import { STORIES, type Story } from './data/dex'
import { effortOf, nativeApp, pageWeight, serviceOf } from '../../src/planner/data/planning'
import releases from './data/releases.json'
import { BENCH, dbById, proxyById, roleOf, runtimeOf, techById, techSpeed, type Basis } from '../../src/planner/engine'
import { short } from '../../src/planner/format'

/** `of` says what the version belongs to when that is not the entry itself, such as Kotlin. */
export interface Release { v: string; at: string; licence?: string; of?: string }
export const releaseOf = (id: string): Release | undefined => (releases as Record<string, Release>)[id]
export const storyOf = (id: string): Story | undefined => STORIES[id]
/** The year this data was collected, so an entry does not grow older by itself. */
export const DEX_YEAR = 2026

/** Frameworks first, then databases and proxies, in the order of the catalog. */
export const NUMBERED: Entry[] = ENTRIES.filter(entry => entry.kind === 'tech' || entry.kind === 'db' || entry.kind === 'proxy')
const place = new Map(NUMBERED.map((entry, i) => [entry.id, i]))
export const entryOf = (id: string): Entry | undefined => NUMBERED[place.get(id) ?? -1]
export const numberOf = (id: string) => `No. ${String((place.get(id) ?? -1) + 1).padStart(3, '0')}`
/** The entries before and after, in a circle. */
export function turn(id: string): [Entry, Entry] { const i = place.get(id) ?? 0; const { length } = NUMBERED; return [NUMBERED[(i + length - 1) % length], NUMBERED[(i + 1) % length]] }

/** What it grew out of, and what grew out of it. */
export function family(id: string): { from: Entry[]; to: Entry[] } {
  const known = (list: string[]) => list.map(entryOf).filter((entry): entry is Entry => !!entry)
  return { from: known(STORIES[id]?.from ?? []), to: known(Object.keys(STORIES).filter(other => STORIES[other].from.includes(id))).sort((a, b) => STORIES[a.id].since - STORIES[b.id].since) }
}

/** `value` runs from 0 to 100, and more is better. */
export interface Stat { name: string; value: number; text: string; basis: Basis }
/** Equal steps for equal factors, because these numbers differ a hundredfold. */
const scale = (value: number, worst: number, best: number) => Math.round(Math.min(100, Math.max(4, (Math.log(value / worst) / Math.log(best / worst)) * 100)))
export const age = (id: string) => DEX_YEAR - (STORIES[id]?.since ?? DEX_YEAR)
const years = (id: string): Stat => { const old = age(id); return { name: 'Experience', value: Math.min(100, 4 + old * 4), text: old < 1 ? 'new this year' : `${old} year${old === 1 ? '' : 's'}`, basis: 'published' } }
const time = (ms: number) => (ms >= 1000 ? `${+(ms / 1000).toPrecision(2)} s` : `${ms} ms`)

export function stats(id: string): Stat[] {
  if (techById.has(id)) {
    const role = roleOf({ kind: 'tech', ref: id })
    const { mb, coldMs, code, dx } = effortOf(id)
    const writing: Stat[] = [{ name: 'Comfort', value: dx * 10, text: `${dx} of 10`, basis: 'assumed' }, { name: 'Little code', value: scale(code, 3, 0.7), text: code === 1 ? 'like TypeScript' : `${code} × TypeScript`, basis: 'assumed' }, years(id)]
    if (role === 'client') {
      const app = nativeApp(id)
      if (app) return [{ name: 'Small app', value: scale(app.appMb, 60, 8), text: `about ${app.appMb} MB`, basis: 'assumed' }, { name: 'Quick launch', value: scale(app.launchMs, 1500, 250), text: `about ${time(app.launchMs)}`, basis: 'assumed' }, ...writing]
      const page = pageWeight(id, techById.get(id)!.role === 'fullstack')
      return [{ name: 'Small download', value: scale(page.kb, 2500, 2), text: `about ${page.kb} KB`, basis: 'assumed' }, { name: 'Quick to draw', value: scale(page.drawMs, 600, 20), text: `about ${page.drawMs} ms`, basis: 'assumed' }, ...writing]
    }
    const speed = role === 'server' ? techSpeed(id) : undefined
    return [
      ...(speed ? [{ name: 'Speed', value: scale(speed.perCore, 200, 50000), text: `${short(speed.perCore)}/s per core`, basis: speed.basis }] : []),
      { name: 'Low memory', value: scale(mb, 700, 4), text: `about ${mb} MB`, basis: 'assumed' }, { name: 'Quick start', value: scale(coldMs, 6000, 2), text: `about ${time(coldMs)}`, basis: 'assumed' }, ...writing
    ]
  }
  const note = DATABASE_NOTES[id] ?? proxyById.get(id)
  const { mb, days, high, low, managed } = serviceOf(id)
  const cap = note?.cap
  const per = cap?.per === 'core' ? ' per core' : ''
  return [
    ...(cap ? [{ name: proxyById.has(id) ? 'Speed' : 'Reads', value: scale(cap.r, 500, 500000), text: `${short(cap.r)}/s${per}`, basis: cap.basis }] : []),
    ...(cap && !proxyById.has(id) ? [{ name: 'Writes', value: scale(cap.w, 200, 500000), text: `${short(cap.w)}/s${per}`, basis: cap.basis }] : []),
    managed ? { name: 'Low price', value: scale(Math.max(1, high), 200, 5), text: `$${low} to $${high} a month`, basis: 'assumed' as const } : { name: 'Low memory', value: scale(mb, 8000, 5), text: `about ${mb >= 1000 ? `${+(mb / 1000).toPrecision(2)} GB` : `${mb} MB`}`, basis: 'assumed' as const },
    { name: 'Quick to set up', value: scale(days, 2, 0.1), text: days < 0.5 ? 'within hours' : days <= 1 ? 'within a day' : `about ${days} days`, basis: 'assumed' }, years(id)
  ]
}

const measured = Object.keys(BENCH).sort((a, b) => BENCH[b].json - BENCH[a].json)
export interface Rank { at: number; of: number; language: string; atLanguage: number; ofLanguage: number; faster?: Entry; slower?: Entry }
/** Where it stands among everything TechEmpower measured, for a small JSON answer. */
export function rank(id: string): Rank | undefined {
  const i = measured.indexOf(id)
  if (i < 0) return undefined
  const { language } = techById.get(id)!
  const same = measured.filter(other => techById.get(other)!.language === language)
  return { at: i + 1, of: measured.length, language, atLanguage: same.indexOf(id) + 1, ofLanguage: same.length, faster: entryOf(measured[i - 1] ?? ''), slower: entryOf(measured[i + 1] ?? '') }
}
export const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`

const ROLES: Record<string, string> = { backend: 'Backend', fullstack: 'Full-stack', frontend: 'Frontend', 'static-site': 'Static site', 'desktop-mobile': 'App', worker: 'Worker', other: 'Tool' }
/** Short labels under the name. */
export function types(id: string): string[] {
  const tech = techById.get(id)
  if (tech) return [ROLES[tech.role] ?? 'Tool', tech.language, ...(roleOf({ kind: 'tech', ref: id }) === 'server' ? [runtimeOf(id).name] : [])]
  const db = dbById.get(id)
  return db ? [DB_KIND[db.category] ?? db.category, serviceOf(id).managed ? 'Hosted' : 'Runs in a container'] : ['Reverse proxy']
}

const MONTHS = 'January February March April May June July August September October November December'.split(' ')
export const month = (date: string) => { const [year, number] = date.split('-').map(Number); return `${MONTHS[number - 1]} ${year}` }
