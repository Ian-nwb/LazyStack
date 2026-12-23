import React from 'react'
import { AlertTriangle, FilePlus2, FileCog, FileX2, FolderOpen, GitMerge, Loader2, X } from 'lucide-react'
import type { DetectedApp } from '../../electron/project/importer'
import type { ScaffoldChanges } from '../../electron/scaffolding/writer'
import { TECH_CATALOG } from '../data/frameworks'
import { Dialog } from './ui'
import { useTr } from '../i18n'

export interface ExistingProjectInfo {
  dir: string
  source: 'blueprint' | 'detected'
  detected: DetectedApp[]
  unrecognized: string[]
  warnings: string[]
}

export const ExistingProjectBanner: React.FC<{ info: ExistingProjectInfo; onClose: () => void }> = ({ info, onClose }) => {
  const tr = useTr()
  const techName = (id: string) => TECH_CATALOG.find(tech => tech.id === id)?.name || id
  return (
    <div className="px-3 sm:px-6 py-2.5 border-b border-surface-700 bg-surface-950 text-[13px] flex items-start gap-3">
      <FolderOpen className="w-4 h-4 text-zinc-300 shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0 space-y-1">
        <div className="text-zinc-200">
          <span className="font-bold text-white">{tr('Editing existing project')}</span>
          <span className="font-mono text-zinc-400 ml-2 break-all">{info.dir}</span>
          <span className="ml-2 text-zinc-500">
            {info.source === 'blueprint' ? `· ${tr('loaded from lazystack.json')}` : `· ${tr(`${info.detected.length} apps detected`)}`}
          </span>
        </div>
        {info.source === 'detected' && info.detected.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {info.detected.map(app => (
              <span key={app.path} title={app.evidence} className="px-2 py-0.5 rounded border border-surface-700 text-zinc-300 font-mono">
                {app.path} → {techName(app.techId)}
                {app.confidence !== 'high' && <span className="text-amber-300 ml-1">({app.confidence})</span>}
              </span>
            ))}
          </div>
        )}
        {[...info.warnings, ...(info.unrecognized.length ? [`Not recognized: ${info.unrecognized.join(', ')}`] : [])].map(message => (
          <div key={message} className="flex items-center gap-1.5 text-amber-300">
            <AlertTriangle className="w-3 h-3 shrink-0" />
            <span>{message}</span>
          </div>
        ))}
        <div className="text-zinc-500">
          {tr('Existing app folders are never modified. New apps, Compose services and configuration are added; regenerated infrastructure files are backed up to .lazystack/backup/ first.')}
        </div>
      </div>
      <button onClick={onClose} title={tr('Close project and start a new one')} aria-label={tr('Close project and start a new one')} className="p-1 rounded hover:bg-surface-800 text-zinc-400 hover:text-white cursor-pointer">
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}

const Section: React.FC<{ title: string; icon: React.ReactNode; items: string[]; tone: string }> = ({ title, icon, items, tone }) =>
  items.length === 0 ? null : (
    <div>
      <div className={`flex items-center gap-1.5 font-bold mb-1 ${tone}`}>
        {icon}
        {title} ({items.length})
      </div>
      <ul className="font-mono text-xs text-zinc-400 space-y-0.5 max-h-40 overflow-auto pl-5">
        {items.map(item => <li key={item} className="break-all">{item}</li>)}
      </ul>
    </div>
  )

export const ChangePlanModal: React.FC<{
  plan: ScaffoldChanges
  applying: boolean
  onConfirm: () => void
  onCancel: () => void
}> = ({ plan, applying, onConfirm, onCancel }) => {
  const tr = useTr()
  const total = plan.created.length + plan.updated.length + plan.merged.length
  return (
    <Dialog
      title={tr('Review changes')}
      description={total === 0 ? tr('The project already matches this blueprint. Nothing will be written.') : tr(`${total} files will change. Files you wrote are not overwritten.`)}
      onClose={onCancel}
      busy={applying}
      footer={
        <>
          <button type="button" onClick={onCancel} disabled={applying} className="btn">{tr('Cancel')}</button>
          <button type="button" onClick={onConfirm} disabled={applying || total === 0} className="btn btn-primary">
            {applying && <Loader2 className="w-4 h-4 animate-spin" />} {tr('Apply changes')}
          </button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <Section title={tr('New files')} icon={<FilePlus2 className="w-4 h-4" />} items={plan.created} tone="text-emerald-300" />
        <Section title={tr('Regenerated (originals backed up)')} icon={<FileCog className="w-4 h-4" />} items={plan.updated} tone="text-sky-300" />
        <Section title={tr('Environment keys appended')} icon={<GitMerge className="w-4 h-4" />} items={plan.merged} tone="text-violet-300" />
        <Section title={tr('Left untouched')} icon={<FileX2 className="w-4 h-4" />} items={plan.skipped} tone="text-zinc-400" />
      </div>
    </Dialog>
  )
}
