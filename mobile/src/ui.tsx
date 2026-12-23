import React, { useEffect, useRef, useState } from 'react'
import { Box, Boxes, Brain, Check, Cloud, Copy, Database, FlaskConical, HardDrive, Layers, Network, Search, Shield, Split, Users, Waypoints, Wrench, X, Zap, type LucideIcon } from 'lucide-react'
import logos from './data/logos.json'
import type { Basis } from './engine'
import { dbById } from './engine'

export const nf = new Intl.NumberFormat('en')
/** 1,234,567 as 1.23M: three digits are all an estimate deserves. */
export function short(value: number): string {
  if (!Number.isFinite(value)) return 'no limit'
  if (value >= 1e6) return `${+(value / 1e6).toPrecision(3)}M`
  if (value >= 1e4) return `${+(value / 1e3).toPrecision(3)}K`
  return nf.format(value >= 100 ? Math.round(value) : +value.toPrecision(2))
}
export function time(ms: number): string {
  if (!Number.isFinite(ms)) return 'too slow'
  if (ms >= 1000) return `${+(ms / 1000).toPrecision(2)} s`
  return `${ms >= 10 ? Math.round(ms) : +ms.toPrecision(2)} ms`
}

const LOGOS = logos as Record<string, string>
const DB_ICON: Record<string, LucideIcon> = { cache: Zap, 'message-broker': Waypoints, search: Search, storage: HardDrive, vector: Brain, ai: Brain, auth: Shield, devtools: Wrench, observability: Layers, workflow: Split, baas: Cloud, 'cloud-db': Cloud }
const DARK = /^(rust|denojs|django|flask|nextjs|astro|symfony|bash|lua|erlang|nimble|crystal|markdown|perl|express|fastify)-|^(apachekafka)-/

/** Brand logo when there is one, otherwise a line icon for the kind of thing it is. */
export function Logo({ id, kind, size = 22 }: { id: string; kind: 'tech' | 'db' | 'proxy' | 'users' | 'test' | 'layout'; size?: number }) {
  const file = LOGOS[id]
  if (file && (kind === 'tech' || kind === 'db' || kind === 'proxy')) return <img src={`./logos/${file}`} alt="" width={size} height={size} draggable={false} className={`shrink-0 object-contain ${DARK.test(file) ? 'logo-dark' : ''}`} style={{ width: size, height: size }} />
  const Icon = kind === 'users' ? Users : kind === 'proxy' ? Network : kind === 'test' ? FlaskConical : kind === 'layout' ? Boxes : kind === 'db' ? DB_ICON[dbById.get(id)?.category || ''] || Database : Box
  return <Icon size={size} strokeWidth={1.75} className="shrink-0 text-zinc-400" aria-hidden />
}

export function useCopy(): [boolean, (text: string) => Promise<boolean>] {
  const [done, setDone] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  return [done, async text => {
    let ok = true
    try { await navigator.clipboard.writeText(text) } catch {
      // Some web views have no clipboard API.
      const area = Object.assign(document.createElement('textarea'), { value: text })
      area.style.position = 'fixed'; document.body.append(area); area.select()
      ok = document.execCommand('copy'); area.remove()
    }
    setDone(ok); clearTimeout(timer.current); timer.current = window.setTimeout(() => setDone(false), 1800)
    return ok
  }]
}
export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, copy] = useCopy()
  return <button type="button" className="btn btn-quiet min-h-11 px-3" onClick={() => void copy(text)} aria-live="polite">{done ? <Check size={16} /> : <Copy size={16} />}{done ? 'Copied' : label}</button>
}
export function Code({ text, title }: { text: string; title?: string }) {
  return (
    <figure className="my-3 overflow-hidden rounded-lg border border-surface-700 bg-surface-900">
      <figcaption className="flex items-center justify-between gap-2 border-b border-surface-700 pl-3"><span className="truncate font-mono text-[13px] text-zinc-400">{title || 'Terminal'}</span><CopyButton text={text} /></figcaption>
      <pre tabIndex={0} className="overflow-x-auto p-3 font-mono text-[13px] leading-6 text-zinc-200"><code>{text}</code></pre>
    </figure>
  )
}

const BASIS: Record<Basis, string> = { measured: 'Measured', published: 'Published', borrowed: 'Borrowed', assumed: 'Assumed', yours: 'Yours' }
export function BasisTag({ basis }: { basis: Basis }) {
  const firm = basis === 'measured' || basis === 'published' || basis === 'yours'
  return <span className={`inline-block rounded border px-1.5 py-px text-xs font-semibold ${firm ? 'border-surface-650 text-zinc-300' : 'border-dashed border-amber-400/60 text-amber-300'}`}>{BASIS[basis]}</span>
}

/** Bottom sheet on phones, side panel on wide screens. Closes with Escape, the backdrop, a pull down or Back. */
export function Sheet({ title, onClose, children, footer }: { title: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const pull = useRef<number | null>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const dialog = ref.current!
    const before = document.activeElement as HTMLElement | null
    dialog.showModal()
    return () => { dialog.close(); before?.focus?.({ preventScroll: true }) }
  }, [])
  const drag = (event: React.PointerEvent) => { if (pull.current !== null) ref.current!.style.translate = `0 ${Math.max(0, event.clientY - pull.current)}px` }
  const drop = (event: React.PointerEvent) => {
    if (pull.current === null) return
    const distance = event.clientY - pull.current
    pull.current = null
    ref.current!.style.translate = ''
    if (distance > 90) close.current()
  }
  return (
    <dialog ref={ref} className="sheet" aria-label={typeof title === 'string' ? title : undefined} onCancel={event => { event.preventDefault(); close.current() }} onClick={event => { if (event.target === ref.current) close.current() }}>
      <div className="sheet-body">
        <header className="sheet-head" onPointerDown={event => { if ((event.target as HTMLElement).closest('button')) return; pull.current = event.clientY; event.currentTarget.setPointerCapture(event.pointerId) }} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}>
          <span className="sheet-grip" aria-hidden />
          <h2 className="min-w-0 flex-1 text-lg font-bold">{title}</h2>
          <button type="button" className="btn btn-quiet btn-icon size-11" aria-label="Close" onClick={onClose}><X size={20} /></button>
        </header>
        <div className="sheet-scroll">{children}</div>
        {footer && <footer className="border-t border-surface-700 px-4 py-3">{footer}</footer>}
      </div>
    </dialog>
  )
}
