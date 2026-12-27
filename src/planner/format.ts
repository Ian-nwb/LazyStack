export const nf = new Intl.NumberFormat('en')
/** 1,234,567 as 1.23M: three digits are all an estimate deserves. */
export function short(value: number): string {
  if (!Number.isFinite(value)) return 'no limit'
  if (value >= 1e9) return `${+(value / 1e9).toPrecision(3)}B`
  if (value >= 1e6) return `${+(value / 1e6).toPrecision(3)}M`
  if (value >= 1e4) return `${+(value / 1e3).toPrecision(3)}K`
  return nf.format(value >= 100 ? Math.round(value) : +value.toPrecision(2))
}
/** Two digits, for places without room: 4.1K. */
export const brief = (value: number) => (value >= 1000 && value < 1e4 ? `${+(value / 1e3).toPrecision(2)}K` : short(+value.toPrecision(2)))
/** How busy a part is. Workers that wait for something overloaded have no end to their queue. */
export const percent = (load: number) => (Number.isFinite(load) ? `${nf.format(Math.round(load * 100))}%` : 'over 100%')
export const rate = (value: number) => (Number.isFinite(value) ? `${short(value)}/s` : 'no limit')
export function time(ms: number): string {
  if (!Number.isFinite(ms)) return 'too slow'
  if (ms >= 1000) return `${+(ms / 1000).toPrecision(2)} s`
  return `${ms >= 10 ? Math.round(ms) : +ms.toPrecision(2)} ms`
}
