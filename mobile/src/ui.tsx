import React, { useEffect, useRef, useState } from 'react'
import { Activity, Bot, Box, Boxes, Brain, Building2, Cable, Check, CircleAlert, Clock, Cloud, CloudLightning, CloudOff, Coffee, Coins, Copy, CreditCard, Database, FlaskConical, Globe, GraduationCap, HardDrive, HardHat, House, KeyRound, Layers, Lock, Megaphone, MessageSquare, Minus, Moon, Network, Plug, Plus, Radio, RadioTower, Rocket, SatelliteDish, Search, Server, ServerCog, Shield, ShieldAlert, Shuffle, Signal, SignalLow, Smartphone, Split, Sprout, TrendingUp, TriangleAlert, Unplug, UserCog, Users, Waypoints, Wifi, Wrench, X, Zap, ZapOff, type LucideIcon } from 'lucide-react'
import logos from './data/logos.json'
import type { Basis, NodeKind } from '../../src/planner/engine'
import { dbById } from '../../src/planner/engine'
import { conditionById, groupById, netById, type Icon } from '../../src/planner/data/environment'
import type { Host } from '../../src/planner/data/hosts'
import { serviceById, type ServiceGroup } from '../../src/planner/data/services'

export { brief, nf, percent, rate, short, time } from '../../src/planner/format'
import { nf } from '../../src/planner/format'

const LOGOS = logos as Record<string, string>
const DB_ICON: Record<string, LucideIcon> = { cache: Zap, 'message-broker': Waypoints, search: Search, storage: HardDrive, vector: Brain, ai: Brain, auth: Shield, devtools: Wrench, observability: Layers, workflow: Split, baas: Cloud, 'cloud-db': Cloud }
const DARK = /^(rust|denojs|django|flask|nextjs|astro|symfony|bash|lua|erlang|nimble|crystal|markdown|perl|express|fastify|goose)-|^(apachekafka)-|^(ollama|temporal|planetscale|keycloak|vercel|railway|render|flydotio|ovh|scaleway|heroku|amazonwebservices)-|^(resend|paypal|pusher|livekit|mapbox|sentry|betterstack|posthog|datadog|cloudinary|algolia)-/
const SERVICE_ICON: Record<ServiceGroup, LucideIcon> = { edge: Globe, gate: Split, files: HardDrive, login: KeyRound, message: MessageSquare, money: CreditCard, live: RadioTower, find: Search, watch: Activity, ship: Rocket }

const AROUND: Record<Icon, LucideIcon> = { users: Users, phone: Smartphone, office: Building2, school: GraduationCap, field: HardHat, globe: Globe, plug: Plug, sensor: Radio, bot: Bot, admin: UserCog, cable: Cable, wifi: Wifi, crowd: Coffee, signal: Signal, weak: SignalLow, satellite: SatelliteDish, mix: Shuffle, sale: Megaphone, growth: TrendingUp, clock: Clock, moon: Moon, power: ZapOff, line: Unplug, attack: ShieldAlert, coin: Coins, offline: CloudOff, lock: Lock, card: CreditCard, learn: Sprout, storm: CloudLightning }

/** Brand logo when there is one, otherwise a line icon for the kind of thing it is. */
export function Logo({ id, kind, size = 22 }: { id: string; kind: NodeKind | 'test' | 'layout'; size?: number }) {
  const service = kind === 'svc' ? serviceById.get(id) : undefined
  const file = service ? service.logo : LOGOS[id]
  if (file && (kind === 'tech' || kind === 'db' || kind === 'proxy' || kind === 'svc')) return <img src={`./logos/${file}`} alt="" width={size} height={size} draggable={false} className={`shrink-0 object-contain ${DARK.test(file) ? 'logo-dark' : ''}`} style={{ width: size, height: size }} />
  const Icon = kind === 'users' || kind === 'net' || kind === 'env' ? AROUND[(kind === 'users' ? groupById : kind === 'net' ? netById : conditionById).get(id)?.icon ?? 'users'] : kind === 'svc' ? (service ? (id === 'ai-api' ? Brain : SERVICE_ICON[service.group]) : Cloud) : kind === 'proxy' ? Network : kind === 'test' ? FlaskConical : kind === 'layout' ? Boxes : kind === 'db' ? DB_ICON[dbById.get(id)?.category || ''] || Database : Box
  return <Icon size={size} strokeWidth={1.75} className="shrink-0 text-zinc-400" aria-hidden />
}

