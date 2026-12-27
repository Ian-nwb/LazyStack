import { useEffect, useState } from 'react'
import { ChevronRight, Plus } from 'lucide-react'
import { ARCHITECTURE_PRESETS } from '../../../src/data/structurePresets'
import { TESTING_CATEGORIES, TESTING_TOOLS } from '../../../src/data/testingTools'
import bench from '../../../src/planner/data/bench.json'
import { DATABASE_NOTES, PROXIES } from '../../../src/planner/data/databases'
import { FRAMEWORK_NOTES } from '../../../src/planner/data/frameworks'
import { LAYOUT_NOTES, TESTING_NOTES } from '../data/guides'
import { BENCH, dbById, roleOf, runtimeOf, techById, techSpeed } from '../../../src/planner/engine'
import { addFromWiki } from '../builder/store'
import { BasisTag, Code, Logo, nf, short } from '../ui'
import { Curve } from './Curve'
import { About, DexTabs, DexTitle, PageTurner, Stats, useDexTab } from './Dex'
import { Back, Missing, Ticks } from './Guides'

interface Starter { files: string[]; main?: string; code?: string; cut?: boolean; run: string[] }
let starters: Promise<Record<string, Starter>> | undefined
function useStarter(id: string): Starter | undefined {
  const [value, set] = useState<Starter>()
  useEffect(() => {
    let live = true
    starters ??= import('../data/starters.json').then(module => module.default as Record<string, Starter>)
    starters.then(all => { if (live) set(all[id]) }, () => { starters = undefined })
    return () => { live = false }
  }, [id])
  return value
}

const Title = ({ id, kind, name, sub }: { id: string; kind: 'layout' | 'test'; name: string; sub: string }) => <header className="flex items-center gap-4"><Logo id={id} kind={kind} size={44} /><div className="min-w-0"><h1 className="text-2xl leading-tight font-extrabold tracking-tight text-zinc-100">{name}</h1><p className="text-zinc-400">{sub}</p></div></header>
const AddButton = ({ kind, id }: { kind: 'tech' | 'db' | 'proxy'; id: string }) => <a className="btn btn-primary mt-5 w-full" href="#/build" onClick={() => addFromWiki(kind, id)}><Plus size={18} />Add to my stack</a>

