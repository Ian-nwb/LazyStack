import { Component, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { BookOpen, Gauge, GraduationCap, Workflow, type LucideIcon } from 'lucide-react'
import { clearAll, undo } from './builder/store'
import { shell } from './phone'
import { Library } from './screens/Library'
import { DbPage, LayoutPage, TechPage, TestPage } from './screens/Entry'
import { GuidePage, Guides } from './screens/Guides'
import { Performance } from './screens/Performance'
import { Build } from './screens/Build'

const TABS: [string, string, LucideIcon][] = [['library', 'Library', BookOpen], ['performance', 'Performance', Gauge], ['guides', 'Guides', GraduationCap], ['build', 'Build', Workflow]]
const TAB_OF: Record<string, string> = { tech: 'library', db: 'library', proxy: 'library', layout: 'library', test: 'library', guide: 'guides' }
const route = () => { const [page = '', id = ''] = location.hash.replace(/^#\//, '').split('?')[0].split('/'); return { page: page === 'speed' ? 'performance' : page || 'library', id: decodeURIComponent(id) } }

function readTheme(): boolean {
  try { const saved = localStorage.getItem('pocket-theme'); if (saved) return saved === 'light' } catch { /* private mode */ }
  return matchMedia('(prefers-color-scheme: light)').matches
}

/** A mistake in one screen does not blank the whole app, and one step back is often enough to go on. */
class Catch extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    const after = (action: () => void) => () => { action(); this.setState({ failed: false }) }
    return <div className="column py-20 text-center" role="alert"><h1 className="text-xl font-bold">This screen stopped</h1><p className="mt-1 text-zinc-400">Something in it went wrong. The stacks you saved are still there.</p><div className="mt-4 flex flex-wrap justify-center gap-2"><button type="button" className="btn btn-primary" onClick={after(undo)}>Undo the last step</button><button type="button" className="btn" onClick={after(clearAll)}>Clear all</button></div></div>
  }
}

export function App() {
  const [{ page, id }, setRoute] = useState(route)
  const [light, setLight] = useState(readTheme)
  const screen = useRef<HTMLElement>(null)
  const offsets = useRef(new Map<string, number>())
  const key = `${page}/${id}`

  useEffect(() => {
    const change = () => setRoute(route())
    addEventListener('hashchange', change)
    return () => removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    document.body.classList.toggle('light-mode', light)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#ffffff' : '#050505')
    shell?.setLight(light)
  }, [light])
  // A list comes back where you left it; a new page starts at the top.
  useLayoutEffect(() => {
    const element = screen.current!
    element.scrollTop = offsets.current.get(key) ?? 0
    const keep = () => offsets.current.set(key, element.scrollTop)
    element.addEventListener('scroll', keep, { passive: true })
    return () => element.removeEventListener('scroll', keep)
  }, [key])

  const toggleTheme = () => setLight(value => { try { localStorage.setItem('pocket-theme', value ? 'dark' : 'light') } catch { /* private mode */ } return !value })
  const tab = TAB_OF[page] || (TABS.some(([name]) => name === page) ? page : 'library')
  const current = page === 'tech' ? <TechPage key={id} id={id} /> : page === 'db' ? <DbPage key={id} id={id} kind="db" /> : page === 'proxy' ? <DbPage key={id} id={id} kind="proxy" /> : page === 'layout' ? <LayoutPage id={id} /> : page === 'test' ? <TestPage id={id} />
    : page === 'guide' ? <GuidePage id={id} /> : page === 'guides' ? <Guides /> : page === 'performance' ? <Performance /> : page === 'build' ? <Build /> : <Library light={light} onTheme={toggleTheme} />
  return (
    <div className="app">
      <main ref={screen} className="screen" tabIndex={-1}><Catch key={key}>{current}</Catch></main>
      <nav className="tabs" aria-label="Main">
        {TABS.map(([name, label, Icon]) => <a key={name} href={`#/${name}`} aria-current={tab === name ? 'page' : undefined}><Icon size={22} strokeWidth={1.75} aria-hidden />{label}</a>)}
      </nav>
    </div>
  )
}
