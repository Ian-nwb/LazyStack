import { useMemo, useState } from 'react'
import bench from '../data/bench.json'
import { BENCH, techById, type BenchRow } from '../engine'
import { nf, short } from '../ui'

type Test = 'json' | 'db' | 'html' | 'updates'
const TESTS: [Test, string, string][] = [
  ['json', 'JSON', 'Send a small JSON object. This is the most the framework can do.'],
  ['db', 'One query', 'Read one row from the database and send it.'],
  ['html', 'Page', 'Read a list, sort it and send an HTML page. The closest to a real page.'],
  ['updates', '20 updates', 'Read and change 20 rows in one request.']
]
const LANGUAGES: [string, RegExp][] = [['JavaScript', /^(js|typescript|javascript|node|bun|deno)/i], ['Python', /^python/i], ['Go', /^go$/i], ['Rust', /^rust/i], ['JVM', /^(java|kotlin|scala|clojure|groovy)$/i], ['PHP', /^php/i], ['Ruby', /^ruby/i], ['.NET', /^(c#|f#|visual)/i]]
let kept: { test: Test; language: string } = { test: 'json', language: '' }

export function Speed() {
  const [{ test, language }, set] = useState(kept)
  const choose = (next: Partial<typeof kept>) => { kept = { test, language, ...next }; set(kept) }
  const list = useMemo(() => {
    const rule = LANGUAGES.find(([name]) => name === language)?.[1]
    return Object.entries(BENCH).filter(([id, row]) => row[test] > 0 && (!rule || rule.test(techById.get(id)!.language))).sort((a, b) => b[1][test] - a[1][test])
  }, [test, language])
  const top = list[0]?.[1][test] || 1
  return (
    <div className="column">
      <h1 className="text-2xl font-extrabold tracking-tight">Speed</h1>
      <p className="mt-1 text-zinc-400">Requests per second on {bench.cores} cores, measured by TechEmpower in Round {bench.round}. <a className="underline underline-offset-4" href="#/guide/rps">What this means for your app</a></p>
      <div className="chips mt-3" role="group" aria-label="Test">{TESTS.map(([id, label]) => <button key={id} type="button" className="chip" aria-pressed={test === id} onClick={() => choose({ test: id })}>{label}</button>)}</div>
      <p className="mt-1 text-sm text-zinc-400">{TESTS.find(([id]) => id === test)![2]}</p>
      <div className="chips mt-2" role="group" aria-label="Language"><button type="button" className="chip" aria-pressed={!language} onClick={() => choose({ language: '' })}>All languages</button>{LANGUAGES.map(([name]) => <button key={name} type="button" className="chip" aria-pressed={language === name} onClick={() => choose({ language: name })}>{name}</button>)}</div>
      <ol className="mt-3">
        {list.map(([id, row]: [string, BenchRow]) => <li key={id}><a className="bar-row" href={`#/tech/${id}`} title={`${nf.format(row[test])} requests per second`}><span className="truncate font-semibold">{techById.get(id)!.name}</span><span className="tabular-nums text-zinc-300">{short(row[test])}</span><span className="bar" style={{ width: `${Math.max(0.6, (row[test] / top) * 100)}%` }} /></a></li>)}
      </ol>
      <p className="mt-4 text-sm text-zinc-400">{list.length} results. Frameworks without one were not in the round or did not finish this test. Run of {bench.date}. <a className="underline underline-offset-4" href={bench.source} target="_blank" rel="noreferrer">Open the original results</a></p>
    </div>
  )
}
