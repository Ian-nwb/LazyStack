import React, { useMemo, useState } from 'react'
import { Check, Eye, Plus, Search, Star } from 'lucide-react'
import type { CartApp, LanguageFlavor, SelectedDatabase, TechItem } from '../types'
import { TECH_CATALOG } from '../data/frameworks'
import { TECH_DESC_ZH } from '../data/frameworksZh'
import { planScaffold } from '../../electron/scaffolding/plan'
import { getDefaultStructureConfig } from '../data/structurePresets'
import { TechIcon } from './TechIcon'
import { createApps } from '../utils/addToStack'
import { useI18n, useTr } from '../i18n'
import { Dialog } from './ui'
import { FileBrowser } from './FileBrowser'
import { Select } from './Select'

const CATALOG = TECH_CATALOG.filter((tech, index) => TECH_CATALOG.findIndex(item => item.id === tech.id) === index)

const KINDS: Array<{ id: string; label: string; test: (tech: TechItem) => boolean }> = [
  { id: 'all', label: 'All types', test: () => true },
  { id: 'frontend', label: 'Frontend', test: tech => tech.category === 'frontend' },
  { id: 'backend', label: 'Backend', test: tech => tech.category === 'backend' },
  { id: 'fullstack', label: 'Fullstack', test: tech => tech.category === 'fullstack' },
  { id: 'mobile', label: 'Mobile', test: tech => tech.mobile === true },
  { id: 'desktop', label: 'Desktop', test: tech => tech.category === 'mobile-desktop' && !tech.mobile },
  { id: 'systems', label: 'Systems', test: tech => tech.category === 'systems' },
  { id: 'scripting', label: 'Scripting', test: tech => tech.category === 'scripting' },
  { id: 'experimental', label: 'Experimental', test: tech => tech.experimental === true }
]

const LANGUAGES = [...new Set(CATALOG.map(tech => tech.language))].sort((a, b) => a.localeCompare(b))

/** The files one starter writes into its own folder, from the same planner that generates projects. */
function starterFiles(tech: TechItem, flavor: LanguageFlavor): Record<string, string> {
  const [app] = createApps([tech], [], [], flavor)
  const root = `apps/${app.folderName}/`
  const plan = planScaffold({
    projectName: 'preview', parentDir: '', targetDir: '', apps: [app], databases: [],
    proxy: { type: 'none', httpPort: 80 }, structureConfig: getDefaultStructureConfig(), useUnifiedWorkspace: false
  }, {})
  return Object.fromEntries(Object.entries(plan.files).filter(([path]) => path.startsWith(root)).map(([path, file]) => [path.slice(root.length), file.content]))
}

