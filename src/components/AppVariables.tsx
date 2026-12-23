import React, { useState } from 'react'
import { ChevronDown, Plus, Trash2, Variable } from 'lucide-react'
import type { AppVariable, CartApp } from '../types'
import { parseEnvText, validateAppVariables } from '../utils/appVariables'
import { useTr } from '../i18n'

/** The user's own .env entries for one app. */
export const AppVariables: React.FC<{ app: CartApp; onUpdate: (updates: Partial<CartApp>) => void }> = ({ app, onUpdate }) => {
  const tr = useTr()
  const variables = app.environment || []
  const [open, setOpen] = useState(variables.length > 0)
  const error = validateAppVariables(app)
  const set = (next: AppVariable[]) => onUpdate({ environment: next.length ? next : undefined })
  const change = (index: number, updates: Partial<AppVariable>) => set(variables.map((item, at) => at === index ? { ...item, ...updates } : item))

  /** Pasting several KEY=value lines fills one row per line. */
  const paste = (event: React.ClipboardEvent, index: number) => {
    const pasted = parseEnvText(event.clipboardData.getData('text'))
    if (!pasted.length) return
    event.preventDefault()
    const names = new Set(pasted.map(item => item.name))
    set([...variables.filter((item, at) => at !== index && !names.has(item.name)), ...pasted])
  }

  return (
    <div className="border-t border-surface-750 pt-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)} className="flex items-center gap-2 text-[13px] font-semibold text-zinc-200 hover:text-white">
        <Variable className="w-4 h-4 text-zinc-400" /> {tr('Your variables')}
        {variables.length > 0 && <span className="text-zinc-500 tabular-nums">{variables.length}</span>}
        <ChevronDown className={`w-4 h-4 text-zinc-500 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          {variables.map((item, index) => (
            <div key={index} className="flex items-center gap-2">
              <input value={item.name} onChange={event => change(index, { name: event.target.value.trim() })} onPaste={event => paste(event, index)} placeholder="STRIPE_KEY" aria-label={tr('Name')} spellCheck={false} className="field w-56 font-mono" />
              <input value={item.value} onChange={event => change(index, { value: event.target.value })} placeholder={tr('Value')} aria-label={`${tr('Value')} ${item.name}`} spellCheck={false} className="field flex-1 font-mono" />
              <button type="button" onClick={() => set(variables.filter((_, at) => at !== index))} aria-label={`${tr('Remove')} ${item.name}`} className="btn btn-quiet btn-icon"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
          {error && variables.some(item => item.name) && <p role="alert" className="text-[13px] text-rose-300">{tr(error)}</p>}
          <button type="button" onClick={() => set([...variables, { name: '', value: '' }])} className="btn"><Plus className="w-4 h-4" /> {tr('Add variable')}</button>
          <p className="text-[13px] text-zinc-500 max-w-[70ch]">{tr("Written to this app's .env. Values stay out of lazystack.json, .env.example and shared codes. You can paste lines from an existing .env file into a name.")}</p>
        </div>
      )}
    </div>
  )
}
