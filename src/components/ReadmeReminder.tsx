import React, { useState } from 'react'
import { BookOpen, ExternalLink, Wrench } from 'lucide-react'
import { Dialog } from './ui'
import { useTr } from '../i18n'
import { ProjectSettings } from '../types'
import { TECH_CATALOG } from '../data/frameworks'
import { DATABASE_CATALOG } from '../data/databases'
import { resolveStructurePaths } from '../data/structurePresets'
import { getAppManualSetup, getDatabaseManualSetup, ManualSetup } from '../data/manualSetup'
import { joinPaths } from '../utils/pathValidation'

const DISMISS_KEY = 'lazystack.readmeReminder.dismissed'

function isDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

/** True when the post-scaffold popup should open for this stack. Manual-setup stacks always show it. */
export function shouldShowReadmeReminder(settings: ProjectSettings): boolean {
  return hasManualSetup(settings) || !isDismissed()
}

export function hasManualSetup(settings: ProjectSettings): boolean {
  return settings.apps.some(app => getAppManualSetup(app)) || settings.databases.some(db => db.enabled && getDatabaseManualSetup(db))
}

/** Renders `code` spans for text wrapped in backticks. */
const StepText: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(/(`[^`]+`)/g).map((part, index) =>
      part.startsWith('`') && part.endsWith('`')
        ? <code key={index} className="px-1 py-0.5 rounded bg-black/40 text-zinc-100 font-mono text-xs break-all select-all">{part.slice(1, -1)}</code>
        : <React.Fragment key={index}>{part}</React.Fragment>
    )}
  </>
)

export const SetupSteps: React.FC<{ setup: ManualSetup }> = ({ setup }) => {
  const tr = useTr()
  return (
    <>
      <p>{tr(setup.reason)}</p>
      <ol className="mt-1.5 list-decimal pl-5 space-y-1 text-zinc-200">{setup.steps.map(step => <li key={step}><StepText text={tr(step)} /></li>)}</ol>
      {setup.docs && <p className="mt-1.5 break-all">{tr('Docs')}: {setup.docs}</p>}
    </>
  )
}

const OpenButton: React.FC<{ path: string; label?: string }> = ({ path, label = 'README' }) =>
  window.electronAPI?.openFolder
    ? <button onClick={() => window.electronAPI?.openFolder?.(path)} className="ml-auto shrink-0 text-zinc-300 hover:text-white flex items-center gap-1 cursor-pointer"><ExternalLink className="w-3 h-3" />{label}</button>
    : null

const SetupCard: React.FC<{ title: string; subtitle: string; location?: string; readme?: string; setup: ManualSetup }> = ({ title, subtitle, location, readme, setup }) => (
  <div className="bg-amber-950/20 border border-amber-700/40 rounded-lg px-3 py-2.5 space-y-1.5">
    <div className="flex items-center gap-2">
      <Wrench className="w-3.5 h-3.5 text-amber-300 shrink-0" />
      <span className="font-semibold text-zinc-100">{title}</span>
      <span className="text-zinc-400 truncate">{subtitle}</span>
      {readme && <OpenButton path={readme} />}
    </div>
    {location && <div className="font-mono text-zinc-500 truncate pl-5">{location}</div>}
    <div className="text-zinc-400 pl-5"><SetupSteps setup={setup} /></div>
  </div>
)

export const ReadmeReminderModal: React.FC<{
  settings: ProjectSettings
  targetDir: string
  onClose: () => void
}> = ({ settings, targetDir, onClose }) => {
  const tr = useTr()
  const [dontShowAgain, setDontShowAgain] = useState(false)
  const paths = resolveStructurePaths(settings)

  const apps = settings.apps.map(app => {
    const rel = paths.getAppRelativePath(app.folderName, app.id, app.role)
    const tech = TECH_CATALOG.find(item => item.id === app.techId)
    return {
      app,
      rel,
      readme: joinPaths(joinPaths(targetDir, rel), 'README.md'),
      techName: tech?.name || app.techId,
      tools: (tech?.requires || []).map(req => req.label),
      setup: getAppManualSetup(app)
    }
  })
  const cloudDbs = settings.databases
    .filter(db => db.enabled)
    .map(db => ({ db, setup: getDatabaseManualSetup(db), name: db.customName || DATABASE_CATALOG.find(item => item.id === db.type)?.name || db.type }))
    .filter(item => item.setup)
  const manualApps = apps.filter(item => item.setup)
  const otherApps = apps.filter(item => !item.setup)
  const manualCount = manualApps.length + cloudDbs.length
  const needsSetup = manualCount > 0

  const close = () => {
    if (dontShowAgain) {
      try { window.localStorage.setItem(DISMISS_KEY, '1') } catch { /* storage unavailable */ }
    }
    onClose()
  }

  return (
    <Dialog
      title={needsSetup ? tr(`${manualCount} of your choices need manual setup`) : tr('Read the READMEs before running')}
      description={needsSetup
        ? tr('LazyStack generated these, but they need a step it cannot do for you: a platform tool, a system library, an account or a secret. Do these before the first run; each README has the details.')
        : tr('Each app has its own README with the exact setup, run, test and build commands for its framework.')}
      onClose={close}
      className="w-[42rem]"
      footer={
        <>
          {!needsSetup && (
            <label className="mr-auto flex items-center gap-2 text-sm text-zinc-300 cursor-pointer">
              <input type="checkbox" checked={dontShowAgain} onChange={event => setDontShowAgain(event.target.checked)} />
              {tr("Don't show this again")}
            </label>
          )}
          <button type="button" onClick={close} autoFocus className="btn btn-primary">{needsSetup ? tr("I'll do these") : tr('Got it')}</button>
        </>
      }
    >
        <div className="space-y-2 text-[13px]">
          {manualApps.map(({ app, rel, readme, techName, setup }) => (
            <SetupCard key={app.id} title={app.folderName} subtitle={techName} location={`${rel}/`} readme={readme} setup={setup!} />
          ))}
          {cloudDbs.map(({ db, name, setup }) => (
            <SetupCard key={db.id || db.type} title={name} subtitle={tr('Cloud database')} location=".env" setup={setup!} />
          ))}

          {needsSetup && otherApps.length > 0 && (
            <div className="pt-2 text-xs font-semibold text-zinc-500">{tr('Ready to run (see their READMEs)')}</div>
          )}
          <div className="flex items-center gap-2 bg-surface-950 border border-surface-700 rounded-lg px-3 py-2">
            <BookOpen className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <span className="font-semibold text-zinc-100">{tr('Project overview')}</span>
            <span className="font-mono text-zinc-500 truncate">README.md</span>
            <OpenButton path={joinPaths(targetDir, 'README.md')} />
          </div>
          {otherApps.map(({ app, rel, readme, techName, tools }) => (
            <div key={app.id} className="bg-surface-950 border border-surface-700 rounded-lg px-3 py-2 space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-zinc-100">{app.folderName}</span>
                <span className="text-zinc-500 truncate">{techName}</span>
                <OpenButton path={readme} />
              </div>
              <div className="font-mono text-zinc-500 truncate">{rel}/README.md</div>
              {tools.length > 0 && <div className="text-zinc-400">{tr('Needs')}: {tools.join(', ')}</div>}
            </div>
          ))}
        </div>
    </Dialog>
  )
}
