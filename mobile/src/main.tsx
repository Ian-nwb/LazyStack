import React from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { shell } from './phone'
import { HOSTS } from '../../src/planner/data/hosts'
import { SERVICES } from '../../src/planner/data/services'
import logoFiles from './data/logos.json'
import '../../src/index.css'
import './styles.css'

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)

// The Android app has all files inside; only the website needs the offline copy.
if (import.meta.env.PROD && 'serviceWorker' in navigator && !shell) {
  addEventListener('load', async () => {
    const registration = await navigator.serviceWorker.register('./sw.js').catch(() => null)
    if (!registration) return
    const ready = await navigator.serviceWorker.ready
    const logos = [...Object.values(logoFiles as Record<string, string>), ...[...HOSTS, ...SERVICES].flatMap(item => item.logo ?? [])]
    ready.active?.postMessage({ type: 'keep', urls: ['./', ...performance.getEntriesByType('resource').map(entry => entry.name).filter(url => url.startsWith(location.origin) && !url.endsWith('sw.js')), ...new Set(logos.map(file => `./logos/${file}`))] })
  })
}
