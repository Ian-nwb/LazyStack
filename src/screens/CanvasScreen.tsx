import React, { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Download, Gauge, LayoutGrid, Maximize2, Minus, Plus, Search, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react'
import type { ProjectSettings } from '../types'
import { DATABASE_CATALOG } from '../data/databases'
import { TECH_CATALOG } from '../data/frameworks'
import { useTr } from '../i18n'
import { Canvas, PART_MIME, type CanvasHandle } from '../planner/Canvas'
import { PlannerHostLogo, PlannerLogo } from '../planner/Logo'
import { advice, cost, costText, downtime, effort, goals as checkGoals, groups, ranges, uptime } from '../planner/analysis'
import { PROXIES } from '../planner/data/databases'
import { CONDITIONS, DEVICES, GROUPS, NETS, conditionById, netById } from '../planner/data/environment'
import { HOSTS, newServer, offers, ownHost } from '../planner/data/hosts'
import { PLACES, WORLD, cityOf } from '../planner/data/places'
import { APIS, FORMATS, HTTPS, LIVES } from '../planner/data/protocols'
import { SERVICES, serviceById } from '../planner/data/services'
import { nativeApp, serviceOf } from '../planner/data/planning'
import { Select } from '../components/Select'
import {
  MAX_RPS, busiestRps, crowds, findHost, hostOf, isServerless,
  nodeName, roleOf, solve, trafficOf,
  type Basis, type NodeKind, type Result, type Scenario, type Stack, type StackNode
} from '../planner/engine'
import { diagram, loadTest, markdown } from '../planner/export'
import { brief, percent, short, time } from '../planner/format'
import { fromProject } from '../planner/fromProject'
import { journey } from '../planner/journey'
import { MAX_SERVERS, addPart, arrange, canLink, cityFor, countedBy, linkEither, netsOf, newId, settle, withAmount, withNet, withNode, withUser, withoutNode, type Part } from '../planner/model'
import { effects } from '../planner/outlook'
import { DESKTOP_MAX_PARTS, type ProjectPlan } from '../planner/projectPlan'
import { applyCanvasChange } from '../planner/toProject'

interface Props {
  settings: ProjectSettings & { plan?: ProjectPlan }
  onChange: (next: ProjectSettings) => void
  onNotice?: (message: string) => void
}

type PanelMode = 'none' | 'node' | 'edge' | 'estimate' | 'add'

const BASIS_LABEL: Record<Basis, string> = {
  measured: 'Measured',
  published: 'Published',
  borrowed: 'Borrowed',
  assumed: 'Assumed',
  yours: 'Yours'
}

function downloadFile(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function svgToPngBlob(svg: string): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const img = new Image()
    img.decoding = 'async'
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('Could not render SVG'))
      img.src = url
    })
    const width = Math.max(1, img.naturalWidth || Number(svg.match(/\bwidth="([\d.]+)"/)?.[1]) || 800)
    const height = Math.max(1, img.naturalHeight || Number(svg.match(/\bheight="([\d.]+)"/)?.[1]) || 600)
    const scale = Math.max(1, Math.min(2, 4096 / Math.max(width, height)))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Could not create canvas')
    ctx.fillStyle = '#fafafa'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.scale(scale, scale)
    ctx.drawImage(img, 0, 0, width, height)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('Could not encode PNG'))), 'image/png')
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function downloadPng(filename: string, svg: string) {
  const blob = await svgToPngBlob(svg)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function stepUp(value: number, max: number) {
  return Math.min(max, value < 4 ? value + 1 : value + 2 ** Math.floor(Math.log2(value) - 1))
}
function stepDown(value: number) {
  return Math.max(1, value <= 4 ? value - 1 : value - 2 ** Math.floor(Math.log2(value - 1) - 1))
}

const StepperRow: React.FC<{ label: string; value: number; max?: number; onChange: (value: number) => void }> = ({ label, value, max = 1024, onChange }) => (
  <div className="flex items-center justify-between gap-2 py-1.5">
    <span className="text-xs font-semibold text-zinc-300">{label}</span>
    <span className="inline-grid grid-cols-[28px_minmax(36px,auto)_28px] items-center rounded-md border border-surface-650 bg-surface-950 text-center">
      <button type="button" className="h-7 grid place-items-center hover:bg-surface-800 disabled:opacity-35" disabled={value <= 1} onClick={() => onChange(stepDown(value))} aria-label={`Fewer ${label}`}>
        <Minus className="w-3.5 h-3.5" />
      </button>
      <output className="px-1.5 text-xs font-bold tabular-nums">{value}</output>
      <button type="button" className="h-7 grid place-items-center hover:bg-surface-800 disabled:opacity-35" disabled={value >= max} onClick={() => onChange(stepUp(value, max))} aria-label={`More ${label}`}>
        <Plus className="w-3.5 h-3.5" />
      </button>
    </span>
  </div>
)

const BasisBadge: React.FC<{ basis?: Basis; tr: (s: string) => string }> = ({ basis, tr }) => {
  if (!basis) return null
  const firm = basis === 'measured' || basis === 'published' || basis === 'yours'
  return (
    <span className={`inline-block rounded border px-1.5 py-px text-[11px] font-semibold ${firm ? 'border-surface-650 text-zinc-300' : 'border-dashed border-amber-400/60 text-amber-300'}`}>
      {tr(BASIS_LABEL[basis])}
    </span>
  )
}

const PART_GROUPS = ['all', 'Apps', 'Databases', 'Gateways', 'Services', 'Users', 'Networks', 'Conditions'] as const
type PartGroup = typeof PART_GROUPS[number]

interface CatalogEntry { id: string; kind: NodeKind; ref: string; name: string; group: Exclude<PartGroup, 'all'> }

function buildCatalog(): CatalogEntry[] {
  return [
    ...TECH_CATALOG.map(t => ({ id: `tech:${t.id}`, kind: 'tech' as const, ref: t.id, name: t.name, group: 'Apps' as const })),
    ...DATABASE_CATALOG.map(d => ({ id: `db:${d.id}`, kind: 'db' as const, ref: d.id, name: d.name, group: 'Databases' as const })),
    ...PROXIES.map(p => ({ id: `proxy:${p.id}`, kind: 'proxy' as const, ref: p.id, name: p.name, group: 'Gateways' as const })),
    ...SERVICES.map(s => ({ id: `svc:${s.id}`, kind: 'svc' as const, ref: s.id, name: s.name, group: 'Services' as const })),
    ...GROUPS.map(g => ({ id: `users:${g.id}`, kind: 'users' as const, ref: g.id, name: g.name, group: 'Users' as const })),
    ...NETS.map(n => ({ id: `net:${n.id}`, kind: 'net' as const, ref: n.id, name: n.name, group: 'Networks' as const })),
    ...CONDITIONS.map(c => ({ id: `env:${c.id}`, kind: 'env' as const, ref: c.id, name: c.name, group: 'Conditions' as const }))
  ]
}

export const CanvasScreen: React.FC<Props> = ({ settings, onChange, onNotice }) => {
  const tr = useTr()
  const canvasRef = useRef<CanvasHandle>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [across, setAcross] = useState(5)
  const [linking, setLinking] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null)
  const [panel, setPanel] = useState<PanelMode>('none')
  const [partQuery, setPartQuery] = useState('')
  const [partGroup, setPartGroup] = useState<PartGroup>('all')
  const [warnings, setWarnings] = useState<string[]>([])
  const [exportOpen, setExportOpen] = useState(false)
  const exportRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!exportOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (!exportRef.current?.contains(event.target as Node)) setExportOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExportOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [exportOpen])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const update = () => setAcross(Math.max(3, Math.floor((el.clientWidth - 40) / 172)))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Build planner view directly from ProjectSettings without mutating settings.
  const plannerStack = useMemo(() => fromProject(settings, across), [settings, across])
  const result = useMemo<Result>(() => solve(plannerStack), [plannerStack])
  const outlookList = useMemo(() => effects(plannerStack, result), [plannerStack, result])
  const aroundMap = useMemo(() => new Map(outlookList.map(item => [item.id, item])), [outlookList])
  const price = useMemo(() => cost(plannerStack, result), [plannerStack, result])
  const up = useMemo(() => uptime(plannerStack, result), [plannerStack, result])
  const work = useMemo(() => effort(plannerStack, result), [plannerStack, result])

  // Likely ranges are expensive on large stacks; compute only while the Estimate panel is open.
  const likelyRanges = useMemo(() => (panel === 'estimate' ? ranges(plannerStack, result) : null), [panel, plannerStack, result])
  const goalChecks = useMemo(() => (likelyRanges ? checkGoals(plannerStack, result, likelyRanges) : []), [plannerStack, result, likelyRanges])
  const tips = useMemo(() => (panel === 'estimate' ? advice(plannerStack, result) : []), [panel, plannerStack, result])
  const journeyLater = useMemo(() => (panel === 'estimate' && result.connected ? journey(plannerStack, result) : []), [panel, plannerStack, result])
  const journeyFirst = useMemo(() => (panel === 'estimate' && result.connected ? journey(plannerStack, result, undefined, true) : []), [panel, plannerStack, result])

  const catalog = useMemo(buildCatalog, [])
  const partCounts = useMemo(() => {
    const counts: Record<PartGroup, number> = { all: catalog.length, Apps: 0, Databases: 0, Gateways: 0, Services: 0, Users: 0, Networks: 0, Conditions: 0 }
    for (const item of catalog) counts[item.group]++
    return counts
  }, [catalog])
  const filteredParts = useMemo(() => {
    const q = partQuery.trim().toLowerCase()
    return catalog.filter(item => {
      if (partGroup !== 'all' && item.group !== partGroup) return false
      if (!q) return true
      return item.name.toLowerCase().includes(q) || item.group.toLowerCase().includes(q) || item.ref.toLowerCase().includes(q)
    })
  }, [catalog, partGroup, partQuery])

  const commitStack = (nextRaw: Stack, nextSelected?: string | null) => {
    const next = settle(nextRaw)
    const outcome = applyCanvasChange(settings, plannerStack, next)
    setWarnings(outcome.warnings)
    if (outcome.warnings.length && onNotice) onNotice(outcome.warnings[0])
    onChange(outcome.settings)
    if (nextSelected !== undefined) setSelectedId(nextSelected)
  }

  const handleMove = (id: string, x: number, y: number) => {
    commitStack(withNode(plannerStack, id, { x, y }))
  }

  const handleLink = (from: string, to: string) => {
    const next = linkEither(plannerStack, from, to)
    if (typeof next === 'string') {
      setWarnings([next])
      onNotice?.(next)
      return false
    }
    commitStack(next)
    return true
  }

  const handleAddPart = (part: Part, at?: { x: number; y: number }, onto?: string) => {
    const added = addPart(plannerStack, part, at, onto, DESKTOP_MAX_PARTS)
    if (added.problem) {
      setWarnings([added.problem])
      onNotice?.(added.problem)
      return
    }
    if (added.stack) {
      const outcome = applyCanvasChange(settings, plannerStack, settle(added.stack))
      setWarnings(outcome.warnings)
      if (outcome.warnings.length && onNotice) onNotice(outcome.warnings[0])
      onChange(outcome.settings)
      setSelectedId(null)
    } else if (added.id) {
      setSelectedId(added.id)
      setPanel('node')
    }
  }

  const handleDeleteNode = (id: string) => {
    const node = plannerStack.nodes.find(n => n.id === id)
    if (!node) return
    if (node.kind === 'users' && plannerStack.nodes.filter(n => n.kind === 'users').length <= 1) {
      const msg = tr('At least one group of users is required.')
      setWarnings([msg])
      onNotice?.(msg)
      return
    }
    commitStack(withoutNode(plannerStack, id), null)
    if (selectedId === id) { setSelectedId(null); setPanel('none') }
  }

  const handleOpenNode = (id: string) => {
    setSelectedId(id)
    setSelectedEdgeId(null)
    setPanel('node')
  }

  const handleOpenEdge = (id: string) => {
    setSelectedEdgeId(id)
    setSelectedId(null)
    setPanel('edge')
  }

  const traffic = trafficOf(plannerStack)
  const currentTrafficValue = traffic.by === 'users' ? Math.round(traffic.daily) : Math.round(plannerStack.scenario.rps)

  const setTrafficValue = (value: number) => {
    const safe = Math.max(1, value)
    if (traffic.by === 'users') {
      const nextScenario: Scenario = { ...plannerStack.scenario, traffic: { ...traffic, daily: Math.min(1e9, safe) } }
      const nextStack = { ...plannerStack, scenario: nextScenario }
      commitStack({ ...nextStack, scenario: { ...nextScenario, rps: Math.min(MAX_RPS, Math.max(1, busiestRps(nextStack))) } })
    } else {
      commitStack({ ...plannerStack, scenario: { ...plannerStack.scenario, rps: Math.min(MAX_RPS, safe), traffic: { ...traffic, by: 'rps' } } })
    }
  }

  const toggleCountBy = (by: 'users' | 'rps') => {
    const next = countedBy(plannerStack, by)
    if (next) commitStack(next)
  }

  const setStackHost = (hostId: string | undefined, place?: string) => {
    const nextPlace = hostId ? (cityFor(plannerStack, hostId, place ?? plannerStack.scenario.place, []) ?? undefined) : undefined
    commitStack({ ...plannerStack, scenario: { ...plannerStack.scenario, host: hostId, place: nextPlace } })
  }

  const addCustomServer = () => {
    const mine = plannerStack.scenario.mine ?? []
    if (mine.length >= MAX_SERVERS) return
    let n = 1
    while (mine.some(s => s.name === (n === 1 ? 'My server' : `My server ${n}`))) n++
    const server = newServer(`my-${newId()}`, n === 1 ? 'My server' : `My server ${n}`)
    commitStack({ ...plannerStack, scenario: { ...plannerStack.scenario, mine: [...mine, server], host: server.id, place: undefined } })
  }

  const allHosts = [...HOSTS, ...(plannerStack.scenario.mine ?? []).map(ownHost)]
  const stackHostOptions = allHosts.filter(h =>
    h.kind !== 'managed' && (h.kind !== 'serverless' || h.id === plannerStack.scenario.host)
  )
  const hostGroups = useMemo(() => groups(plannerStack, result), [plannerStack, result])
  const strandedIds = useMemo(() => new Set(hostGroups.flatMap(g => g.stranded.map(n => n.id))), [hostGroups])
  const strandedNames = useMemo(() => hostGroups.flatMap(g => g.stranded.map(n => nodeName(n))), [hostGroups])
  const stackHost = findHost(plannerStack, plannerStack.scenario.host)
  const stackPlaces = stackHost && !stackHost.home && stackHost.at !== 'edge'
    ? PLACES.filter(p => offers(stackHost, p.id))
    : []
  const selectedNode = selectedId ? plannerStack.nodes.find(n => n.id === selectedId) : undefined
  const selectedEdge = selectedEdgeId ? plannerStack.edges.find(e => e.id === selectedEdgeId) : undefined
  const bottleneck = result.bottleneck ? plannerStack.nodes.find(n => n.id === result.bottleneck) : undefined
  const projectTitle = settings.projectName || 'LazyStack project'

  const renderNodeInspector = (node: StackNode) => {
    const info = result.nodes[node.id]
    const role = roleOf(node)
    const outside = node.kind === 'users' || node.kind === 'net' || node.kind === 'env' || node.kind === 'svc'
    const native = role === 'client' && nativeApp(node.ref)
    const provided = node.kind === 'db' && serviceOf(node.ref).managed
    const currentHost = outside || provided || native ? undefined : findHost(plannerStack, node.host)
    const hostOptions = allHosts.filter(h =>
      h.runs
        ? h.runs.includes(node.ref)
        : h.kind !== 'serverless' || ['server', 'job', 'client'].includes(role)
    )
    const effectiveHost = outside || provided || native ? undefined : hostOf(plannerStack, node)
    const availablePlaces = node.kind === 'svc' || provided
      ? PLACES
      : effectiveHost && !effectiveHost.home && effectiveHost.at !== 'edge'
        ? PLACES.filter(p => offers(effectiveHost, p.id))
        : []

    return (
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <PlannerLogo id={node.ref} kind={node.kind} size={26} />
            <div className="min-w-0">
              <div className="font-bold text-sm truncate">{nodeName(node)}</div>
              <div className="text-xs text-zinc-400 tabular-nums">
                {info?.arriving ? `${short(info.arriving)}/s` : tr('no traffic')}
                {!outside && info?.arriving && Number.isFinite(info.capacity) ? ` · ${percent(info.load)} ${tr('busy')}` : ''}
                {info?.open >= 1 ? ` · ${brief(info.open)} ${tr('open')}` : ''}
              </div>
            </div>
          </div>
          <BasisBadge basis={info?.speed?.basis} tr={tr} />
        </div>

        {!outside && (
          <div className="space-y-2 border-t border-surface-750 pt-3">
            {role === 'client' ? (
              <p className="text-[11px] leading-relaxed text-zinc-400">{tr("Runs on the user's device; adds no server load.")}</p>
            ) : !isServerless(plannerStack, node) && (
              <>
                <StepperRow label={tr('Copies')} value={node.copies} onChange={copies => commitStack(withNode(plannerStack, node.id, { copies }))} />
                <StepperRow label={tr('Cores')} value={node.cores} max={256} onChange={cores => commitStack(withNode(plannerStack, node.id, { cores }))} />
              </>
            )}
            {role === 'cache' && (
              <label className="block py-1">
                <span className="flex justify-between text-xs font-semibold text-zinc-300">
                  <span>{tr('Cache hit rate')}</span>
                  <span className="tabular-nums">{Math.round((node.hit ?? 0.8) * 100)}%</span>
                </span>
                <input
                  type="range" min={0} max={99} value={Math.round((node.hit ?? 0.8) * 100)}
                  onChange={e => commitStack(withNode(plannerStack, node.id, { hit: Number(e.target.value) / 100 }))}
                  className="w-full accent-zinc-100 mt-1"
                />
              </label>
            )}
            {!native && (provided ? (
              <p className="text-[11px] leading-relaxed text-zinc-400 pt-1">{tr('Managed by its provider.')}</p>
            ) : (
              <label className="block pt-1">
                <span className="block text-xs font-semibold text-zinc-300 mb-1">{tr('Runs on')}</span>
                <Select
                  className="field w-full text-xs"
                  aria-label={tr('Runs on')}
                  value={currentHost?.id ?? ''}
                  onChange={hostVal => {
                    const hostId = hostVal || undefined
                    const place = hostId ? cityFor(plannerStack, hostId, node.place ?? plannerStack.scenario.place, []) : undefined
                    commitStack(withNode(plannerStack, node.id, { host: hostId, place }))
                  }}
                  options={[
                    { value: '', label: `${tr('Project default')}${plannerStack.scenario.host ? ` (${allHosts.find(h => h.id === plannerStack.scenario.host)?.name ?? ''})` : ''}` },
                    ...hostOptions.map(h => ({ value: h.id, label: h.name }))
                  ]}
                />
                {strandedIds.has(node.id) && effectiveHost && (
                  <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{tr('Cannot run on')} {effectiveHost.name}. {tr('Pick a compatible host or change the project default host.')}</span>
                  </p>
                )}
              </label>
            ))}
            {availablePlaces.length > 0 && (
              <label className="block pt-1">
                <span className="block text-xs font-semibold text-zinc-300 mb-1">{tr('City')}</span>
                <Select
                  className="field w-full text-xs"
                  aria-label={tr('City')}
                  value={node.place ?? ''}
                  onChange={place => commitStack(withNode(plannerStack, node.id, { place: place || undefined }))}
                  options={[
                    { value: '', label: tr('Default city') },
                    ...availablePlaces.map(p => ({ value: p.id, label: p.city }))
                  ]}
                />
              </label>
            )}
            {role !== 'client' && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="block">
                  <span className="block text-[11px] font-semibold text-zinc-400 mb-1">{tr('req/s per core')}</span>
                  <input
                    type="number" min={0} placeholder={tr('Auto')}
                    className="field w-full text-xs tabular-nums"
                    value={node.perCore ?? ''}
                    onChange={e => {
                      const n = Number(e.target.value)
                      commitStack(withNode(plannerStack, node.id, { perCore: e.target.value && Number.isFinite(n) ? Math.max(0.1, n) : undefined }))
                    }}
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] font-semibold text-zinc-400 mb-1">{tr('Work (ms)')}</span>
                  <input
                    type="number" min={0} step="0.1" placeholder={tr('Auto')}
                    className="field w-full text-xs tabular-nums"
                    value={node.work ?? ''}
                    onChange={e => {
                      const n = Number(e.target.value)
                      commitStack(withNode(plannerStack, node.id, { work: e.target.value && Number.isFinite(n) ? Math.max(0, n) : undefined }))
                    }}
                  />
                </label>
              </div>
            )}
          </div>
        )}

        {node.kind === 'users' && (() => {
          const crowd = crowds(plannerStack).find(c => c.node.id === node.id)
          const currentNets = netsOf(plannerStack, node.id)
          return (
            <div className="space-y-2.5 border-t border-surface-750 pt-3">
              <label className="block">
                <span className="block text-xs font-semibold text-zinc-300 mb-1">{traffic.by === 'users' ? tr('People per day') : tr('Requests/s')}</span>
                <input
                  type="number" min={1} className="field w-full text-xs tabular-nums"
                  value={Math.round(crowd ? (traffic.by === 'users' ? crowd.daily : crowd.load.calls) : 0)}
                  onChange={e => commitStack(withAmount(plannerStack, node.id, Math.max(1, Number(e.target.value) || 1)))}
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-zinc-300 mb-1">{tr('Where')}</span>
                <Select
                  className="field w-full text-xs"
                  aria-label={tr('Where')}
                  value={node.place ?? WORLD}
                  onChange={place => commitStack(withUser(plannerStack, node.id, { place }))}
                  options={[
                    { value: WORLD, label: tr('All over the world') },
                    ...PLACES.map(p => ({ value: p.id, label: p.city }))
                  ]}
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-zinc-300 mb-1">{tr('Network')}</span>
                <Select
                  className="field w-full text-xs"
                  aria-label={tr('Network')}
                  value={currentNets[0]?.ref ?? ''}
                  onChange={net => commitStack(withNet(plannerStack, node.id, net || undefined))}
                  options={[
                    { value: '', label: tr('None') },
                    ...NETS.map(n => ({ value: n.id, label: n.name }))
                  ]}
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-zinc-300 mb-1">{tr('Device')}</span>
                <Select
                  className="field w-full text-xs"
                  aria-label={tr('Device')}
                  value={node.device ?? ''}
                  onChange={device => commitStack(withUser(plannerStack, node.id, { device: (device as any) || undefined }))}
                  options={[
                    { value: '', label: tr('Default for network') },
                    ...Object.entries(DEVICES).map(([id, d]) => ({ value: id, label: d.label }))
                  ]}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="block text-[11px] font-semibold text-zinc-400 mb-1">{tr('API')}</span>
                  <Select
                    className="field w-full text-xs"
                    aria-label={tr('API')}
                    value={node.api ?? 'rest'}
                    onChange={api => commitStack(withUser(plannerStack, node.id, { api: api as any }))}
                    options={Object.values(APIS).map(a => ({ value: a.id, label: a.name }))}
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] font-semibold text-zinc-400 mb-1">{tr('Live')}</span>
                  <Select
                    className="field w-full text-xs"
                    aria-label={tr('Live')}
                    value={node.live ?? 'none'}
                    onChange={live => commitStack(withUser(plannerStack, node.id, { live: live as any }))}
                    options={Object.values(LIVES).map(l => ({ value: l.id, label: l.name }))}
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] font-semibold text-zinc-400 mb-1">{tr('Format')}</span>
                  <Select
                    className="field w-full text-xs"
                    aria-label={tr('Format')}
                    value={node.format ?? 'json'}
                    onChange={format => commitStack(withUser(plannerStack, node.id, { format: format as any }))}
                    options={Object.values(FORMATS).map(f => ({ value: f.id, label: f.name }))}
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] font-semibold text-zinc-400 mb-1">{tr('HTTP')}</span>
                  <Select
                    className="field w-full text-xs"
                    aria-label={tr('HTTP')}
                    value={node.http ?? 'h2'}
                    onChange={http => commitStack(withUser(plannerStack, node.id, { http: http as any }))}
                    options={Object.values(HTTPS).map(h => ({ value: h.id, label: h.name }))}
                  />
                </label>
              </div>
            </div>
          )
        })()}

        {node.kind === 'net' && (
          <div className="space-y-2 border-t border-surface-750 pt-3">
            <label className="block">
              <span className="block text-xs font-semibold text-zinc-300 mb-1">{tr('Network type')}</span>
              <Select
                className="field w-full text-xs"
                aria-label={tr('Network type')}
                value={node.ref}
                onChange={ref => commitStack(withNode(plannerStack, node.id, { ref, mix: undefined }))}
                options={NETS.map(n => ({ value: n.id, label: n.name }))}
              />
            </label>
            {netById.get(node.ref)?.mbps ? <p className="text-xs text-zinc-400">{netById.get(node.ref)!.mbps} Mbps</p> : null}
          </div>
        )}

        {node.kind === 'env' && (() => {
          const cond = conditionById.get(node.ref)
          const effect = aroundMap.get(node.id)
          return (
            <div className="space-y-2 border-t border-surface-750 pt-3">
              {cond?.field && (
                <label className="block">
                  <span className="flex justify-between text-xs font-semibold text-zinc-300">
                    <span>{cond.field.label}</span>
                    <span className="tabular-nums">{node.value ?? cond.field.value}</span>
                  </span>
                  <input
                    type="range" min={cond.field.min} max={cond.field.max} step={1}
                    value={node.value ?? cond.field.value}
                    onChange={e => commitStack(withNode(plannerStack, node.id, { value: Number(e.target.value) }))}
                    className="w-full accent-zinc-100 mt-1"
                  />
                </label>
              )}
              {effect && <p className="text-xs leading-relaxed text-zinc-300">{effect.text}</p>}
              {effect?.fix?.stack && (
                <button type="button" className="btn w-full text-xs" onClick={() => commitStack(effect.fix!.stack!)}>
                  {tr(effect.fix.label)}
                </button>
              )}
            </div>
          )
        })()}

        {node.kind === 'svc' && (() => {
          const svc = serviceById.get(node.ref)
          return (
            <div className="space-y-2 border-t border-surface-750 pt-3">
              {svc?.role === 'cdn' && (
                <label className="block">
                  <span className="flex justify-between text-xs font-semibold text-zinc-300">
                    <span>{tr('Kept at edge')}</span>
                    <span className="tabular-nums">{Math.round(node.value ?? 50)}%</span>
                  </span>
                  <input
                    type="range" min={0} max={99} value={Math.round(node.value ?? 50)}
                    onChange={e => commitStack(withNode(plannerStack, node.id, { value: Number(e.target.value) }))}
                    className="w-full accent-zinc-100 mt-1"
                  />
                </label>
              )}
              <label className="block">
                <span className="block text-xs font-semibold text-zinc-300 mb-1">{tr('City')}</span>
                <Select
                  className="field w-full text-xs"
                  aria-label={tr('City')}
                  value={node.place ?? ''}
                  onChange={place => commitStack(withNode(plannerStack, node.id, { place: place || undefined }))}
                  options={[
                    { value: '', label: tr('Close to users') },
                    ...PLACES.map(p => ({ value: p.id, label: p.city }))
                  ]}
                />
              </label>
            </div>
          )
        })()}

        <div className="border-t border-surface-750 pt-3 flex gap-2">
          {!['store', 'cache', 'tool', 'env', 'api'].includes(role) && (
            <button type="button" className="btn flex-1 text-xs" onClick={() => setLinking(linking === node.id ? null : node.id)}>
              {linking === node.id ? tr('Cancel link') : tr('Link from here')}
            </button>
          )}
          <button
            type="button" className="btn text-xs text-rose-300 hover:border-rose-400/50"
            onClick={() => handleDeleteNode(node.id)}
            aria-label={tr('Remove')}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-surface-950">
      {/* Toolbar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-surface-700 bg-surface-900">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-sm font-bold text-zinc-100 truncate">{tr('Canvas')}</h1>
          <span className="text-xs text-zinc-400 hidden sm:inline">
            {tr('Load, response time and cost estimates')}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" className={`btn text-xs ${panel === 'add' ? 'btn-primary' : ''}`} onClick={() => setPanel(panel === 'add' ? 'none' : 'add')}>
            <Plus className="w-3.5 h-3.5" /> {tr('Add part')}
          </button>
          <button type="button" className="btn text-xs" onClick={() => commitStack(arrange(plannerStack, across))} title={tr('Auto-arrange')}>
            <LayoutGrid className="w-3.5 h-3.5" /> <span className="hidden md:inline">{tr('Arrange')}</span>
          </button>
          <button type="button" className="btn btn-icon" onClick={() => canvasRef.current?.zoomBy(1 / 1.18)} aria-label={tr('Zoom out')} title={tr('Zoom out')}>
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button type="button" className="btn btn-icon" onClick={() => canvasRef.current?.zoomBy(1.18)} aria-label={tr('Zoom in')} title={tr('Zoom in')}>
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button type="button" className="btn btn-icon" onClick={() => canvasRef.current?.fit()} aria-label={tr('Fit to view')} title={tr('Fit to view')}>
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" className={`btn text-xs ${panel === 'estimate' ? 'btn-primary' : ''}`} onClick={() => { setSelectedId(null); setSelectedEdgeId(null); setPanel(panel === 'estimate' ? 'none' : 'estimate') }}>
            <Gauge className="w-3.5 h-3.5" /> {tr('Estimate')}
          </button>
          <div ref={exportRef} className="relative">
            <button type="button" className="btn text-xs" onClick={() => setExportOpen(o => !o)}>
              <Download className="w-3.5 h-3.5" /> {tr('Export')}
            </button>
            {exportOpen && (
              <div className="absolute right-0 top-full mt-1 z-30 w-48 rounded-lg border border-surface-650 bg-surface-900 py-1 shadow-xl">
                <button type="button" className="w-full px-3 py-1.5 text-left text-xs hover:bg-surface-800" onClick={() => { setExportOpen(false); downloadFile(`${projectTitle}-report.md`, markdown(plannerStack, result, projectTitle), 'text/markdown') }}>
                  {tr('Report (Markdown)')}
                </button>
                <button type="button" className="w-full px-3 py-1.5 text-left text-xs hover:bg-surface-800" onClick={() => { setExportOpen(false); void downloadPng(`${projectTitle}-canvas.png`, diagram(plannerStack, result)).catch(() => onNotice?.(tr('Could not export PNG.'))) }}>
                  {tr('Picture (PNG)')}
                </button>
                <button type="button" className="w-full px-3 py-1.5 text-left text-xs hover:bg-surface-800" onClick={() => {
                  setExportOpen(false)
                  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
                    onNotice?.(tr('Could not copy image.'))
                    return
                  }
                  const png = svgToPngBlob(diagram(plannerStack, result))
                  void navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
                    .then(() => onNotice?.(tr('Image copied.')))
                    .catch(() => onNotice?.(tr('Could not copy image.')))
                }}>
                  {tr('Copy image (PNG)')}
                </button>
                <button type="button" className="w-full px-3 py-1.5 text-left text-xs hover:bg-surface-800" onClick={() => { setExportOpen(false); downloadFile(`${projectTitle}-canvas.svg`, diagram(plannerStack, result), 'image/svg+xml') }}>
                  {tr('Picture (SVG)')}
                </button>
                <button type="button" className="w-full px-3 py-1.5 text-left text-xs hover:bg-surface-800" onClick={() => { setExportOpen(false); downloadFile(`${projectTitle}-load-test.js`, loadTest(plannerStack, result), 'text/javascript') }}>
                  {tr('k6 load test (.js)')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {warnings.length > 0 && (
        <div role="status" className="shrink-0 flex items-center justify-between gap-2 px-4 py-1.5 border-b border-amber-400/40 bg-amber-950/60 text-xs text-amber-200">
          <span className="flex items-center gap-2"><AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {warnings[0]}</span>
          <button type="button" className="p-0.5 hover:text-white" onClick={() => setWarnings([])} aria-label={tr('Dismiss')}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Middle: Canvas + Side Panel */}
      <div className="flex-1 min-h-0 flex">
        <div ref={stageRef} className="flex-1 min-w-0 min-h-0 relative">
          <Canvas
            ref={canvasRef}
            stack={plannerStack}
            result={result}
            around={aroundMap}
            linking={linking}
            onLinking={setLinking}
            selectedId={selectedId}
            onOpen={handleOpenNode}
            onEdge={handleOpenEdge}
            onMove={handleMove}
            onLink={handleLink}
            canLink={(from, to) => canLink(plannerStack, from, to)}
            onDelete={handleDeleteNode}
            onDropPart={handleAddPart}
            renderLogo={(id, kind, size) => <PlannerLogo id={id} kind={kind} size={size} />}
            renderHostLogo={(host, size) => <PlannerHostLogo host={host} size={size} />}
          />
          {linking && (
            <div className="absolute top-3 left-3 z-10 flex items-center gap-2 rounded-md border border-surface-600 bg-surface-900/95 px-3 py-1.5 text-xs shadow-lg">
              <span>{tr('Click another part to link, or press Esc.')}</span>
              <button type="button" className="underline text-zinc-300" onClick={() => setLinking(null)}>{tr('Cancel')}</button>
            </div>
          )}
        </div>

        <aside className="w-[300px] shrink-0 border-l border-surface-700 bg-surface-900 overflow-y-auto p-3.5">
          {panel === 'add' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">{tr('Add part')}</h2>
                <button type="button" className="p-1 text-zinc-400 hover:text-white" onClick={() => setPanel('none')} aria-label={tr('Close')}><X className="w-3.5 h-3.5" /></button>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="search"
                  autoFocus
                  className="field w-full pl-8 text-xs"
                  placeholder={tr('Search apps, databases, services…')}
                  value={partQuery}
                  onChange={e => setPartQuery(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap gap-1" role="group" aria-label={tr('Filter parts')}>
                {PART_GROUPS.map(group => {
                  const active = partGroup === group
                  return (
                    <button
                      key={group}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPartGroup(group)}
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                        active
                          ? 'border-zinc-100 bg-zinc-100 text-surface-950 font-semibold'
                          : 'border-surface-650 bg-surface-950 text-zinc-300 hover:border-surface-600 hover:text-white'
                      }`}
                    >
                      {tr(group === 'all' ? 'All' : group)} <span className={active ? 'opacity-70' : 'text-zinc-500'}>{partCounts[group]}</span>
                    </button>
                  )
                })}
              </div>
              <p className="text-[11px] text-zinc-400">{tr('Click a part to add it, or drag it onto the canvas.')}</p>
              <div className="space-y-1 max-h-[55vh] overflow-y-auto pr-1">
                {filteredParts.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    draggable
                    onDragStart={e => e.dataTransfer.setData(PART_MIME, JSON.stringify({ kind: item.kind, ref: item.ref }))}
                    onClick={() => handleAddPart({ kind: item.kind, ref: item.ref })}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md border border-transparent hover:border-surface-650 hover:bg-surface-800 text-left text-xs"
                  >
                    <PlannerLogo id={item.ref} kind={item.kind} size={18} />
                    <span className="truncate flex-1 font-medium">{item.name}</span>
                    <span className="text-[10px] text-zinc-500 shrink-0">{tr(item.group)}</span>
                  </button>
                ))}
                {filteredParts.length === 0 && (
                  <div className="py-6 text-center text-xs text-zinc-400 space-y-2">
                    <p>{tr('No matching parts.')}</p>
                    <button type="button" className="btn text-xs" onClick={() => { setPartQuery(''); setPartGroup('all') }}>
                      {tr('Clear filter')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {panel === 'node' && selectedNode && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">{tr('Part details')}</h2>
                <button type="button" className="p-1 text-zinc-400 hover:text-white" onClick={() => { setSelectedId(null); setPanel('none') }} aria-label={tr('Close')}><X className="w-3.5 h-3.5" /></button>
              </div>
              {renderNodeInspector(selectedNode)}
            </div>
          )}

          {panel === 'edge' && selectedEdge && (() => {
            const fromNode = plannerStack.nodes.find(n => n.id === selectedEdge.from)
            const toNode = plannerStack.nodes.find(n => n.id === selectedEdge.to)
            if (!fromNode || !toNode) return null
            return (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">{tr('Link')}</h2>
                  <button type="button" className="p-1 text-zinc-400 hover:text-white" onClick={() => { setSelectedEdgeId(null); setPanel('none') }} aria-label={tr('Close')}><X className="w-3.5 h-3.5" /></button>
                </div>
                <p className="text-xs text-zinc-300">
                  {nodeName(fromNode)} → {nodeName(toNode)}
                </p>
                <label className="block">
                  <span className="block text-xs font-semibold text-zinc-300 mb-1">{tr('Calls per request')}</span>
                  <input
                    type="number" min={0} max={100} step="0.1" className="field w-full text-xs tabular-nums"
                    value={selectedEdge.calls}
                    onChange={e => commitStack({ ...plannerStack, edges: plannerStack.edges.map(edge => edge.id === selectedEdge.id ? { ...edge, calls: Math.max(0, Math.min(100, Number(e.target.value) || 0)) } : edge) })}
                  />
                </label>
                <button
                  type="button" className="btn w-full text-xs text-rose-300"
                  onClick={() => { commitStack({ ...plannerStack, edges: plannerStack.edges.filter(edge => edge.id !== selectedEdge.id) }); setSelectedEdgeId(null); setPanel('none') }}
                >
                  <Trash2 className="w-3.5 h-3.5" /> {tr('Remove link')}
                </button>
              </div>
            )
          })()}

          {panel === 'estimate' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">{tr('Estimate')}</h2>
                <button type="button" className="p-1 text-zinc-400 hover:text-white" onClick={() => setPanel('none')} aria-label={tr('Close')}><X className="w-3.5 h-3.5" /></button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-md border border-surface-700 bg-surface-950 p-2">
                  <div className="text-[11px] text-zinc-400">{tr('Can carry')}</div>
                  <div className="font-bold tabular-nums">{result.connected ? `${short(result.capacity)}/s` : '—'}</div>
                </div>
                <div className="rounded-md border border-surface-700 bg-surface-950 p-2">
                  <div className="text-[11px] text-zinc-400">{tr('Monthly cost')}</div>
                  <div className="font-bold tabular-nums">{price.known ? costText(price) : tr('Pick host')}</div>
                </div>
                <div className="rounded-md border border-surface-700 bg-surface-950 p-2">
                  <div className="text-[11px] text-zinc-400">{tr('Uptime')}</div>
                  <div className="font-bold tabular-nums">{result.connected ? `${(up.share * 100).toFixed(2)}%` : '—'}</div>
                </div>
                <div className="rounded-md border border-surface-700 bg-surface-950 p-2">
                  <div className="text-[11px] text-zinc-400">{tr('Build effort')}</div>
                  <div className="font-bold tabular-nums">~{Math.max(1, Math.round(work.weeks))} {tr('wks')}</div>
                </div>
              </div>

              {likelyRanges && result.connected && (
                <div className="border-t border-surface-750 pt-3 space-y-1 text-xs">
                  <div className="font-semibold text-zinc-200">{tr('Likely ranges')}</div>
                  <div className="flex justify-between text-zinc-400"><span>{tr('Capacity')}</span><span className="tabular-nums text-zinc-200">{short(likelyRanges.capacity[0])}–{short(likelyRanges.capacity[1])}/s</span></div>
                  <div className="flex justify-between text-zinc-400"><span>p50</span><span className="tabular-nums text-zinc-200">{time(likelyRanges.p50[0])}–{time(likelyRanges.p50[1])}</span></div>
                  <div className="flex justify-between text-zinc-400"><span>p95</span><span className="tabular-nums text-zinc-200">{time(likelyRanges.p95[0])}–{time(likelyRanges.p95[1])}</span></div>
                  <div className="flex justify-between text-zinc-400"><span>p99</span><span className="tabular-nums text-zinc-200">{time(likelyRanges.p99[0])}–{time(likelyRanges.p99[1])}</span></div>
                </div>
              )}

              <div className="border-t border-surface-750 pt-3 space-y-2">
                <div className="text-xs font-semibold text-zinc-200">{tr('Stack hosting')}</div>
                <Select
                  className="field w-full text-xs"
                  aria-label={tr('Stack hosting')}
                  value={plannerStack.scenario.host ?? ''}
                  onChange={hostId => setStackHost(hostId || undefined)}
                  options={[
                    { value: '', label: tr('Not chosen') },
                    ...stackHostOptions.map(h => ({ value: h.id, label: h.name }))
                  ]}
                />
                {stackPlaces.length > 0 && (
                  <Select
                    className="field w-full text-xs"
                    aria-label={tr('City')}
                    value={plannerStack.scenario.place ?? ''}
                    onChange={place => commitStack({ ...plannerStack, scenario: { ...plannerStack.scenario, place: place || undefined } })}
                    options={[
                      { value: '', label: tr('Default city') },
                      ...stackPlaces.map(p => ({ value: p.id, label: p.city }))
                    ]}
                  />
                )}
                <button type="button" className="btn w-full text-xs" onClick={addCustomServer}>
                  <Plus className="w-3.5 h-3.5" /> {tr('Add custom server')}
                </button>
                {hostGroups.filter(g => g.host).map((g, i) => (
                  <div key={i} className="text-[11px] text-zinc-400 flex justify-between gap-2">
                    <span className="truncate">{g.host!.name}{g.place ? ` · ${cityOf(g.place)}` : ''}</span>
                    <span className="tabular-nums shrink-0">{g.hardware ? `${g.servers}×${g.hardware.cores}c` : tr('auto')}</span>
                  </div>
                ))}
                {strandedNames.length > 0 && (
                  <p className="flex items-start gap-1.5 rounded-md border border-amber-400/40 bg-amber-950/40 px-2 py-1.5 text-[11px] leading-relaxed text-amber-200">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{tr('Incompatible host for:')} {strandedNames.join(', ')}</span>
                  </p>
                )}
              </div>

              <div className="border-t border-surface-750 pt-3 space-y-2">
                <div className="text-xs font-semibold text-zinc-200">{tr('Goals')}</div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-[11px] text-zinc-400">{tr('Max $/mo')}
                    <input
                      type="number" min={1} className="field w-full text-xs mt-0.5 tabular-nums"
                      value={plannerStack.scenario.goals?.cost ?? ''}
                      onChange={e => {
                        const n = Number(e.target.value)
                        commitStack({ ...plannerStack, scenario: { ...plannerStack.scenario, goals: { ...plannerStack.scenario.goals, cost: e.target.value && Number.isFinite(n) && n > 0 ? n : undefined } } })
                      }}
                    />
                  </label>
                  <label className="block text-[11px] text-zinc-400">{tr('Max p95 (ms)')}
                    <input
                      type="number" min={1} className="field w-full text-xs mt-0.5 tabular-nums"
                      value={plannerStack.scenario.goals?.p95 ?? ''}
                      onChange={e => {
                        const n = Number(e.target.value)
                        commitStack({ ...plannerStack, scenario: { ...plannerStack.scenario, goals: { ...plannerStack.scenario.goals, p95: e.target.value && Number.isFinite(n) && n > 0 ? n : undefined } } })
                      }}
                    />
                  </label>
                </div>
                {goalChecks.map(g => (
                  <div key={g.key} className="flex justify-between text-[11px]">
                    <span className="text-zinc-400">{g.name}: {g.actual}</span>
                    <span className={g.verdict === 'met' ? 'text-emerald-300' : g.verdict === 'risk' ? 'text-amber-300' : 'text-rose-300'}>{tr(g.verdict)}</span>
                  </div>
                ))}
              </div>

              {Object.keys(result.people).length > 1 && (
                <div className="border-t border-surface-750 pt-3 space-y-1 text-xs">
                  <div className="font-semibold text-zinc-200">{tr('Per group')}</div>
                  {Object.entries(result.people).map(([id, timing]) => {
                    const userNode = plannerStack.nodes.find(n => n.id === id)
                    return (
                      <div key={id} className="flex justify-between gap-2 text-[11px] text-zinc-400">
                        <span className="truncate">{userNode ? nodeName(userNode) : id}</span>
                        <span className="tabular-nums text-zinc-200 shrink-0">{time(timing.p50)} / {time(timing.p95)} / {time(timing.p99)}</span>
                      </div>
                    )
                  })}
                </div>
              )}

              {journeyLater.some(s => s.ms > 0) && (
                <div className="border-t border-surface-750 pt-3 space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-zinc-200">
                    <span>{tr('Step by step')}</span>
                    <span className="text-[10px] font-normal text-zinc-400 tabular-nums">{tr('Repeat request')}</span>
                  </div>
                  {journeyLater.map((step, i) => {
                    const firstMs = journeyFirst[i]?.ms ?? 0
                    if (!step.ms && !firstMs) return null
                    return (
                      <div key={step.id} className="flex justify-between gap-2 text-[11px] text-zinc-400">
                        <span className="truncate">{step.name}</span>
                        <span className="tabular-nums text-zinc-200 shrink-0">
                          {step.ms ? time(step.ms) : `${tr('First visit')}: ${time(firstMs)}`}
                        </span>
                      </div>
                    )
                  })}
                  <div className="flex justify-between text-[11px] pt-1 border-t border-surface-800 text-zinc-300 font-semibold">
                    <span>{tr('First visit')}</span>
                    <span className="tabular-nums">{time(journeyFirst.reduce((sum, s) => sum + s.ms, 0))}</span>
                  </div>
                </div>
              )}

              {(outlookList.length > 0 || tips.length > 0) && (
                <div className="border-t border-surface-750 pt-3 space-y-2">
                  <div className="text-xs font-semibold text-zinc-200">{tr('Tips & conditions')}</div>
                  {outlookList.map(item => (
                    <div key={item.id} className="rounded-md border border-surface-700 bg-surface-950 p-2 text-[11px] space-y-1">
                      <div className="font-semibold text-zinc-200">{item.name} · {item.brief}</div>
                      <p className="text-zinc-400 leading-relaxed">{item.text}</p>
                    </div>
                  ))}
                  {tips.slice(0, 6).map((tip, i) => (
                    <p key={i} className="text-[11px] text-zinc-400 leading-relaxed">• {tip.text}</p>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-zinc-500">{tr('Estimates only, not a load test.')}</p>
            </div>
          )}

          {(panel === 'none' || (panel === 'node' && !selectedNode) || (panel === 'edge' && !selectedEdge)) && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">{tr('Overview')}</h2>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between"><span className="text-zinc-400">{tr('Parts')}</span><span className="tabular-nums font-semibold">{plannerStack.nodes.length}</span></div>
                  <div className="flex justify-between"><span className="text-zinc-400">{tr('Can carry')}</span><span className="tabular-nums font-semibold">{result.connected ? `${short(result.capacity)}/s` : '—'}</span></div>
                  <div className="flex justify-between"><span className="text-zinc-400">{tr('Busiest part')}</span><span className="truncate max-w-[140px] font-semibold">{bottleneck ? nodeName(bottleneck) : '—'}</span></div>
                  <div className="flex justify-between"><span className="text-zinc-400">{tr('Uptime')}</span><span className="tabular-nums font-semibold">{result.connected ? `${(up.share * 100).toFixed(2)}% (${downtime(up.minutesPerYear)})` : '—'}</span></div>
                </div>
              </div>
              <div className="border-t border-surface-750 pt-3">
                <h3 className="text-xs font-semibold text-zinc-300 mb-2">{tr('In this stack')}</h3>
                <div className="space-y-1">
                  {plannerStack.nodes.map(node => (
                    <button key={node.id} type="button" onClick={() => handleOpenNode(node.id)} className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-surface-800 text-left text-xs">
                      <PlannerLogo id={node.ref} kind={node.kind} size={16} />
                      <span className="truncate flex-1">{nodeName(node)}</span>
                      {result.nodes[node.id]?.arriving && Number.isFinite(result.nodes[node.id].capacity) ? (
                        <span className={`tabular-nums text-[11px] ${result.nodes[node.id].load >= 1 ? 'text-rose-300' : result.nodes[node.id].load >= 0.7 ? 'text-amber-300' : 'text-zinc-400'}`}>
                          {percent(result.nodes[node.id].load)}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-[11px] text-zinc-500">{tr('Click a part to inspect or edit it. Press Delete to remove, arrows to move, L to link, +/- to zoom.')}</p>
            </div>
          )}
        </aside>
      </div>

      {/* Bottom traffic & metrics bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-2 border-t border-surface-700 bg-surface-900 text-xs">
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-surface-650 overflow-hidden">
            <button type="button" className={`px-2.5 py-1 font-semibold ${traffic.by === 'users' ? 'bg-zinc-100 text-surface-950' : 'text-zinc-300 hover:bg-surface-800'}`} onClick={() => toggleCountBy('users')}>
              {tr('Users/day')}
            </button>
            <button type="button" className={`px-2.5 py-1 font-semibold border-l border-surface-650 ${traffic.by === 'rps' ? 'bg-zinc-100 text-surface-950' : 'text-zinc-300 hover:bg-surface-800'}`} onClick={() => toggleCountBy('rps')}>
              {tr('req/s')}
            </button>
          </div>
          <input
            type="number" min={1} aria-label={traffic.by === 'users' ? tr('Users per day') : tr('Requests per second')}
            className="field w-28 min-h-7 py-1 text-xs tabular-nums text-right"
            value={currentTrafficValue}
            onChange={e => setTrafficValue(Number(e.target.value) || 1)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-4 tabular-nums">
          <span><span className="text-zinc-400 mr-1">{tr('Traffic')}</span><strong>{short(plannerStack.scenario.rps)}/s</strong></span>
          <span><span className="text-zinc-400 mr-1">p50</span><strong>{result.connected ? time(result.p50) : '—'}</strong></span>
          <span><span className="text-zinc-400 mr-1">p95</span><strong>{result.connected ? time(result.p95) : '—'}</strong></span>
          <span><span className="text-zinc-400 mr-1">p99</span><strong>{result.connected ? time(result.p99) : '—'}</strong></span>
          <span><span className="text-zinc-400 mr-1">{tr('Cost')}</span><strong>{price.known ? costText(price) : '—'}</strong></span>
          <span><span className="text-zinc-400 mr-1">{tr('Cap')}</span><strong>{result.connected ? `${short(result.capacity)}/s` : '—'}</strong></span>
          {bottleneck && <span className="text-zinc-400 hidden lg:inline truncate max-w-[140px]">{tr('Limit')}: <strong className="text-zinc-200">{nodeName(bottleneck)}</strong></span>}
        </div>
      </div>
    </div>
  )
}
