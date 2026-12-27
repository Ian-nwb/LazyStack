import { useState } from 'react'
import type { BenchRow } from '../../../src/planner/engine'
import { nf, short } from '../ui'

export interface Line { name: string; row: BenchRow }
const W = 340, H = 190, L = 44, R = 12, T = 14, B = 30
const STEPS = [16, 32, 64, 128, 256, 512]

/** Requests per second as more clients connect. One or two lines: solid ink, dashed grey. */
export function Curve({ lines }: { lines: Line[] }) {
  const [at, setAt] = useState<number | null>(null)
  const top = Math.max(...lines.flatMap(line => line.row.curve.map(point => point.rps))) * 1.08
  const step = 10 ** Math.floor(Math.log10(top / 2))
  const tick = Math.floor(top / 2 / step) * step
  const x = (i: number) => L + (i * (W - L - R)) / (STEPS.length - 1)
  const y = (value: number) => T + (1 - value / top) * (H - T - B)
  const move = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    setAt(Math.max(0, Math.min(5, Math.round((((event.clientX - box.left) / box.width) * W - L) / ((W - L - R) / 5)))))
  }
  const shown = at ?? 5
  return (
    <figure>
      <figcaption className="mb-1 min-h-12 text-sm text-zinc-400" aria-live="polite">
        <span className="text-zinc-300">With {STEPS[shown]} connections:</span>
        {lines.map((line, i) => <span key={line.name} className="mr-3 flex items-center gap-2 tabular-nums"><svg width="22" height="6" aria-hidden><line x1="0" x2="22" y1="3" y2="3" stroke={i ? 'var(--text-muted)' : 'var(--text-primary)'} strokeWidth="2.5" strokeDasharray={i ? '4 3' : undefined} /></svg><b className="text-zinc-100">{short(line.row.curve[shown].rps)}</b> req/s, {line.row.curve[shown].ms} ms{lines.length > 1 ? ` · ${line.name}` : ''}</span>)}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y select-none" role="img" aria-label={`Requests per second from 16 to 512 connections for ${lines.map(line => line.name).join(' and ')}`} onPointerDown={move} onPointerMove={move} onPointerLeave={() => setAt(null)}>
        {[0, tick, tick * 2].map(value => <g key={value}><line x1={L} x2={W - R} y1={y(value)} y2={y(value)} stroke="var(--surface-750)" /><text x={L - 6} y={y(value) + 4} textAnchor="end" fontSize="11" fill="var(--text-muted)">{short(value)}</text></g>)}
        {STEPS.map((count, i) => <text key={count} x={x(i)} y={H - 10} textAnchor="middle" fontSize="11" fill="var(--text-muted)">{count}</text>)}
        <line x1={x(shown)} x2={x(shown)} y1={T} y2={H - B} stroke="var(--surface-600)" />
        {[...lines].reverse().map((line, r) => { const i = lines.length - 1 - r; const color = i ? 'var(--text-muted)' : 'var(--text-primary)'; return <g key={line.name}><polyline fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeDasharray={i ? '5 4' : undefined} points={line.row.curve.map((point, n) => `${x(n)},${y(point.rps)}`).join(' ')} /><circle cx={x(shown)} cy={y(line.row.curve[shown].rps)} r="4.5" fill={color} stroke="var(--surface-950)" strokeWidth="2" /></g> })}
      </svg>
      <details className="text-sm"><summary className="flex min-h-11 items-center text-zinc-400">Show as a table</summary>
        <table className="w-full text-left tabular-nums"><thead><tr className="text-zinc-400"><th className="py-1 font-medium">Connections</th>{lines.map(line => <th key={line.name} className="py-1 font-medium">{line.name}</th>)}</tr></thead><tbody>{STEPS.map((count, i) => <tr key={count} className="border-t border-surface-750"><td className="py-1.5">{count}</td>{lines.map(line => <td key={line.name}>{nf.format(line.row.curve[i].rps)} / {line.row.curve[i].ms} ms</td>)}</tr>)}</tbody></table>
      </details>
    </figure>
  )
}