export function TechPage({ id }: { id: string }) {
  const tech = techById.get(id)
  const note = FRAMEWORK_NOTES[id]
  const starter = useStarter(id)
  const [other, setOther] = useState('')
  const [tab, setTab] = useDexTab()
  if (!tech || !note) return <Missing />
  const runtime = runtimeOf(id)
  const row = BENCH[id]
  const serves = roleOf({ kind: 'tech', ref: id }) === 'server'
  const speed = serves ? techSpeed(id) : null
  const rival = other ? BENCH[other] : undefined
  const rivals = Object.keys(BENCH).filter(key => key !== id).sort((a, b) => techById.get(a)!.name.localeCompare(techById.get(b)!.name))
  return (
    <article className="column prose-pocket">
      <Back to="#/library" label="Library" />
      <DexTitle id={id} kind="tech" name={tech.name} />
      <p className="mt-4 text-lg leading-snug text-zinc-200">{note.use}</p>
      <AddButton kind="tech" id={id} />
      <DexTabs tab={tab} onTab={setTab} />

      {tab === 'about' && <About id={id} />}
      {tab === 'stats' && <><Stats id={id} />
      {serves && speed && <section>
        <h2>Speed</h2>
        {row ? <>
          <dl className="rows">
            <div><dt>JSON</dt><dd className="tabular-nums">{nf.format(row.json)} req/s</dd></div>
            {row.db > 0 && <div><dt>One query</dt><dd className="tabular-nums">{nf.format(row.db)} req/s</dd></div>}
            {row.html > 0 && <div><dt>Page</dt><dd className="tabular-nums">{nf.format(row.html)} req/s</dd></div>}
            {row.updates > 0 && <div><dt>20 updates</dt><dd className="tabular-nums">{nf.format(row.updates)} req/s</dd></div>}
            <div><dt>Per core</dt><dd className="tabular-nums">about {nf.format(Math.round(speed.perCore))} req/s with an empty handler</dd></div>
          </dl>
          <p className="mt-2 text-sm text-zinc-400">Measured on {bench.cores} cores in <a className="underline underline-offset-4" href={bench.source} target="_blank" rel="noreferrer">TechEmpower Round {bench.round}</a>, entry “{row.entry}”{row.dbEntry !== row.entry ? `, database tests “${row.dbEntry}”` : ''}{row.db > 0 ? ` with ${row.dbName}` : ''}.{row.oneProcess ? ' It ran as one process, so it used about one core.' : ''} Your own code will be the slower part.</p>
        </> : <p><BasisTag basis={speed.basis} /> {speed.why} That gives about {nf.format(Math.round(speed.perCore))} requests per second and core in the builder.</p>}
      </section>}

      <section>
        <h2>Concurrency</h2>
        <p className="font-semibold text-zinc-100">{runtime.model}</p>
        <p className="mt-2">{runtime.how}</p>
        {row && <div className="mt-4">
          <Curve lines={[{ name: tech.name, row }, ...(rival ? [{ name: techById.get(other)!.name, row: rival }] : [])]} />
          <label className="mt-1 block text-sm text-zinc-400">Compare with<select className="field mt-1 block w-full" value={other} onChange={event => setOther(event.target.value)}><option value="">Nothing</option>{rivals.map(key => <option key={key} value={key}>{techById.get(key)!.name}</option>)}</select></label>
        </div>}
        <p className="mt-3"><b className="text-zinc-100">What limits it: </b>{runtime.limit}</p>
      </section></>}

      {tab === 'tips' && <>
        <section><h2>Tips and tricks</h2><Ticks items={note.tips} /><h3 className="mt-5 font-bold text-zinc-100">For {runtime.name}</h3><Ticks items={runtime.tips} /></section>
        <section><h2>In microservices</h2><p>{note.services}</p><p>{runtime.services}</p><a className="row mt-2" href="#/guide/microservices"><span className="flex-1 font-semibold text-zinc-100">Guide: Microservices</span><ChevronRight size={18} className="text-zinc-500" aria-hidden /></a></section>
      </>}

      {tab === 'start' && <section>
        <h2>Start with it</h2>
        <p>Add it to a project with LazyStack:</p>
        <Code text={`npx lazystack add --dir . --tech ${id}`} />
        {starter?.run.length ? <><p>Then, in its folder:</p><Code text={starter.run.join('\n')} /></> : null}
        {starter?.code && <><p>What the starter looks like{starter.cut ? ' (first lines)' : ''}:</p><Code title={starter.main} text={starter.code} /></>}
        {starter && <details><summary className="flex min-h-11 items-center font-semibold text-zinc-200">All {starter.files.length} files</summary><ul className="font-mono text-[13px] leading-6 break-all text-zinc-400">{starter.files.map(file => <li key={file}>{file}</li>)}</ul></details>}
        {!!tech.requires?.length && <p className="mt-3 text-sm text-zinc-400">On your machine: {tech.requires.map(item => item.label).join(', ')}.{tech.hostOnly ? '' : ' Or run it in Docker without them.'}</p>}
      </section>}
      <PageTurner id={id} />
    </article>
  )
}

export function DbPage({ id, kind }: { id: string; kind: 'db' | 'proxy' }) {
  const db = dbById.get(id)
  const proxy = kind === 'proxy' ? PROXIES.find(item => item.id === id) : undefined
  const note = proxy ?? DATABASE_NOTES[id]
  const [tab, setTab] = useDexTab()
  if (!note || (kind === 'db' && !db)) return <Missing />
  return (
    <article className="column prose-pocket">
      <Back to="#/library" label="Library" />
      <DexTitle id={id} kind={kind} name={proxy?.name ?? db!.name} />
      <p className="mt-4 text-lg leading-snug text-zinc-200">{note.use}</p>
      <AddButton kind={kind} id={id} />
      <DexTabs tab={tab} onTab={setTab} />
      {tab === 'about' && <About id={id} />}
      {tab === 'stats' && <><Stats id={id} /><section>
        <h2>Speed</h2>
        {note.figures?.length ? <dl className="rows">{note.figures.map(figure => <div key={figure.label}><dt className="text-lg tabular-nums">{figure.value}</dt><dd>{figure.label}. <a className="text-sm text-zinc-400 underline underline-offset-4" href={figure.url} target="_blank" rel="noreferrer">{figure.source}</a></dd></div>)}</dl> : <p>No published figure was found that is fair to compare.</p>}
        {note.cap && <p className="mt-3 text-sm text-zinc-400"><BasisTag basis={note.cap.basis} /> The builder counts {short(note.cap.r)} simple reads and {short(note.cap.w)} writes per second {note.cap.per === 'core' ? 'for each core' : 'for one instance'}. {note.cap.why}</p>}
      </section>
      <section><h2>Concurrency</h2><p>{note.concurrency}</p></section></>}
      {tab === 'tips' && <><section><h2>Tips and tricks</h2><Ticks items={note.tips} /></section><section><h2>In microservices</h2><p>{note.services}</p></section></>}
      {tab === 'start' && db && <section><h2>Start with it</h2><dl className="rows">{db.defaultPort ? <div><dt>Port</dt><dd>{db.defaultPort}</dd></div> : null}{db.imageTag ? <div><dt>Image</dt><dd className="font-mono text-sm break-all">{db.imageTag}</dd></div> : null}</dl><p className="mt-3">Choose it in LazyStack and it is added to Docker Compose with a health check, and its address goes into each app’s .env.</p></section>}
      {tab === 'start' && proxy && <section><h2>Start with it</h2><p>Choose it in LazyStack and the configuration is written for your apps, with a route for each one.</p><a className="row mt-2" href="#/guide/gateway"><span className="flex-1 font-semibold text-zinc-100">Guide: Proxies and load balancing</span><ChevronRight size={18} className="text-zinc-500" aria-hidden /></a></section>}
      <PageTurner id={id} />
    </article>
  )
}