export function HostLogo({ host, size = 22 }: { host?: Host; size?: number }) {
  if (host?.logo) return <img src={`./logos/${host.logo}`} alt="" width={size} height={size} draggable={false} className={`shrink-0 object-contain ${DARK.test(host.logo) ? 'logo-dark' : ''}`} style={{ width: size, height: size }} />
  const Icon = host?.kind === 'custom' ? ServerCog : host?.kind === 'managed' ? Database : host?.home ? House : Server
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
  return <input className={`field tabular-nums ${className.includes('text-center') ? '' : 'text-right'} ${className}`} type="text" inputMode={min < 1 ? 'decimal' : 'numeric'} autoComplete="off" enterKeyHint="done" aria-label={label} placeholder={placeholder}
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

/** A size with minus and plus along a list, or any number you type. */
export function SizeField({ label, value, sizes, min, max, onChange, onDone }: { label: string; value: number; sizes: number[]; min: number; max: number; onChange: (value: number) => void; onDone?: () => void }) {
  const [less, more] = [sizes.filter(size => size < value).at(-1), sizes.find(size => size > value)]
  return <div className="min-w-0"><span className="block font-semibold">{label}</span><span className="stepper stepper-wide mt-1"><button type="button" aria-label={`Less: ${label}`} disabled={less === undefined} onClick={() => onChange(less!)}><Minus size={18} /></button><NumberField label={label} className="w-full min-w-0 text-center text-xl font-bold" value={value} min={min} max={max} onChange={next => { if (next !== undefined) onChange(next) }} onDone={onDone} /><button type="button" aria-label={`More: ${label}`} disabled={more === undefined} onClick={() => onChange(more!)}><Plus size={18} /></button></span></div>
}
/** A setting with its name on the left. */
export const Field = ({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) => <div className="flex min-h-14 items-center justify-between gap-3 py-2"><span className="min-w-0"><span className="block font-semibold">{label}</span>{hint && <span className="block text-sm text-zinc-400">{hint}</span>}</span>{children}</div>
export const H = ({ children }: { children: React.ReactNode }) => <h3 className="mt-6 font-bold">{children}</h3>
export const Bar = ({ name, value, share, hot }: { name: string; value: string; share: number; hot?: 'warm' | 'full' }) => <li className="bar-row"><span className="truncate font-semibold">{name}</span><span className={`tabular-nums ${hot === 'full' ? 'text-rose-300' : hot === 'warm' ? 'text-amber-300' : 'text-zinc-300'}`}>{value}</span><span className="bar" data-hot={hot} style={{ width: `${Math.max(0.6, Math.min(1, share) * 100)}%` }} /></li>
export const Mark = ({ state, label }: { state: 'good' | 'fair' | 'poor'; label: string }) => { const Icon = state === 'good' ? Check : state === 'fair' ? TriangleAlert : CircleAlert; return <span className={`flex shrink-0 items-center gap-1.5 text-sm font-semibold ${state === 'poor' ? 'text-rose-300' : state === 'fair' ? 'text-amber-300' : 'text-zinc-200'}`}><Icon size={16} aria-hidden />{label}</span> }

export function Range({ label, hint, value, min, max, step = 1, text, onChange, onDone }: { label: string; hint?: string; value: number; min: number; max: number; step?: number; text: string; onChange: (value: number) => void; onDone?: () => void }) {
  return <label className="block py-2"><span className="flex justify-between gap-3"><span className="font-semibold">{label}</span><output className="font-bold tabular-nums">{text}</output></span>{hint && <span className="block text-sm text-zinc-400">{hint}</span>}<input className="slider" type="range" min={min} max={max} step={step} value={value} aria-valuetext={text} onChange={event => onChange(+event.target.value)} onPointerUp={onDone} /></label>
}

/** One of a few, next to each other. */
export const Segments = <T extends string>({ label, value, options, onChange, className = '' }: { label: string; value: T; options: ReadonlyArray<readonly [T, string]>; onChange: (value: T) => void; className?: string }) => <div className={`segments ${className}`} role="group" aria-label={label}>{options.map(([id, name]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{name}</button>)}</div>
export const Chips = <T extends string>({ label, value, options, onChange }: { label: string; value: T | undefined; options: ReadonlyArray<readonly [T, string]>; onChange: (value: T) => void }) => <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={label}>{options.map(([id, name]) => <button key={id} type="button" className="chip" aria-pressed={value === id} onClick={() => onChange(id)}>{name}</button>)}</div>

const BASIS: Record<Basis, string> = { measured: 'Measured', published: 'Published', borrowed: 'Borrowed', assumed: 'Assumed', yours: 'Yours' }
export function BasisTag({ basis }: { basis: Basis }) {
  const firm = basis === 'measured' || basis === 'published' || basis === 'yours'
  return <span className={`inline-block rounded border px-1.5 py-px text-xs font-semibold ${firm ? 'border-surface-650 text-zinc-300' : 'border-dashed border-amber-400/60 text-amber-300'}`}>{BASIS[basis]}</span>
}

/** Bottom sheet on phones, side panel on wide screens. Closes with Escape, the backdrop, a pull down or Back. */
export function Sheet({ title, onClose, children, footer, page }: { title: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; /** Another value starts at the top again. */ page?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  useEffect(() => { scroll.current!.scrollTop = 0 }, [page])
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
        <div ref={scroll} className="sheet-scroll">{children}</div>
        {footer && <footer className="border-t border-surface-700 px-4 py-3">{footer}</footer>}
      </div>
    </dialog>
  )
}
