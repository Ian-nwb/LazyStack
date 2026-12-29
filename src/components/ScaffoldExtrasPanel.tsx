import React from 'react'
import type { ScaffoldExtras } from '../types'
import {
  MINIMAL_SCAFFOLD_EXTRAS,
  SCAFFOLD_EXTRA_ITEMS,
  resolveScaffoldExtras,
  sanitizeScaffoldExtras,
  type ScaffoldExtraKey
} from '../utils/scaffoldExtras'
import { useTr } from '../i18n'

interface ExtrasProps {
  extras?: ScaffoldExtras
  onChange: (next: ScaffoldExtras | undefined) => void
}

function toggleKey(extras: ScaffoldExtras | undefined, key: ScaffoldExtraKey): ScaffoldExtras | undefined {
  const current = resolveScaffoldExtras(extras)
  return sanitizeScaffoldExtras({ ...current, [key]: !current[key] })
}

/** Pick-and-choose panel for optional generated files (Terraform, K8s, CI/CD, dev tooling, etc.). */
export const ScaffoldExtrasPanel: React.FC<ExtrasProps> = ({ extras, onChange }) => {
  const tr = useTr()
  const resolved = resolveScaffoldExtras(extras)
  const enabledCount = SCAFFOLD_EXTRA_ITEMS.filter(item => resolved[item.key]).length
  const isAll = enabledCount === SCAFFOLD_EXTRA_ITEMS.length
  const isMinimal = enabledCount === 0

  return (
    <section className="mb-6 max-w-4xl rounded-xl border border-surface-700 bg-surface-900/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-white">{tr('Optional files')}</h3>
          <p className="text-[13px] text-zinc-400">
            {tr('Pick which deployment, CI and tooling files to include, or switch to Minimal for a clean student/starter folder.')}
          </p>
        </div>
        <div className="flex items-center gap-1.5" role="group" aria-label={tr('Optional files preset')}>
          <button
            type="button"
            aria-pressed={isMinimal}
            onClick={() => onChange({ ...MINIMAL_SCAFFOLD_EXTRAS })}
            className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
              isMinimal
                ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                : 'border-surface-650 text-zinc-300 hover:text-white hover:border-zinc-500'
            }`}
          >
            {tr('Minimal (no fluff)')}
          </button>
          <button
            type="button"
            aria-pressed={isAll}
            onClick={() => onChange(undefined)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
              isAll
                ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                : 'border-surface-650 text-zinc-300 hover:text-white hover:border-zinc-500'
            }`}
          >
            {tr('All')} ({SCAFFOLD_EXTRA_ITEMS.length})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {SCAFFOLD_EXTRA_ITEMS.map(item => {
          const checked = resolved[item.key]
          return (
            <label
              key={item.key}
              className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 cursor-pointer transition-colors ${
                checked
                  ? 'border-surface-600 bg-surface-850/80'
                  : 'border-surface-750 bg-surface-950/40 opacity-75 hover:opacity-100'
              }`}
            >
              <input
                type="checkbox"
                role="switch"
                checked={checked}
                onChange={() => onChange(toggleKey(extras, item.key))}
                className="mt-0.5 w-4 h-4 accent-zinc-100 shrink-0"
              />
              <span className="min-w-0">
                <span className="flex items-center gap-2 flex-wrap">
                  <span className="text-[13px] font-medium text-white">{tr(item.label)}</span>
                  <code className="text-[11px] text-zinc-400 font-mono truncate">{item.files}</code>
                </span>
                <span className="block text-[12px] text-zinc-400 mt-0.5">{tr(item.description)}</span>
              </span>
            </label>
          )
        })}
      </div>
    </section>
  )
}

/** Compact live toggle bar shown on the Files preview screen so users see the tree update immediately. */
export const ScaffoldExtrasBar: React.FC<ExtrasProps> = ({ extras, onChange }) => {
  const tr = useTr()
  const resolved = resolveScaffoldExtras(extras)
  const enabledCount = SCAFFOLD_EXTRA_ITEMS.filter(item => resolved[item.key]).length
  const isMinimal = enabledCount === 0
  const isAll = enabledCount === SCAFFOLD_EXTRA_ITEMS.length

  return (
    <div className="flex flex-wrap items-center gap-1.5 mb-3">
      <span className="text-xs text-zinc-400 mr-1">{tr('Include:')}</span>
      <button
        type="button"
        aria-pressed={isMinimal}
        onClick={() => onChange({ ...MINIMAL_SCAFFOLD_EXTRAS })}
        className={`px-2 py-0.5 rounded-md text-xs font-medium border transition-colors ${
          isMinimal
            ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
            : 'border-surface-650 text-zinc-300 hover:text-white'
        }`}
      >
        {tr('Minimal')}
      </button>
      <button
        type="button"
        aria-pressed={isAll}
        onClick={() => onChange(undefined)}
        className={`px-2 py-0.5 rounded-md text-xs font-medium border transition-colors ${
          isAll
            ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
            : 'border-surface-650 text-zinc-300 hover:text-white'
        }`}
      >
        {tr('All')}
      </button>
      <span className="h-3.5 w-px bg-surface-700 mx-0.5" aria-hidden="true" />
      {SCAFFOLD_EXTRA_ITEMS.map(item => {
        const active = resolved[item.key]
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={active}
            title={`${item.files} — ${tr(item.description)}`}
            onClick={() => onChange(toggleKey(extras, item.key))}
            className={`px-2 py-0.5 rounded-md text-xs border transition-colors ${
              active
                ? 'border-zinc-400/60 bg-surface-800 text-zinc-100'
                : 'border-surface-750 bg-transparent text-zinc-500 line-through hover:text-zinc-300'
            }`}
          >
            {tr(item.label)}
          </button>
        )
      })}
    </div>
  )
}
