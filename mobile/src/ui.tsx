import React, { useEffect, useRef, useState } from 'react'
import { Box, Boxes, Brain, Check, Cloud, Copy, Database, FlaskConical, HardDrive, House, Layers, Minus, Network, Plus, Search, Server, Shield, Split, Users, Waypoints, Wrench, X, Zap, type LucideIcon } from 'lucide-react'
import logos from './data/logos.json'
import type { Basis } from './engine'
import { dbById } from './engine'
import type { Host } from './data/planning'

export { nf, rate, short, time } from './format'
import { nf } from './format'

const LOGOS = logos as Record<string, string>
const DB_ICON: Record<string, LucideIcon> = { cache: Zap, 'message-broker': Waypoints, search: Search, storage: HardDrive, vector: Brain, ai: Brain, auth: Shield, devtools: Wrench, observability: Layers, workflow: Split, baas: Cloud, 'cloud-db': Cloud }
const DARK = /^(rust|denojs|django|flask|nextjs|astro|symfony|bash|lua|erlang|nimble|crystal|markdown|perl|express|fastify|goose)-|^(apachekafka)-|^(ollama|temporal|planetscale|keycloak|vercel|railway|render|flydotio|ovh|scaleway|heroku|amazonwebservices)-/

/** Brand logo when there is one, otherwise a line icon for the kind of thing it is. */
export function Logo({ id, kind, size = 22 }: { id: string; kind: 'tech' | 'db' | 'proxy' | 'users' | 'test' | 'layout'; size?: number }) {
  const file = LOGOS[id]
  if (file && (kind === 'tech' || kind === 'db' || kind === 'proxy')) return <img src={`./logos/${file}`} alt="" width={size} height={size} draggable={false} className={`shrink-0 object-contain ${DARK.test(file) ? 'logo-dark' : ''}`} style={{ width: size, height: size }} />
  const Icon = kind === 'users' ? Users : kind === 'proxy' ? Network : kind === 'test' ? FlaskConical : kind === 'layout' ? Boxes : kind === 'db' ? DB_ICON[dbById.get(id)?.category || ''] || Database : Box
  return <Icon size={size} strokeWidth={1.75} className="shrink-0 text-zinc-400" aria-hidden />
}

export function HostLogo({ host, size = 22 }: { host?: Host; size?: number }) {
  if (host?.logo) return <img src={`./logos/${host.logo}`} alt="" width={size} height={size} draggable={false} className={`shrink-0 object-contain ${DARK.test(host.logo) ? 'logo-dark' : ''}`} style={{ width: size, height: size }} />
  const Icon = host?.kind === 'self' ? House : Server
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

/** A number you can type. It keeps what you type until it is a usable number, and shows thousands apart when you leave. */
export function NumberField({ label, value, min, max, onChange, onDone, className = 'w-32', placeholder }: { label: string; value: number | undefined; min: number; max: number; onChange: (value: number | undefined) => void; onDone?: () => void; className?: string; placeholder?: string }) {
  const [draft, setDraft] = useState<string | null>(null)
  const read = (text: string) => { const number = Number(text.replace(/[,\s_]/g, '')); return text.trim() && Number.isFinite(number) ? number : undefined }
  return <input className={`field text-right tabular-nums ${className}`} type="text" inputMode={min < 1 ? 'decimal' : 'numeric'} autoComplete="off" enterKeyHint="done" aria-label={label} placeholder={placeholder}
    value={draft ?? (value === undefined ? '' : nf.format(value))} onFocus={event => { const input = event.currentTarget; requestAnimationFrame(() => input.select()) }}
    onChange={event => { const text = event.target.value; setDraft(text); const number = read(text); if (number !== undefined && number >= min && number <= max) onChange(number); else if (!text.trim() && placeholder) onChange(undefined) }}
    onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }}
    onBlur={() => { const number = draft === null ? undefined : read(draft); if (number !== undefined && (number < min || number > max)) onChange(Math.min(max, Math.max(min, number))); setDraft(null); onDone?.() }} />
}

export function Stepper({ label, value, onChange, max = 1024 }: { label: string; value: number; onChange: (value: number) => void; max?: number }) {
  // 1, 2, 3, 4, 6, 8, 12, 16 …: small steps at first, then faster.
  const up = value < 4 ? value + 1 : value + 2 ** Math.floor(Math.log2(value) - 1)
  const down = value <= 4 ? value - 1 : value - 2 ** Math.floor(Math.log2(value - 1) - 1)
  return <div className="flex min-h-14 items-center justify-between gap-3"><span className="font-semibold">{label}</span><span className="stepper"><button type="button" aria-label={`Fewer: ${label}`} disabled={value <= 1} onClick={() => onChange(Math.max(1, down))}><Minus size={18} /></button><output className="px-2 font-bold tabular-nums">{value}</output><button type="button" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, up))}><Plus size={18} /></button></span></div>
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
  const pressed = useRef(false)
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
    <dialog ref={ref} className="sheet" onPointerDownCapture={() => { pressed.current = true }}
      // The tap that opened the sheet ends in a click on whatever lies under the finger now. Keyboard clicks have detail 0.
      onClickCapture={event => { if (!pressed.current && event.detail > 0) { event.preventDefault(); event.stopPropagation() } }} aria-label={typeof title === 'string' ? title : undefined} onCancel={event => { event.preventDefault(); close.current() }} onClick={event => { if (event.target === ref.current) close.current() }}>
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
