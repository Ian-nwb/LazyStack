import { ArrowLeft, ChevronRight } from 'lucide-react'
import { GUIDES, guideById, type Guide } from '../data/guides'
import { Code } from '../ui'

export const Back = ({ to, label }: { to: string; label: string }) => <a href={to} className="btn btn-quiet -ml-3 mb-2 px-3"><ArrowLeft size={18} />{label}</a>
export const Ticks = ({ items }: { items: string[] }) => <ul className="ticks">{items.map(item => <li key={item}>{item}</li>)}</ul>

export function Guides() {
  const groups: Guide['group'][] = ['This app', 'Speed', 'Architecture', 'Running it', 'LazyStack']
  return (
    <div className="column">
      <h1 className="text-2xl font-extrabold tracking-tight">Guides</h1>
      <p className="mt-1 text-zinc-400">The ideas behind quick, sturdy systems, each in a few minutes.</p>
      {groups.map(group => <section key={group} className="mt-6"><h2 className="section-title mb-1">{group}</h2>{GUIDES.filter(guide => guide.group === group).map(guide => <a key={guide.id} className="row" href={`#/guide/${guide.id}`}><span className="min-w-0 flex-1"><span className="block font-semibold">{guide.title}</span><span className="block text-sm leading-snug text-zinc-400">{guide.lead}</span></span><ChevronRight size={18} className="shrink-0 text-zinc-500" aria-hidden /></a>)}</section>)}
    </div>
  )
}

export function GuidePage({ id }: { id: string }) {
  const guide = guideById.get(id)
  if (!guide) return <Missing />
  return (
    <article className="column prose-pocket">
      <Back to="#/guides" label="Guides" />
      <h1 className="text-2xl font-extrabold tracking-tight text-zinc-100">{guide.title}</h1>
      <p className="mt-1 text-lg leading-snug text-zinc-400">{guide.lead}</p>
      {guide.sections.map(section => <section key={section.h}>
        <h2>{section.h}</h2>
        {section.p?.map(text => <p key={text}>{text}</p>)}
        {section.table && <dl className="rows mt-3">{section.table.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>}
        {section.do && <Ticks items={section.do} />}
        {section.code && <Code text={section.code} title={section.code.startsWith('npx') || section.code.startsWith('docker') || section.code.startsWith('k6') ? 'Terminal' : 'Example'} />}
      </section>)}
      {guide.related && <section><h2>Read next</h2>{guide.related.map(next => <a key={next} className="row" href={`#/guide/${next}`}><span className="flex-1 font-semibold text-zinc-100">{guideById.get(next)!.title}</span><ChevronRight size={18} className="text-zinc-500" aria-hidden /></a>)}</section>}
    </article>
  )
}

export const Missing = () => <div className="column py-20 text-center"><h1 className="text-xl font-bold">This page does not exist</h1><p className="mt-1 text-zinc-400">The link may come from another version.</p><a className="btn mt-4" href="#/library">Open the library</a></div>
