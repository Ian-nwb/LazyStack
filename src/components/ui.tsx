import React, { useEffect, useRef, useState } from 'react'
import { Check, Copy, X } from 'lucide-react'
import { useTr } from '../i18n'

/** Native modal dialog: the browser traps focus, closes it on Escape and gives focus back afterwards. */
export const Dialog: React.FC<{
  title: string
  description?: React.ReactNode
  onClose: () => void
  /** Escape and the close button do nothing while work is running. */
  busy?: boolean
  className?: string
  footer?: React.ReactNode
  children: React.ReactNode
}> = ({ title, description, onClose, busy, className = 'w-[40rem]', footer, children }) => {
  const tr = useTr()
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = React.useId()
  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`dialog ${className}`}
      onCancel={event => { event.preventDefault(); if (!busy) onClose() }}
      onMouseDown={event => { if (event.target === ref.current && !busy) onClose() }}
    >
      <header className="flex items-start justify-between gap-4 px-6 pt-5 pb-4">
        <div>
          <h2 id={titleId} className="page-title">{title}</h2>
          {description && <div className="page-lead">{description}</div>}
        </div>
        <button type="button" className="btn btn-quiet btn-icon shrink-0 -mr-2 -mt-1" onClick={onClose} disabled={busy} aria-label={tr('Close')}>
          <X className="w-4 h-4" />
        </button>
      </header>
      <div className="flex-1 min-h-0 overflow-auto px-6 pb-5">{children}</div>
      {footer && <footer className="flex flex-wrap items-center justify-end gap-2 px-6 py-4 border-t border-surface-700">{footer}</footer>}
    </dialog>
  )
}

export const Page: React.FC<{ title: string; lead?: React.ReactNode; actions?: React.ReactNode; fill?: boolean; children: React.ReactNode }> = ({ title, lead, actions, fill, children }) => (
  <section className={`flex-1 min-h-0 flex flex-col ${fill ? '' : 'overflow-y-auto'}`}>
    <header className="flex flex-wrap items-start justify-between gap-4 px-8 pt-6 pb-5 shrink-0">
      <div>
        <h1 className="page-title">{title}</h1>
        {lead && <p className="page-lead">{lead}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
    <div className={`px-8 pb-8 ${fill ? 'flex-1 min-h-0 flex flex-col' : ''}`}>{children}</div>
  </section>
)

export const CopyButton: React.FC<{ text: string | (() => Promise<string>); label: string; className?: string }> = ({ text, label, className = 'btn' }) => {
  const tr = useTr()
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(typeof text === 'string' ? text : await text())
      setState('copied')
    } catch {
      setState('failed')
    }
    setTimeout(() => setState('idle'), 2000)
  }
  return (
    <button type="button" className={className} onClick={copy}>
      {state === 'copied' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
      <span aria-live="polite">{state === 'copied' ? tr('Copied') : state === 'failed' ? tr('Could not copy') : label}</span>
    </button>
  )
}

export const Notice: React.FC<{ tone?: 'error' | 'warning' | 'success'; onDismiss?: () => void; children: React.ReactNode }> = ({ tone = 'warning', onDismiss, children }) => {
  const tr = useTr()
  const tones = {
    error: 'bg-rose-950/60 border-rose-800 text-rose-200',
    warning: 'bg-amber-950/40 border-amber-800 text-amber-200',
    success: 'bg-emerald-950/60 border-emerald-800 text-emerald-200'
  }
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${tones[tone]}`}>
      <div className="min-w-0 whitespace-pre-wrap break-words">{children}</div>
      {onDismiss && <button type="button" onClick={onDismiss} aria-label={tr('Dismiss')} className="shrink-0 rounded p-0.5 hover:bg-surface-800"><X className="w-4 h-4" /></button>}
    </div>
  )
}
