import React from 'react'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import type { ProjectSettings } from '../types'
import { findStackProblems } from '../utils/stackProblems'
import { applyPortSuggestions, findPortConflicts } from '../utils/portCheck'
import { localizeValidation, useI18n, useTr } from '../i18n'

/** The bar under every page: whether the stack can be generated, and the button that does it. */
export const ValidationBanner: React.FC<{
  settings: ProjectSettings
  onGenerate: () => void
  /** Overrides the action label (e.g. when applying changes to an existing project). */
  generateLabel?: string
  onReadyCheck: () => void
  /** Receives the blueprint with each conflicting port moved to the suggested free port. */
  onApplyPortFixes: (next: ProjectSettings) => void
}> = ({ settings, onGenerate, generateLabel, onReadyCheck, onApplyPortFixes }) => {
  const { t, lang } = useI18n()
  const tr = useTr()
  const { errors, warnings } = findStackProblems(settings)
  const conflicts = findPortConflicts(settings)
  const empty = settings.apps.length === 0
  const text = empty ? t.noAppsWarning
    : errors.length ? localizeValidation(errors[0], lang)
    : warnings.length ? tr(warnings[0])
    : t.blueprintSummary(settings.apps.length, settings.databases.filter(db => db.enabled).length, settings.proxy.type)
  const failed = !empty && errors.length > 0
  return (
    <footer className="shrink-0 flex items-center gap-3 px-4 py-2.5 border-t border-surface-700 bg-surface-900 text-sm">
      {failed ? <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" /> : <CheckCircle2 className={`w-4 h-4 shrink-0 ${empty ? 'text-zinc-600' : 'text-emerald-400'}`} />}
      <p role="status" className={`min-w-0 truncate ${failed ? 'text-rose-300' : 'text-zinc-300'}`} title={failed ? errors.map(error => localizeValidation(error, lang)).join('\n') : text}>
        {failed && errors.length > 1 && <span className="font-semibold">{t.issues(errors.length)} </span>}{text}
      </p>
      <div className="ml-auto flex items-center gap-2 shrink-0">
        {conflicts.length > 0 && <button type="button" className="btn" onClick={() => onApplyPortFixes(applyPortSuggestions(settings, conflicts))}>{t.autoFixPorts}</button>}
        <button type="button" className="btn" onClick={onReadyCheck}>{tr('Ready check')}</button>
        <button type="button" className="btn btn-primary" onClick={onGenerate} disabled={empty || errors.length > 0} title="Ctrl+Enter">{generateLabel || t.scaffoldMonorepo}</button>
      </div>
    </footer>
  )
}
