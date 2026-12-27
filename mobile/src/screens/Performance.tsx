import { useMemo, useState } from 'react'
import { DATABASE_CATALOG } from '../../../src/data/databases'
import { TECH_CATALOG } from '../../../src/data/frameworks'
import bench from '../../../src/planner/data/bench.json'
import { DATABASE_NOTES, PROXIES } from '../../../src/planner/data/databases'
import { FRAMEWORK_NOTES } from '../../../src/planner/data/frameworks'
import { RUNTIMES } from '../../../src/planner/data/runtimes'
import { BENCH, roleOf, techById, techSpeed, type Basis } from '../../../src/planner/engine'
import { BasisTag, Logo, short, time } from '../ui'

type Subject = 'tech' | 'db' | 'proxy'
type Measure = 'capacity' | 'time' | 'concurrency' | 'growth' | 'parallel' | 'core'
type Test = 'json' | 'db' | 'html' | 'updates'
const MEASURES: Array<[Measure, string, string]> = [
  ['capacity', 'Capacity', 'The most requests per second it handled.'],
  ['time', 'Response time', 'How long one answer takes on average with this many connections open. Shorter is better.'],
  ['concurrency', 'Concurrency', 'Requests per second while this many connections are open at once.'],
  ['growth', 'Scaling', 'How many times more it handles with 512 connections than with 16.'],
  ['core', 'Work per core', 'Requests per second for each processor core. High means smaller bills.'],
  ['parallel', 'Parallel requests', 'How many requests one copy can have in progress, and how it does that. This covers every backend, measured or not.']
]
const TESTS: Array<[Test, string, string]> = [
  ['json', 'JSON', 'Send a small JSON object. This is the most the framework can do.'],
  ['db', 'One database query', 'Read one row from the database and send it.'],
  ['html', 'Web page', 'Read a list, sort it and send an HTML page. The closest to a real page.'],
  ['updates', '20 updates', 'Read and change 20 rows in one request.']
]
const CONNECTIONS = [16, 32, 64, 128, 256, 512]
const LANGUAGES: Array<[string, RegExp]> = [['JavaScript', /^(js|typescript|javascript|node|bun|deno)/i], ['Python', /^python/i], ['Go', /^go$/i], ['Rust', /^rust/i], ['Java and Kotlin', /^(java|kotlin|scala|clojure|groovy)$/i], ['PHP', /^php/i], ['Ruby', /^ruby/i], ['.NET', /^(c#|f#|visual)/i]]
/** Runtimes where one process uses every core by itself. */
const ALL_CORES = new Set(['go', 'rust', 'jvm', 'jvmasync', 'dotnet', 'beam', 'swift', 'native', 'lightthread', 'openresty'])
const STORES: Array<[string, string]> = [['relational', 'SQL'], ['document', 'Documents'], ['cache', 'Cache'], ['message-broker', 'Queues'], ['search', 'Search'], ['vector', 'Vectors'], ['olap', 'Analytics'], ['cloud-db', 'Hosted']]

interface Choice { subject: Subject; measure: Measure; test: Test; connections: number; language: string; store: string; write: boolean }
let kept: Choice = { subject: 'tech', measure: 'capacity', test: 'json', connections: 512, language: '', store: '', write: false }
interface Row { id: string; name: string; value: number; text: string; note?: string; basis?: Basis }

function frameworkRows({ measure, test, connections, language }: Choice): Row[] {
  const rule = LANGUAGES.find(([name]) => name === language)?.[1]
  const fits = (id: string) => !rule || rule.test(techById.get(id)!.language)
  if (measure === 'parallel') return TECH_CATALOG.filter(tech => roleOf({ kind: 'tech', ref: tech.id }) === 'server' && fits(tech.id)).map(tech => {
    const key = FRAMEWORK_NOTES[tech.id].runtime
    const runtime = RUNTIMES[key]
    const perCopy = runtime.slots !== null && runtime.slots >= 100
    return { id: tech.id, name: tech.name, value: runtime.slots === null ? (ALL_CORES.has(key) ? 1e6 : 1e5) : runtime.slots, text: runtime.slots === null ? 'no set limit' : `${runtime.slots} per ${perCopy ? 'copy' : 'core'}`, note: `${runtime.name}${runtime.slots === null ? (ALL_CORES.has(key) ? ', uses all cores' : ', one core per process') : ''}` }
  }).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
  return Object.entries(BENCH).filter(([id]) => fits(id)).flatMap(([id, row]): Row[] => {
    const point = row.curve.find(item => item.c === connections)
    const first = row.curve.find(item => item.c === 16)
    const last = row.curve.find(item => item.c === 512)
    const value = measure === 'capacity' ? row[test] : measure === 'time' ? point?.ms ?? 0 : measure === 'concurrency' ? point?.rps ?? 0 : measure === 'growth' ? (first?.rps && last ? last.rps / first.rps : 0) : techSpeed(id).perCore
    if (!(value > 0)) return []
    return [{ id, name: techById.get(id)!.name, value, text: measure === 'time' ? time(value) : measure === 'growth' ? `×${value.toFixed(1)}` : `${short(value)}/s`, note: measure === 'time' && point ? `${short(point.rps)}/s at the same time` : measure === 'concurrency' && point?.ms ? `${time(point.ms)} each` : measure === 'core' && row.oneProcess ? 'measured with one process' : undefined }]
  }).sort((a, b) => (measure === 'time' ? a.value - b.value : b.value - a.value))
}
function serviceRows({ subject, store, write }: Choice): Row[] {
  const list = subject === 'proxy' ? PROXIES.map(proxy => ({ id: proxy.id as string, name: proxy.name, cap: proxy.cap })) : DATABASE_CATALOG.filter(db => !store || db.category === store || (store === 'olap' && db.id === 'timescaledb')).map(db => ({ id: db.id as string, name: db.name, cap: DATABASE_NOTES[db.id]?.cap }))
  return list.flatMap(({ id, name, cap }) => (cap ? [{ id, name, value: write ? cap.w : cap.r, text: `${short(write ? cap.w : cap.r)}/s`, note: cap.per === 'core' ? 'for each core' : 'for one copy', basis: cap.basis }] : [])).sort((a, b) => b.value - a.value)
}

const Pick = ({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: Array<[string, string]> }) => <label className="min-w-0 text-sm font-semibold"><span className="mb-1 block text-zinc-400">{label}</span><select className="field min-h-11 w-full" value={value} onChange={event => onChange(event.target.value)}>{options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>

export function Performance() {
  const [choice, set] = useState(kept)
  const choose = (next: Partial<Choice>) => { kept = { ...choice, ...next }; set(kept) }
  const { subject, measure, test, connections, language, store, write } = choice
  const rows = useMemo(() => (subject === 'tech' ? frameworkRows(choice) : serviceRows(choice)), [choice, subject])
  const top = Math.max(...rows.map(row => row.value), 1e-9)
  const measured = subject === 'tech' && measure !== 'parallel'
  const about = subject !== 'tech' ? (subject === 'proxy' ? 'Requests per second that one core passes on.' : `Simple ${write ? 'writes' : 'reads'} per second. The note says whether that is for one core or for one copy, so compare within the same kind.`) : MEASURES.find(([id]) => id === measure)![2]
  return (
    <div className="column">
      <h1 className="text-2xl font-extrabold tracking-tight">Performance</h1>
      <div className="segments mt-3" role="group" aria-label="Show">{([['tech', 'Frameworks'], ['db', 'Databases'], ['proxy', 'Proxies']] as const).map(([id, label]) => <button key={id} type="button" aria-pressed={subject === id} onClick={() => choose({ subject: id })}>{label}</button>)}</div>
      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">
        {subject === 'tech' && <><Pick label="Rank by" value={measure} onChange={value => choose({ measure: value as Measure })} options={MEASURES.map(([id, name]) => [id, name])} />
          <Pick label="Language" value={language} onChange={value => choose({ language: value })} options={[['', 'All languages'], ...LANGUAGES.map(([name]): [string, string] => [name, name])]} />
          {measure === 'capacity' && <Pick label="Task" value={test} onChange={value => choose({ test: value as Test })} options={TESTS.map(([id, name]) => [id, name])} />}
          {(measure === 'time' || measure === 'concurrency') && <Pick label="Connections at once" value={String(connections)} onChange={value => choose({ connections: +value })} options={CONNECTIONS.map(value => [String(value), String(value)])} />}</>}
        {subject === 'db' && <><Pick label="Rank by" value={write ? 'w' : 'r'} onChange={value => choose({ write: value === 'w' })} options={[['r', 'Reads'], ['w', 'Writes']]} /><Pick label="Kind" value={store} onChange={value => choose({ store: value })} options={[['', 'All kinds'], ...STORES]} /></>}
      </div>
      <p className="mt-3 text-sm text-zinc-400" aria-live="polite">{about}{measured && measure === 'capacity' ? ` ${TESTS.find(([id]) => id === test)![2]}` : measured ? ' Measured with small JSON answers.' : ''}</p>
      {rows.length ? <ol className="mt-3">
        {rows.map(row => <li key={row.id}><a className="bar-row items-center" href={`#/${subject}/${row.id}`}><span className="flex min-w-0 items-center gap-2.5"><Logo id={row.id} kind={subject} size={20} /><span className="min-w-0"><span className="block truncate font-semibold">{row.name}</span>{row.note && <span className="block truncate text-xs text-zinc-400">{row.note}</span>}</span></span><span className="flex items-center gap-2 tabular-nums text-zinc-300">{row.basis && <BasisTag basis={row.basis} />}{row.text}</span>{(subject !== 'tech' || measure !== 'parallel') && <span className="bar" style={{ width: `${Math.max(0.6, (row.value / top) * 100)}%` }} />}</a></li>)}
      </ol> : <p className="py-10 text-center text-zinc-400">Nothing was measured for this choice.</p>}
      <p className="mt-4 text-sm text-zinc-400">{measured ? <>{rows.length} results on {bench.cores} cores from TechEmpower Round {bench.round}, run of {bench.date}. Frameworks without one were not in the round or did not finish this test. <a className="underline underline-offset-4" href={bench.source} target="_blank" rel="noreferrer">Open the original results</a>. </> : subject === 'tech' ? 'Waiting requests cost memory, not processor time. A runtime without a set limit can hold thousands of them. ' : 'Assumed numbers have no public source; open an entry to see where its number comes from. '}<a className="underline underline-offset-4" href="#/guide/rps">What this means for your app</a></p>
    </div>
  )
}
