import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, CircleAlert, Loader2, RefreshCw, Wrench } from 'lucide-react'
import type { ProjectSettings } from '../types'
import { TECH_CATALOG } from '../data/frameworks'
import { getAppManualSetup, getDatabaseManualSetup } from '../data/manualSetup'
import { findStackProblems } from '../utils/stackProblems'
import { applyPortMoves, applyPortSuggestions, collectPortUses, findPortConflicts, planMachinePortMoves } from '../utils/portCheck'
import { auditTools, checkPorts, ToolAudit } from '../utils/host'
import { SetupSteps } from '../components/ReadmeReminder'
import { Page } from '../components/ui'
import { localizeValidation, useI18n, useTr } from '../i18n'
import type { PageId } from '../navigation'

type State = 'ok' | 'fix' | 'note' | 'busy'

const Item: React.FC<{ state: State; title: string; detail?: React.ReactNode; action?: React.ReactNode }> = ({ state, title, detail, action }) => {
  const tr = useTr()
  const icon = {
    ok: <Check className="w-4 h-4 text-emerald-400" aria-label={tr('OK')} />,
    fix: <CircleAlert className="w-4 h-4 text-rose-400" aria-label={tr('Needs fixing')} />,
    note: <Wrench className="w-4 h-4 text-amber-400" aria-label={tr('Needs attention')} />,
    busy: <Loader2 className="w-4 h-4 text-zinc-400 animate-spin" aria-label={tr('Checking')} />
  }[state]
  return (
    <li className="flex items-start gap-3 px-4 py-3 border-b border-surface-700 last:border-b-0">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0 flex-1"><p className="text-sm font-medium text-white">{title}</p>{detail && <div className="mt-1 text-[13px] text-zinc-400">{detail}</div>}</div>
      {action}
    </li>
  )
}

const Group: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section><h2 className="section-title mb-3">{title}</h2><ul className="rounded-lg border border-surface-700">{children}</ul></section>
)

