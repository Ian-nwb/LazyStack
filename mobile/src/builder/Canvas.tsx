import React, { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { crowds, hostOf, isNear, isServerless, netTime, nodeName, placeOf, roleOf, shortName, storedOf, type Result, type Stack, type StackNode } from '../../../src/planner/engine'
import { netById } from '../../../src/planner/data/environment'
import { cityOf } from '../../../src/planner/data/places'
import { serviceOf } from '../../../src/planner/data/planning'
import { talkName } from '../../../src/planner/data/protocols'
import type { Effect } from '../../../src/planner/outlook'
import { HostLogo, Logo, brief, percent, short, time } from '../ui'
import { NODE_H, NODE_W, canLink, link, patchNode } from './store'

export interface CanvasHandle { fit: () => void }
interface Props { stack: Stack; result: Result; /** What each condition does, by its id. */ around: Map<string, Effect>; /** A button stands in the top right corner. */ corner: boolean; linking: string | null; onLinking: (id: string | null) => void; onOpen: (id: string) => void; onEdge: (id: string) => void }
interface View { x: number; y: number; k: number }
const heat = (load: number) => (load >= 1 ? 'full' : load >= 0.7 ? 'warm' : undefined)
/** What the button in the corner takes, with a little air. */
const CORNER = [124, 60] as const
const MOOD = { good: undefined, fair: 'warm', poor: 'full' } as const

function wire(a: StackNode, b: StackNode): { d: string; mx: number; my: number } {
  const [x1, y1, x2, y2] = [a.x, a.y + NODE_H / 2, b.x, b.y - NODE_H / 2]
  const bend = Math.max(22, Math.abs(y2 - y1) / 2)
  return { d: `M${x1} ${y1} C${x1} ${y1 + bend} ${x2} ${y2 - bend} ${x2} ${y2}`, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 }
}

/** World coordinates have the centre of each node at (x, y). One finger moves, two fingers zoom. */
export const Canvas = React.forwardRef<CanvasHandle, Props>(function Canvas({ stack, result, around, corner, linking, onLinking, onOpen, onEdge }, ref) {
  const box = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 })
  const viewRef = useRef(view)
  viewRef.current = view
  const [lift, setLift] = useState<{ id: string; x: number; y: number } | null>(null)
  const [draft, setDraft] = useState<{ from: string; x: number; y: number } | null>(null)
  const [over, setOver] = useState<string>()
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const drag = useRef<{ kind: 'node' | 'port'; id: string; x: number; y: number; ox: number; oy: number; moved: boolean } | null>(null)

  const toWorld = (cx: number, cy: number) => {
    const rect = box.current!.getBoundingClientRect()
    if (cx < rect.left || cx > rect.right || cy < rect.top || cy > rect.bottom) return null
    const { x, y, k } = viewRef.current
    return { x: (cx - rect.left - x) / k, y: (cy - rect.top - y) / k }
  }
  const nodeAt = (cx: number, cy: number) => { const at = toWorld(cx, cy); return at ? [...stack.nodes].reverse().find(node => Math.abs(node.x - at.x) <= NODE_W / 2 + 10 && Math.abs(node.y - at.y) <= NODE_H / 2 + 12)?.id : undefined }
  const fit = () => {
    const rect = box.current!.getBoundingClientRect()
    const xs = stack.nodes.map(node => node.x), ys = stack.nodes.map(node => node.y)
    const [w, h] = [Math.max(...xs) - Math.min(...xs) + NODE_W + 32, Math.max(...ys) - Math.min(...ys) + NODE_H + 56]
    const inside = (top: number): View => {
      const k = Math.min(1.15, Math.max(0.4, Math.min(rect.width / w, (rect.height - top) / h)))
      // The empty canvas has a hint in its lower half, so a lone part goes near the top.
      const middle = stack.nodes.length === 1 ? Math.min(rect.height * 0.35, Math.max(NODE_H * k / 2 + 12, rect.height - 200)) : top + (rect.height - top) / 2
      return { k, x: rect.width / 2 - ((Math.max(...xs) + Math.min(...xs)) / 2) * k, y: middle - ((Math.max(...ys) + Math.min(...ys)) / 2) * k }
    }
    const view = inside(0)
    const hidden = corner && stack.nodes.some(node => view.x + (node.x + NODE_W / 2) * view.k > rect.width - CORNER[0] && view.y + (node.y - NODE_H / 2) * view.k < CORNER[1])
    setView(hidden ? inside(CORNER[1] - 20) : view)
  }
  useImperativeHandle(ref, () => ({ fit }))
  // Fit again when parts come or go, not while one is being moved.
  const shape = stack.nodes.map(node => node.id).join() + corner
  useLayoutEffect(fit, [shape])
  useEffect(() => {
    const element = box.current!
    const watch = new ResizeObserver(() => fitLater.current())
    watch.observe(element)
    const wheel = (event: WheelEvent) => { event.preventDefault(); const rect = element.getBoundingClientRect(); zoom(event.clientX - rect.left, event.clientY - rect.top, Math.exp(-event.deltaY / 400)) }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => { watch.disconnect(); element.removeEventListener('wheel', wheel) }
  }, [])
  const fitLater = useRef(fit)
  fitLater.current = fit
  const zoom = (px: number, py: number, by: number) => setView(({ x, y, k }) => { const next = Math.min(2.2, Math.max(0.3, k * by)); return { k: next, x: px - ((px - x) * next) / k, y: py - ((py - y) * next) / k } })

  const down = (event: React.PointerEvent) => {
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    box.current!.setPointerCapture(event.pointerId)
    if (fingers.current.size > 1) { drag.current = null; setLift(null); setDraft(null); return }
    const target = event.target as HTMLElement
    const id = target.closest<HTMLElement>('[data-node]')?.dataset.node
    if (!id) return
    const node = stack.nodes.find(item => item.id === id)!
    drag.current = { kind: target.closest('.port') ? 'port' : 'node', id, x: event.clientX, y: event.clientY, ox: node.x, oy: node.y, moved: false }
  }
  const move = (event: React.PointerEvent) => {
    const before = fingers.current.get(event.pointerId)
    if (!before) return
    const now = { x: event.clientX, y: event.clientY }
    if (fingers.current.size === 2) {
      const still = [...fingers.current.entries()].find(([id]) => id !== event.pointerId)![1]
      const rect = box.current!.getBoundingClientRect()
      const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y) || 1
      zoom((still.x + now.x) / 2 - rect.left, (still.y + now.y) / 2 - rect.top, far(still, now) / far(still, before))
    }
    fingers.current.set(event.pointerId, now)
    const active = drag.current
    if (!active) { setView(value => ({ ...value, x: value.x + (now.x - before.x) / fingers.current.size, y: value.y + (now.y - before.y) / fingers.current.size })); return }
    if (!active.moved && Math.hypot(now.x - active.x, now.y - active.y) < 7) return
    active.moved = true
    if (active.kind === 'node') setLift({ id: active.id, x: active.ox + (now.x - active.x) / viewRef.current.k, y: active.oy + (now.y - active.y) / viewRef.current.k })
    else { const at = toWorld(now.x, now.y); if (at) setDraft({ from: active.id, ...at }); const target = nodeAt(now.x, now.y); setOver(target !== active.id ? target : undefined) }
  }
  const up = (event: React.PointerEvent) => {
    fingers.current.delete(event.pointerId)
    const active = drag.current
    drag.current = null
    if (active && event.type !== 'pointercancel') {
      if (!active.moved) {
        if (active.kind === 'port') onLinking(linking === active.id ? null : active.id)
        else if (linking && linking !== active.id) { if (link(linking, active.id)) onLinking(null) }
        else onOpen(active.id)
      } else if (active.kind === 'node') { if (lift) patchNode(active.id, { x: Math.round(lift.x), y: Math.round(lift.y) }) }
      else { const target = nodeAt(event.clientX, event.clientY); if (target && target !== active.id) link(active.id, target); onLinking(null) }
    }
    setLift(null); setDraft(null); setOver(undefined)
  }
  const talks = new Map(crowds(stack).map(({ node, talk }) => [node.id, talkName(talk.api, talk.live)]))
  const nodes = lift ? stack.nodes.map(node => (node.id === lift.id ? { ...node, x: lift.x, y: lift.y } : node)) : stack.nodes
  const byId = new Map(nodes.map(node => [node.id, node]))
  const from = draft?.from ?? linking
  const under = (node: StackNode): string => {
    const info = result.nodes[node.id]
    if (node.kind === 'users') { const city = node.place === 'world' ? 'Worldwide' : cityOf(node.place); return `${city ? `${city} · ` : ''}${short(info?.arriving ?? 0)}${city ? '/s' : ' req/s'}` }
    if (node.kind === 'net') return node.ref === 'mix' ? `${time(netTime(node).mean)} on average` : `${time(netTime(node).mean)}, ${netById.get(node.ref)!.mbps} Mbps`
    if (node.kind === 'env') return around.get(node.id)?.brief ?? ''
    if (node.kind === 'svc') {
      const city = cityOf(placeOf(stack, node))
      const more = roleOf(node) === 'cdn' ? `${city ? '' : 'keeps '}${percent(storedOf(node))}` : info?.open >= 1 ? `${brief(info.open)} open` : ''
      return [city, more].filter(Boolean).join(' · ') || (isNear(stack, node) ? 'close to everyone' : roleOf(node) === 'tool' ? 'beside your app' : 'no city yet')
    }
    if (info?.open >= 1) return `${percent(info.load)} · ${brief(info.open)} open`
    if (info?.arriving && Number.isFinite(info.capacity)) return node.kind === 'db' && node.place && !node.host ? `${cityOf(node.place)} · ${percent(info.load)}` : `${percent(info.load)} busy${node.copies > 1 ? ` · ×${node.copies}` : ''}`
    return node.copies > 1 ? `×${node.copies}` : roleOf(node) === 'client' ? 'on the device' : info?.arriving && isServerless(stack, node) ? 'grows by itself' : 'no traffic'
  }
  return (
    <div ref={box} className="canvas" style={{ backgroundSize: `${22 * view.k}px ${22 * view.k}px`, backgroundPosition: `${view.x}px ${view.y}px` }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="group" aria-label="Your stack. Tab through the parts; Enter opens one, L starts a link, arrow keys move it.">
      <div style={{ position: 'absolute', transformOrigin: '0 0', transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
        <svg width="1" height="1" style={{ position: 'absolute', overflow: 'visible' }} aria-hidden>
          {stack.edges.map(edge => {
            const a = byId.get(edge.from), b = byId.get(edge.to)
            if (!a || !b) return null
            const { d, mx, my } = wire(a, b)
            const flow = result.flow[edge.id] ?? 0
            return <g key={edge.id}>
              <path className="wire" d={d} />
              {flow > 0 && <path className="wire-flow" data-hot={heat(result.nodes[edge.to]?.load ?? 0)} d={d} style={{ animationDuration: `${Math.max(0.22, 1.9 - 0.32 * Math.log10(flow + 1)).toFixed(2)}s` }} />}
              <path className="wire-hit" d={d} onPointerDown={event => event.stopPropagation()} onClick={() => onEdge(edge.id)} />
              {flow > 0 && <text x={mx} y={my + 4} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--text-secondary)" stroke="var(--surface-950)" strokeWidth="5" paintOrder="stroke" pointerEvents="none">{short(flow)}/s</text>}
            </g>
          })}
          {draft && byId.has(draft.from) && <path className="wire-draft" d={`M${byId.get(draft.from)!.x} ${byId.get(draft.from)!.y + NODE_H / 2} L${draft.x} ${draft.y}`} />}
        </svg>
        {nodes.map(node => {
          const info = result.nodes[node.id]
          const target = from && node.id !== from ? (canLink(from, node.id) ? (over === node.id || linking ? 'yes' : undefined) : 'no') : over === node.id ? 'yes' : undefined
          const name = nodeName(node)
          const outside = node.kind === 'users' || node.kind === 'net' || node.kind === 'env' || node.kind === 'svc'
          const host = outside || (roleOf(node) === 'client' && !node.host) ? undefined : hostOf(stack, node)
          const hot = node.kind === 'env' ? MOOD[around.get(node.id)?.state ?? 'good'] : heat(info?.load ?? 0)
          const provided = node.kind === 'db' && serviceOf(node.ref).managed
          return (
            <div key={node.id} data-node={node.id} data-kind={node.kind} data-lift={lift?.id === node.id} data-hot={hot} data-target={target} className="node" role="button" tabIndex={0} aria-label={`${name}${talks.has(node.id) ? `, ${talks.get(node.id)}` : ''}${outside ? `, ${under(node)}` : info?.load ? `, ${percent(info.load)} busy` : ''}${host ? `, on ${host.name}` : ''}`} style={{ left: node.x - NODE_W / 2, top: node.y - NODE_H / 2 }}
              onKeyDown={event => {
                const step = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[event.key]
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); if (linking && linking !== node.id) { if (link(linking, node.id)) onLinking(null) } else onOpen(node.id) }
                else if (event.key.toLowerCase() === 'l') onLinking(node.id)
                else if (event.key === 'Escape') onLinking(null)
                else if (step) { event.preventDefault(); patchNode(node.id, { x: node.x + step[0], y: node.y + step[1] }, `move-${node.id}`) }
              }}>
              <Logo id={node.ref} kind={node.kind} size={24} />
              <span className="min-w-0 flex-1 pb-1"><span className="block truncate text-sm font-semibold leading-tight">{shortName(node)}</span><span className="block truncate text-xs text-zinc-400 tabular-nums">{under(node)}</span></span>
              {talks.has(node.id) && <span className="talk-badge" aria-hidden>{talks.get(node.id)}</span>}
              {host && !provided && <span className="host-badge" title={host.name}><HostLogo host={host} size={13} /></span>}
              {!outside && Number.isFinite(info?.capacity) && <span className="node-load"><i style={{ width: `${Math.min(100, (info?.load ?? 0) * 100)}%` }} /></span>}
              {!['store', 'cache', 'tool', 'env', 'api'].includes(roleOf(node)) && <span className="port" data-on={linking === node.id} aria-hidden />}
            </div>
          )
        })}
      </div>
    </div>
  )
})
