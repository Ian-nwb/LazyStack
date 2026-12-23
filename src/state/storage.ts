/** localStorage that never throws: private windows, full disks and old data all fall back to `fallback`. */
export function load<T>(key: string, fallback: T, isValid: (value: any) => boolean = () => true): T {
  try {
    const raw = localStorage.getItem(`lazystack.${key}`)
    if (raw === null) return fallback
    const value = JSON.parse(raw)
    return isValid(value) ? value : fallback
  } catch {
    return fallback
  }
}

export function save(key: string, value: unknown): boolean {
  try {
    if (value === undefined) localStorage.removeItem(`lazystack.${key}`)
    else localStorage.setItem(`lazystack.${key}`, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
