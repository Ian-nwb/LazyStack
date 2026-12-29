import React, { useDeferredValue, useMemo, useState } from 'react'
import type { ProjectSettings, ScaffoldExtras } from '../types'
import { planScaffold } from '../../electron/scaffolding/plan'
import { createDatabaseCredentials } from '../../electron/scaffolding/templates/meta'
import { DATABASE_CATALOG } from '../data/databases'
import { resolveStructurePaths } from '../data/structurePresets'
import { BlueprintMarkdownExport, NetworkTopologyDiagram, ServiceDiagram } from '../components/BlueprintDiagrams'
import { FileBrowser } from '../components/FileBrowser'
import { ScaffoldExtrasBar } from '../components/ScaffoldExtrasPanel'
import { Notice, Page } from '../components/ui'
import { useTr } from '../i18n'

const NothingYet: React.FC = () => {
  const tr = useTr()
  return <p className="py-10 text-sm text-zinc-400">{tr('Add an app first. This page fills in from your stack.')}</p>
}

/** Every file the generator will write, computed by the generator's own planner. */
export const FilesScreen: React.FC<{ settings: ProjectSettings; onChangeExtras?: (extras: ScaffoldExtras | undefined) => void }> = ({ settings, onChangeExtras }) => {
  const tr = useTr()
  const stack = useDeferredValue(settings)
  const plan = useMemo(() => {
    if (!stack.apps.length) return null
    try {
      const named = { ...stack, projectName: stack.projectName || 'my-project' }
      const files = planScaffold(named, createDatabaseCredentials(named)).files
      return { files: Object.fromEntries(Object.entries(files).map(([path, file]) => [path, file.content])), error: null }
    } catch (error) {
      return { files: {}, error: (error as Error).message }
    }
  }, [stack])
  const infra = resolveStructurePaths(settings).infraDir
  const shortcuts = [
    { label: 'Compose', path: `${infra}/docker-compose.yml` },
    { label: '.env', path: '.env' },
    { label: 'README', path: 'README.md' },
    { label: 'CI/CD', path: '.github/workflows/deploy.yml' },
    ...Object.keys(plan?.files || {}).filter(path => /\/main\.tf$/.test(path)).slice(0, 1).map(path => ({ label: 'Terraform', path })),
    ...Object.keys(plan?.files || {}).filter(path => /(k8s|kubernetes|helm)\/.*\.ya?ml$/.test(path)).slice(0, 1).map(path => ({ label: 'Kubernetes', path })),
    { label: 'lazystack.json', path: 'lazystack.json' }
  ]
  return (
    <Page fill title={tr('Files')} lead={plan && !plan.error ? tr(`All ${Object.keys(plan.files).length} files as they will be written. Passwords shown here are examples; real ones are made when you generate.`) : undefined}>
      {onChangeExtras && plan && !plan.error && <ScaffoldExtrasBar extras={settings.extras} onChange={onChangeExtras} />}
      {!plan ? <NothingYet /> : plan.error ? <Notice tone="error">{tr('The files cannot be shown until the stack is valid.')} {plan.error}</Notice> : <FileBrowser files={plan.files} shortcuts={shortcuts} />}
    </Page>
  )
}

export const DiagramScreen: React.FC<{ settings: ProjectSettings }> = ({ settings }) => {
  const tr = useTr()
  const [view, setView] = useState<'services' | 'network'>('services')
  return (
    <Page title={tr('Diagram')} actions={
      <>
        <div className="flex rounded-lg border border-surface-650 p-0.5" role="group" aria-label={tr('View')}>
          {([['services', 'Services'], ['network', 'Network']] as const).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} className={`px-3 py-1 rounded-md text-sm font-medium ${view === id ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-white'}`}>{tr(label)}</button>
          ))}
        </div>
        <BlueprintMarkdownExport settings={settings} />
      </>
    }>
      {view === 'services' ? <ServiceDiagram settings={settings} /> : <NetworkTopologyDiagram settings={settings} />}
    </Page>
  )
}

export const PortsScreen: React.FC<{ settings: ProjectSettings }> = ({ settings }) => {
  const tr = useTr()
  const paths = resolveStructurePaths(settings)
  const rows = [
    ...settings.apps.map(app => ({
      key: app.id, name: paths.getAppRelativePath(app.folderName, app.id, app.role), kind: tr(app.role), usedBy: '',
      host: app.port ? String(app.port) : '', container: app.runMode === 'docker' && app.port ? String(app.port) : '', runs: app.runMode === 'docker' ? 'Docker' : tr('This machine')
    })),
    ...settings.databases.filter(db => db.enabled).map((db, index) => {
      const option = DATABASE_CATALOG.find(item => item.id === db.type)
      const cloud = Boolean(option?.isCloud && db.type !== 'pocketbase')
      const owner = settings.apps.find(app => app.id === db.assignedAppId)
      return {
        key: db.id || `${db.type}-${index}`, name: db.customName || option?.name || db.type, kind: tr(option?.category || 'database'), usedBy: owner ? owner.folderName : tr('All apps'),
        host: cloud || !db.port ? '' : String(db.port), container: cloud || !db.port ? '' : String(option?.containerPort || option?.defaultPort || db.port), runs: cloud ? tr('Cloud service') : db.type === 'sqlite' ? tr('A file') : 'Docker'
      }
    }),
    ...(settings.proxy.type !== 'none' ? [{ key: 'gateway', name: tr('Gateway'), kind: settings.proxy.type, usedBy: tr('All apps'), host: String(settings.proxy.httpPort), container: String(settings.proxy.httpPort), runs: 'Docker' }] : [])
  ]
  return (
    <Page title={tr('Ports')} lead={tr('Where to reach each part of the stack from your browser, and the port it uses inside Docker.')}>
      {!settings.apps.length && !settings.databases.some(db => db.enabled) ? <NothingYet /> : (
        <div className="overflow-x-auto rounded-lg border border-surface-700">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-900 text-[13px] text-zinc-400">
              <tr>{['Name', 'Type', 'Used by', 'Port on this machine', 'Port in Docker', 'Runs in'].map(label => <th key={label} scope="col" className="px-4 py-2.5 font-semibold">{tr(label)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-surface-700">
              {rows.map(row => (
                <tr key={row.key} className="hover:bg-surface-850">
                  <th scope="row" className="px-4 py-3 font-semibold text-white">{row.name}</th>
                  <td className="px-4 py-3 text-zinc-400">{row.kind}</td>
                  <td className="px-4 py-3 text-zinc-400">{row.usedBy || '–'}</td>
                  <td className="px-4 py-3 font-mono tabular-nums">{row.host || '–'}</td>
                  <td className="px-4 py-3 font-mono tabular-nums">{row.container || '–'}</td>
                  <td className="px-4 py-3">{row.runs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  )
}