/** Everything worth knowing before generating: blueprint problems, missing tools, busy ports, manual steps. */
export const ReadyScreen: React.FC<{ settings: ProjectSettings; onChange: (settings: ProjectSettings) => void; onNavigate: (page: PageId) => void }> = ({ settings, onChange, onNavigate }) => {
  const tr = useTr()
  const { lang } = useI18n()
  const [tools, setTools] = useState<ToolAudit[] | 'failed' | null>(null)
  const [ports, setPorts] = useState<Array<{ port: number; inUse: boolean; process?: string }> | 'failed' | null>(null)
  const problems = findStackProblems(settings)
  const uses = useMemo(() => collectPortUses(settings), [settings])
  const portKey = [...new Set(uses.map(use => use.port))].sort((a, b) => a - b).join(',')

  const check = useCallback(async (refresh = false) => {
    setTools(null)
    setPorts(null)
    await Promise.all([
      auditTools(refresh).then(result => setTools(Array.isArray(result) ? result : 'failed'), () => setTools('failed')),
      checkPorts(portKey ? portKey.split(',').map(Number) : []).then(setPorts, () => setPorts('failed'))
    ])
  }, [portKey])
  useEffect(() => { void check() }, [check])

  // Docker replaces the toolchain of an app that runs in a container, so only host apps need their own tools.
  const needed = new Map<string, { label: string; hint?: string; apps: string[]; required: boolean }>()
  const usesDocker = settings.apps.some(app => app.runMode === 'docker') || settings.databases.some(db => db.enabled) || settings.proxy.type !== 'none'
  if (usesDocker && settings.apps.length) needed.set('docker', { label: 'Docker', hint: 'https://docs.docker.com/get-docker/', apps: [], required: true })
  for (const app of settings.apps) for (const tool of TECH_CATALOG.find(tech => tech.id === app.techId)?.requires || []) {
    const entry = needed.get(tool.binary) || { label: tool.label, hint: tool.installHint, apps: [], required: false }
    entry.apps.push(app.folderName)
    if (app.runMode === 'host') entry.required = true
    needed.set(tool.binary, entry)
  }
  const found = (binary: string) => Array.isArray(tools) ? tools.find(tool => tool.binary === binary || tool.id === binary) : undefined

  const busy = Array.isArray(ports) ? ports.filter(item => item.inUse && uses.some(use => use.port === item.port)) : []
  const conflicts = findPortConflicts(settings)
  const moveBusy = async () => {
    const probe = async (list: number[]) => new Set((await checkPorts(list)).filter(item => item.inUse).map(item => item.port))
    const { moves } = await planMachinePortMoves(settings, busy.map(item => item.port), probe)
    if (moves.length) onChange(applyPortMoves(settings, moves))
  }

  const manual = [
    ...settings.apps.map(app => ({ key: app.id, name: app.folderName, setup: getAppManualSetup(app) })),
    ...settings.databases.filter(db => db.enabled).map((db, index) => ({ key: db.id || `${db.type}${index}`, name: db.customName || db.type, setup: getDatabaseManualSetup(db) }))
  ].filter(item => item.setup)

  if (!settings.apps.length) return (
    <Page title={tr('Ready check')}><p className="text-sm text-zinc-400">{tr('Add an app first. This page fills in from your stack.')}</p><button type="button" className="btn mt-4" onClick={() => onNavigate('apps')}>{tr('Go to Apps')}</button></Page>
  )

  return (
    <Page title={tr('Ready check')} lead={tr('What this computer needs before you generate and run the stack.')}
      actions={<button type="button" className="btn" onClick={() => void check(true)} disabled={!tools || !ports}><RefreshCw className="w-4 h-4" /> {tr('Check again')}</button>}>
      <div className="max-w-4xl space-y-8">
        <Group title={tr('Stack')}>
          {problems.errors.length === 0 && <Item state="ok" title={tr('The stack is valid and can be generated.')} />}
          {problems.errors.map(error => <Item key={error} state="fix" title={localizeValidation(error, lang)} />)}
          {conflicts.length > 0 && <Item state="note" title={tr('LazyStack can pick free ports for these conflicts.')} action={<button type="button" className="btn shrink-0" onClick={() => onChange(applyPortSuggestions(settings, conflicts))}>{tr('Fix ports')}</button>} />}
          {problems.warnings.map(warning => <Item key={warning} state="note" title={tr(warning)} />)}
        </Group>

        <Group title={tr('Tools')}>
          {tools === null && <Item state="busy" title={tr('Looking for installed tools…')} />}
          {tools === 'failed' && <Item state="note" title={tr('The installed tools could not be read.')} />}
          {Array.isArray(tools) && [...needed].map(([binary, tool]) => {
            const audit = found(binary)
            const missing = !audit?.installed
            const where = tool.apps.length ? tool.apps.join(', ') : tr('Containers')
            return <Item key={binary} state={!missing ? 'ok' : tool.required ? 'fix' : 'note'} title={tool.label}
              detail={!missing ? [audit?.version, where].filter(Boolean).join(' · ') : <>{where} · {tool.required ? tr('Not installed.') : tr('Not installed. Only needed to run the app outside Docker.')}</>}
              action={missing ? <button type="button" className="btn shrink-0" onClick={() => onNavigate('tools')}>{tr('Host tools')}</button> : undefined} />
          })}
        </Group>

        <Group title={tr('Ports')}>
          {ports === null && <Item state="busy" title={tr('Checking ports…')} />}
          {ports === 'failed' && <Item state="note" title={tr('The ports on this computer could not be checked.')} />}
          {Array.isArray(ports) && busy.length === 0 && <Item state="ok" title={tr('Every port this stack uses is free.')} />}
          {busy.map((item, index) => (
            <Item key={item.port} state="fix" title={`${tr('Port')} ${item.port}: ${uses.filter(use => use.port === item.port).map(use => use.owner).join(', ')}`}
              detail={item.process ? `${tr('Used by')} ${item.process}` : tr('Used by another program.')}
              action={index === 0 ? <button type="button" className="btn shrink-0" onClick={() => void moveBusy()}>{tr('Use free ports')}</button> : undefined} />
          ))}
        </Group>

        <Group title={tr('Steps only you can do')}>
          {manual.length === 0 && <Item state="ok" title={tr('None for this stack.')} />}
          {manual.map(item => <Item key={item.key} state="note" title={item.name} detail={<SetupSteps setup={item.setup!} />} />)}
        </Group>
      </div>
    </Page>
  )
}