export function LayoutPage({ id }: { id: string }) {
  const layout = ARCHITECTURE_PRESETS.find(item => item.id === id)
  if (!layout) return <Missing />
  const { config } = layout
  const folders: [string, string][] = [
    ...(Object.entries(config.appDirectories || {}).length ? [...new Set(Object.values(config.appDirectories!))].map((folder): [string, string] => [folder, `${Object.entries(config.appDirectories!).filter(([, dir]) => dir === folder).map(([role]) => role).join(', ')} apps`]) : [[config.appsDir, 'Your apps'] as [string, string]]),
    [config.packagesDir, 'Shared code'], [config.infraDir, 'Compose files and proxy'], [config.docsDir, 'Documents'], [config.scriptsDir, 'Scripts'],
    ...layout.scaffoldDirs.map((dir): [string, string] => [dir.base === 'packages' ? `${config.packagesDir}/${dir.path}` : dir.path, dir.purpose])
  ]
  const [when, watch] = LAYOUT_NOTES[id] || ['', '']
  return (
    <article className="column prose-pocket">
      <Back to="#/library" label="Library" />
      <Title id={id} kind="layout" name={layout.name} sub={layout.tagline} />
      <p className="mt-4 text-lg leading-snug text-zinc-200">{layout.description}</p>
      <section><h2>Choose it when</h2><p>{when}</p></section>
      <section><h2>Watch out for</h2><p>{watch}</p></section>
      <section><h2>Folders</h2><dl className="rows">{folders.map(([folder, text]) => <div key={folder + text}><dt className="font-mono text-sm break-all">{folder}/</dt><dd>{text}</dd></div>)}</dl></section>
      <section><h2>Databases</h2><p>{config.databaseIsolation === 'centralized' ? 'All apps share one place for databases by default.' : config.databaseIsolation === 'service-isolated' ? 'Each service gets its own database by default.' : 'Main databases belong to one service each; caches and brokers are shared.'}</p></section>
    </article>
  )
}

export function TestPage({ id }: { id: string }) {
  const tool = TESTING_TOOLS.find(item => item.id === id)
  if (!tool) return <Missing />
  const add = tool.installPackages?.length ? `npm install --save-dev ${tool.installPackages.join(' ')}` : undefined
  const same = TESTING_TOOLS.filter(item => item.category === tool.category && item.id !== id)
  return (
    <article className="column prose-pocket">
      <Back to="#/library" label="Library" />
      <Title id={id} kind="test" name={tool.name} sub={TESTING_CATEGORIES.find(item => item.id === tool.category)!.label} />
      <p className="mt-4 text-lg leading-snug text-zinc-200">{tool.description}</p>
      <section><h2>What this kind of test is for</h2><p>{TESTING_NOTES[tool.category]}</p></section>
      {(add || tool.scriptCommand) && <section><h2>Use it</h2>{add && <Code text={add} />}{tool.scriptCommand && <Code title={tool.scriptName ? `Script “${tool.scriptName}”` : 'Terminal'} text={tool.scriptCommand} />}<p>In LazyStack, tick it for an app under Testing and both are set up for you.</p></section>}
      {same.length > 0 && <section><h2>Others of this kind</h2>{same.map(item => <a key={item.id} className="row" href={`#/test/${item.id}`}><span className="min-w-0 flex-1"><span className="block font-semibold text-zinc-100">{item.name}</span><span className="block truncate text-sm text-zinc-400">{item.description}</span></span><ChevronRight size={18} className="text-zinc-500" aria-hidden /></a>)}</section>}
    </article>
  )
}