export const TechPicker: React.FC<{
  apps: CartApp[]
  databases: SelectedDatabase[]
  favourites: string[]
  onToggleFavourite: (techId: string) => void
  onAdd: (apps: CartApp[]) => void
  onClose: () => void
}> = ({ apps, databases, favourites, onToggleFavourite, onAdd, onClose }) => {
  const tr = useTr()
  const { t, lang } = useI18n()
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('all')
  const [language, setLanguage] = useState('all')
  const [onlyFavourites, setOnlyFavourites] = useState(false)
  const [flavor, setFlavor] = useState<LanguageFlavor>('typescript')
  const [chosen, setChosen] = useState<string[]>([])
  const [peek, setPeek] = useState<TechItem | null>(null)

  const describe = (tech: TechItem) => (lang === 'zh' && TECH_DESC_ZH[tech.id]) || tech.description

  const base = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return CATALOG.filter(tech => {
      if (onlyFavourites && !favourites.includes(tech.id)) return false
      const text = `${tech.name} ${tech.id} ${tech.language} ${tech.description} ${TECH_DESC_ZH[tech.id] || ''}`.toLowerCase()
      return words.every(word => text.includes(word))
    })
  }, [query, onlyFavourites, favourites])
  const kindTest = KINDS.find(item => item.id === kind)!.test
  // Each filter's counts take the other filter into account, so a count is what a click will show.
  const byLanguage = base.filter(tech => language === 'all' || tech.language === language)
  const byKind = base.filter(kindTest)
  const shown = byLanguage.filter(kindTest).sort((a, b) => Number(favourites.includes(b.id)) - Number(favourites.includes(a.id)))

  const toggle = (id: string) => setChosen(list => list.includes(id) ? list.filter(item => item !== id) : [...list, id])
  const add = (ids: string[]) => {
    if (!ids.length) return
    onAdd(createApps(ids.map(id => CATALOG.find(tech => tech.id === id)!), apps, databases, flavor))
    onClose()
  }

  return (
    <>
      <Dialog
        title={t.selectTechModalTitle}
        description={t.selectTechModalDesc}
        onClose={onClose}
        className="w-[76rem] h-[calc(100dvh-3rem)]"
        footer={
          <>
            <span className="mr-auto text-sm text-zinc-400" aria-live="polite">
              {chosen.length ? chosen.map(id => CATALOG.find(tech => tech.id === id)!.name).join(', ') : `${shown.length} / ${CATALOG.length}`}
            </span>
            {chosen.length > 0 && <button type="button" className="btn btn-quiet" onClick={() => setChosen([])}>{tr('Clear selection')}</button>}
            <button type="button" className="btn btn-primary" disabled={!chosen.length} onClick={() => add(chosen)}>
              <Plus className="w-4 h-4" /> {chosen.length > 1 ? tr(`Add ${chosen.length} apps`) : tr('Add to stack')}
            </button>
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2 pb-4 sticky top-0 z-10 bg-surface-900">
          <label className="relative flex-1 min-w-60">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search" autoFocus value={query} onChange={event => setQuery(event.target.value)}
              onKeyDown={event => { if (event.key === 'Enter' && shown.length) { event.preventDefault(); if (event.ctrlKey || event.metaKey) add(chosen.length ? chosen : [shown[0].id]); else toggle(shown[0].id) } }}
              placeholder={t.searchTechPlaceholder} aria-label={t.searchTechPlaceholder} className="field w-full pl-9"
            />
          </label>
          <Select
            value={kind}
            onChange={setKind}
            aria-label={tr('Type')}
            className="field"
            options={KINDS.map(item => ({ value: item.id, label: `${tr(item.label)} (${byLanguage.filter(item.test).length})` }))}
          />
          <Select
            value={language}
            onChange={setLanguage}
            aria-label={tr('Language')}
            className="field"
            options={[
              { value: 'all', label: `${tr('All languages')} (${byKind.length})` },
              ...LANGUAGES.map(name => ({ value: name, label: `${name} (${byKind.filter(tech => tech.language === name).length})` }))
            ]}
          />
          <button type="button" aria-pressed={onlyFavourites} onClick={() => setOnlyFavourites(value => !value)} className={`btn ${onlyFavourites ? 'btn-primary' : ''}`}>
            <Star className={`w-4 h-4 ${onlyFavourites ? 'fill-current' : ''}`} /> {tr('Favourites')} ({favourites.length})
          </button>
          <Select
            value={flavor}
            onChange={value => setFlavor(value as LanguageFlavor)}
            aria-label={t.dialectLabel}
            className="field"
            options={[
              { value: 'typescript', label: 'TypeScript' },
              { value: 'javascript', label: 'JavaScript' }
            ]}
          />
        </div>

        {shown.length === 0 ? (
          <div className="py-16 text-center text-sm text-zinc-400">
            <p>{onlyFavourites && !favourites.length ? tr('No favourites yet. Press the star on any framework to keep it here.') : tr('No framework matches these filters.')}</p>
            <button type="button" className="btn mt-4" onClick={() => { setQuery(''); setKind('all'); setLanguage('all'); setOnlyFavourites(false) }}>{tr('Clear filters')}</button>
          </div>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] border-t border-l border-surface-700">
            {shown.map(tech => {
              const isChosen = chosen.includes(tech.id)
              const isFavourite = favourites.includes(tech.id)
              return (
                <li key={tech.id} className={`relative border-r border-b border-surface-700 ${isChosen ? 'bg-surface-800' : 'hover:bg-surface-850'}`}>
                  <button type="button" aria-pressed={isChosen} onClick={() => toggle(tech.id)} onDoubleClick={() => add([...new Set([...chosen, tech.id])])} className="w-full h-full text-left p-4 pr-20 flex gap-3 focus-visible:-outline-offset-2">
                    <span className={`mt-0.5 w-5 h-5 shrink-0 rounded border flex items-center justify-center ${isChosen ? 'bg-zinc-100 border-zinc-100 text-zinc-950' : 'border-surface-650'}`}>{isChosen && <Check className="w-3.5 h-3.5" strokeWidth={3} />}</span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-[15px] font-semibold text-white">
                        <TechIcon tech={tech} />
                        {tech.name}
                      </span>
                      <span className="mt-1 text-[13px] leading-snug text-zinc-400 line-clamp-2">{describe(tech)}</span>
                      <span className="block mt-2 text-xs text-zinc-500">
                        {tech.supportsFlavor ? (flavor === 'typescript' ? 'TypeScript' : 'JavaScript') : tech.language}
                        {tech.defaultPort > 0 && ` · ${tr('port')} ${tech.defaultPort}`}
                        {tech.hostOnly && ` · ${tr('runs on this machine')}`}
                        {tech.experimental && <span className="text-amber-300"> · {tr('Experimental')}</span>}
                      </span>
                    </span>
                  </button>
                  <div className="absolute top-2.5 right-2 flex">
                    <button type="button" onClick={() => setPeek(tech)} aria-label={`${tr('Look inside')} ${tech.name}`} title={tr('Look inside')} className="p-2 rounded text-zinc-500 hover:text-white"><Eye className="w-4 h-4" /></button>
                    <button type="button" aria-pressed={isFavourite} onClick={() => onToggleFavourite(tech.id)} aria-label={`${tr('Favourite')} ${tech.name}`} title={tr('Favourite')} className={`p-2 rounded hover:text-white ${isFavourite ? 'text-white' : 'text-zinc-500'}`}><Star className={`w-4 h-4 ${isFavourite ? 'fill-current' : ''}`} /></button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Dialog>
      {peek && <StarterPreview tech={peek} flavor={flavor} onClose={() => setPeek(null)} onAdd={() => add([...new Set([...chosen, peek.id])])} />}
    </>
  )
}

const StarterPreview: React.FC<{ tech: TechItem; flavor: LanguageFlavor; onClose: () => void; onAdd: () => void }> = ({ tech, flavor, onClose, onAdd }) => {
  const tr = useTr()
  const files = useMemo(() => starterFiles(tech, flavor), [tech, flavor])
  return (
    <Dialog title={tech.name} description={`${Object.keys(files).length} ${tr('files in this starter')}`} onClose={onClose} className="w-[70rem] h-[calc(100dvh-5rem)]"
      footer={<><button type="button" className="btn" onClick={onClose}>{tr('Back')}</button><button type="button" className="btn btn-primary" onClick={onAdd}><Plus className="w-4 h-4" /> {tr('Add to stack')}</button></>}>
      <div className="h-full flex flex-col"><FileBrowser files={files} /></div>
    </Dialog>
  )
}
