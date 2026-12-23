import React, { useState } from 'react'
import { FolderOpen, Trash2 } from 'lucide-react'
import type { ProjectSettings } from '../types'
import { STACK_PRESETS, StackPreset } from '../data/presets'
import { TECH_CATALOG } from '../data/frameworks'
import { decodeStack, encodeStack, SharedStack } from '../utils/shareCode'
import type { Library } from '../state/library'
import { TechIcon } from '../components/TechIcon'
import { CopyButton, Notice, Page } from '../components/ui'
import { useI18n, useTr } from '../i18n'

const techNames = (apps: Array<{ techId: string }>) => apps.map(app => TECH_CATALOG.find(tech => tech.id === app.techId)?.name || app.techId).join(' + ')

const Row: React.FC<{ title: string; detail: string; icons?: string[]; onOpen: () => void; onRemove?: () => void; removeLabel?: string }> = ({ title, detail, icons = [], onOpen, onRemove, removeLabel }) => (
  <li className="flex items-center border-b border-surface-700 last:border-b-0">
    <button type="button" onClick={onOpen} className="flex-1 min-w-0 px-4 py-3 text-left hover:bg-surface-850 focus-visible:-outline-offset-2">
      <span className="flex items-center gap-2 text-[15px] font-semibold text-white"><span className="truncate">{title}</span>{icons.map((id, index) => { const tech = TECH_CATALOG.find(item => item.id === id); return tech && <TechIcon key={index} tech={tech} /> })}</span>
      <span className="block text-[13px] text-zinc-400 truncate">{detail}</span>
    </button>
    {onRemove && <button type="button" onClick={onRemove} aria-label={removeLabel} title={removeLabel} className="btn btn-quiet btn-icon mx-2"><Trash2 className="w-4 h-4" /></button>}
  </li>
)

export const StartScreen: React.FC<{
  settings: ProjectSettings
  library: Library
  openError: string | null
  onDismissError: () => void
  onPreset: (preset: StackPreset) => void
  onLoad: (stack: SharedStack) => void
  onOpen: (dir?: string) => void
}> = ({ settings, library, openError, onDismissError, onPreset, onLoad, onOpen }) => {
  const tr = useTr()
  const { t, lang } = useI18n()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)
  const hasStack = settings.apps.length > 0 || settings.databases.some(db => db.enabled)
  const stackName = name.trim() || settings.projectName.trim()

  const loadCode = async (event: React.FormEvent) => {
    event.preventDefault()
    try {
      onLoad(await decodeStack(code))
      setCode('')
      setCodeError(null)
    } catch (error) {
      setCodeError((error as Error).message)
    }
  }

  return (
    <Page title={tr('Start')} lead={tr('Begin from a preset, one of your own stacks, a project on this computer, or a code someone sent you.')}
      actions={<button type="button" className="btn btn-primary" onClick={() => onOpen()}><FolderOpen className="w-4 h-4" /> {t.openExisting}</button>}>
      {openError && <div className="mb-5"><Notice tone="error" onDismiss={onDismissError}>{t.couldNotOpen}{tr(openError)}</Notice></div>}
      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2 items-start">
        <section>
          <h2 className="section-title mb-3">{tr('Presets')}</h2>
          <ul className="rounded-lg border border-surface-700">
            {STACK_PRESETS.map(preset => <Row key={preset.id} title={preset.name} detail={preset.tagline} icons={preset.apps.map(app => app.techId)} onOpen={() => onPreset(preset)} />)}
          </ul>
        </section>

        <div className="space-y-8 min-w-0">
          <section>
            <h2 className="section-title mb-3">{tr('Recent projects')}</h2>
            {library.recent.length === 0
              ? <p className="text-sm text-zinc-400">{tr('Projects you generate or open are listed here.')}</p>
              : <ul className="rounded-lg border border-surface-700">
                  {library.recent.map(item => <Row key={item.dir} title={item.name} detail={item.dir} onOpen={() => onOpen(item.dir)} onRemove={() => library.removeRecent(item.dir)} removeLabel={`${tr('Remove from this list')}: ${item.name}`} />)}
                </ul>}
          </section>

          <section>
            <h2 className="section-title mb-3">{tr('My stacks')}</h2>
            {library.stacks.length > 0 && (
              <ul className="rounded-lg border border-surface-700 mb-3">
                {library.stacks.map(item => <Row key={item.id} title={item.name} detail={`${techNames(item.settings.apps)} · ${new Date(item.savedAt).toLocaleDateString(lang === 'zh' ? 'zh-CN' : undefined)}`} onOpen={() => onLoad(item.settings)} onRemove={() => library.removeStack(item.id)} removeLabel={`${tr('Delete')}: ${item.name}`} />)}
              </ul>
            )}
            {hasStack ? (
              <form className="flex gap-2" onSubmit={event => { event.preventDefault(); if (stackName) { library.saveStack(stackName, settings); setName('') } }}>
                <input value={name} onChange={event => setName(event.target.value)} placeholder={settings.projectName || tr('Name for this stack')} aria-label={tr('Name for this stack')} className="field flex-1 min-w-0" />
                <button type="submit" className="btn" disabled={!stackName}>{tr('Save current stack')}</button>
              </form>
            ) : library.stacks.length === 0 && <p className="text-sm text-zinc-400">{tr('Add some apps, then save the combination here to reuse it.')}</p>}
          </section>

          <section>
            <h2 className="section-title mb-3">{tr('Share')}</h2>
            <form onSubmit={loadCode} className="flex gap-2">
              <input value={code} onChange={event => { setCode(event.target.value); setCodeError(null) }} placeholder={tr('Paste a stack code or command')} aria-label={tr('Paste a stack code or command')} aria-invalid={Boolean(codeError)} spellCheck={false} className="field flex-1 min-w-0 font-mono" />
              <button type="submit" className="btn" disabled={!code.trim()}>{tr('Load')}</button>
            </form>
            {codeError && <p role="alert" className="mt-2 text-[13px] text-rose-300">{tr(codeError)}</p>}
            {hasStack && (
              <div className="flex flex-wrap gap-2 mt-3">
                <CopyButton text={() => encodeStack(settings)} label={tr('Copy code')} />
                <CopyButton text={async () => `npx lazystack scaffold --code ${await encodeStack(settings)}`} label={tr('Copy command')} />
              </div>
            )}
            <p className="mt-3 text-[13px] text-zinc-500 max-w-[60ch]">{tr('A code holds your apps, databases and settings. It never holds folder paths, passwords or variable values.')}</p>
          </section>
        </div>
      </div>
    </Page>
  )
}
