/**
 * How answer times are spread, for p50, p95 and p99. A request can go several ways: from the cache or from the database,
 * over 4G or Wi-Fi. Each way is a part with its chance, its average and its variance, and is close to a lognormal curve.
 * Keeping the ways apart is what makes the slow end right; one curve over all of them would be too kind.
 */
export interface Part { w: number; m: number; v: number }
export interface Percentiles { ms: number; p50: number; p95: number; p99: number }

export const sure = (m: number, v = 0): Part[] => [{ w: 1, m, v }]
export const shift = (parts: Part[], m: number, v = 0): Part[] => parts.map(part => ({ w: part.w, m: part.m + m, v: part.v + v }))
/** One way or another, each with its chance. */
export const either = (ways: Array<[number, Part[]]>): Part[] => slim(ways.flatMap(([chance, parts]) => (chance > 0 ? parts.map(part => ({ ...part, w: part.w * chance })) : [])))
/** First one, then the other. */
export const then = (a: Part[], b: Part[]): Part[] => slim(a.flatMap(x => b.map(y => ({ w: x.w * y.w, m: x.m + y.m, v: x.v + y.v }))))
const MOST = 20
/** Merges the ways that are most alike until few enough are left. Average and variance stay the same. */
function slim(parts: Part[]): Part[] {
  const list = parts.filter(part => part.w > 1e-7).sort((a, b) => a.m - b.m)
  while (list.length > MOST) {
    let best = 0
    let least = Infinity
    for (let i = 0; i < list.length - 1; i++) { const [a, b] = [list[i], list[i + 1]]; const cost = a.m === b.m ? 0 : ((a.w * b.w) / (a.w + b.w)) * Math.log((b.m + 0.1) / (a.m + 0.1)) ** 2; if (cost < least) { least = cost; best = i } }
    const [a, b] = [list[best], list[best + 1]]
    const w = a.w + b.w
    const m = a.m === b.m ? a.m : (a.w * a.m + b.w * b.m) / w
    list.splice(best, 2, { w, m, v: a.m === b.m && !Number.isFinite(m) ? Infinity : (a.w * (a.v + (a.m - m) ** 2) + b.w * (b.v + (b.m - m) ** 2)) / w })
  }
  return list
}
/** Average and variance of all ways together. */
export function whole(parts: Part[]): [number, number] {
  const w = parts.reduce((sum, part) => sum + part.w, 0) || 1
  const m = parts.reduce((sum, part) => sum + part.w * part.m, 0) / w
  return Number.isFinite(m) ? [m, parts.reduce((sum, part) => sum + part.w * (part.v + (part.m - m) ** 2), 0) / w] : [Infinity, Infinity]
}

/** The normal curve up to z (Abramowitz and Stegun 7.1.26, right to about 0.0000001). */
function below(z: number): number {
  const x = Math.abs(z) / Math.SQRT2
  const t = 1 / (1 + 0.3275911 * x)
  const tail = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x) / 2
  return z > 0 ? 1 - tail : tail
}
/** The time within which this share of the answers arrives. */
export function quantile(parts: Part[], share: number): number {
  const all = parts.reduce((sum, part) => sum + part.w, 0)
  const curves = parts.filter(part => Number.isFinite(part.m) && part.m > 0).map(({ w, m, v }) => { const s2 = Math.log(1 + Math.max(v / (m * m), 1e-6)); return { w: w / all, mu: Math.log(m) - s2 / 2, s: Math.sqrt(s2) } })
  const instant = parts.filter(part => part.m <= 0).reduce((sum, part) => sum + part.w, 0) / (all || 1)
  if (!all || instant >= share) return 0
  if (instant + curves.reduce((sum, curve) => sum + curve.w, 0) < share - 1e-9) return Infinity
  let low = Math.min(...curves.map(curve => curve.mu - 5 * curve.s))
  let high = Math.max(...curves.map(curve => curve.mu + 5 * curve.s))
  for (let i = 0; i < 44; i++) { const mid = (low + high) / 2; if (instant + curves.reduce((sum, curve) => sum + curve.w * below((mid - curve.mu) / curve.s), 0) < share) low = mid; else high = mid }
  return Math.exp((low + high) / 2)
}
export const measure = (parts: Part[]): Percentiles => ({ ms: whole(parts)[0], p50: quantile(parts, 0.5), p95: quantile(parts, 0.95), p99: quantile(parts, 0.99) })
/** Where the slices end that stand for a curve. They get thinner towards the slow end, where p95 and p99 are. */
const SLICES = [0, 0.1, 0.25, 0.4, 0.55, 0.7, 0.8, 0.87, 0.92, 0.95, 0.97, 0.982, 0.99, 0.994, 0.997, 0.999, 1]
/** The slowest of `n` that start together. `n` may be a fraction. */
export function slowest(parts: Part[], n: number): Part[] {
  if (n <= 0) return sure(0)
  if (n <= 1) return either([[n, parts], [1 - n, sure(0)]])
  if (!Number.isFinite(whole(parts)[0])) return sure(Infinity, Infinity)
  // All of them are faster than x with the chance of one of them to the power of n.
  const at = (share: number) => quantile(parts, Math.min(0.99999, Math.max(1e-5, share)) ** (1 / n))
  return SLICES.slice(1).map((end, i) => { const start = SLICES[i]; return { w: end - start, m: at((start + end) / 2), v: (at(end) - at(start)) ** 2 / 12 } })
}
