import { useI18n, useTr } from '../i18n'
import React from 'react'
import { ExternalLink } from 'lucide-react'
import { CartApp, HostingType, ProjectSettings } from '../types'
import { BEFORE_YOU_PICK, HOSTING_CREDIT, HOSTING_OPTIONS, VPS_VS_CLOUD_VM_NOTE, isHostingType } from '../data/hosting'
import { generatedFileLabel, hostingLabel, planHosting, resolveGeneratedFiles } from '../utils/hostingPlanner'
import { Select } from './Select'

interface HostingPlannerProps {
  settings: ProjectSettings
  onUpdateApp?: (id: string, updates: Partial<CartApp>) => void
}

const USE_SUGGESTION = '__suggested__'

/** Blueprint "Hosting" tab: where each app runs (local by default) and what the planner suggests. Advice only. */
export const HostingPlanner: React.FC<HostingPlannerProps> = ({ settings, onUpdateApp }) => {
  const tr = useTr()
  const { lang } = useI18n()
  const plan = planHosting(settings)

  const choose = (app: CartApp, value: string, suggested: HostingType | null) => {
    if (!onUpdateApp) return
    // `local` is the default, so it is stored as "no hosting field" and old blueprints stay unchanged.
    const next = value === USE_SUGGESTION ? suggested ?? undefined : isHostingType(value) ? value : undefined
    onUpdateApp(app.id, { hosting: next === 'local' ? undefined : next })
  }

  return (
    <div className="space-y-6 font-sans">
      {lang === 'zh' ? (
        <p className="text-[13px] text-zinc-400 max-w-3xl">
          在你选择运行位置之前，每个应用都<span className="text-white font-semibold">仅在本地运行</span>。建议根据每个应用的角色、框架和连接得出，仅供参考：
          选择的类型会保存到蓝图和<span className="font-mono text-zinc-300"> docs/hosting.md</span> 中，不会改变生成的部署文件。
        </p>
      ) : (
        <p className="text-[13px] text-zinc-400 max-w-3xl">
        Every app is <span className="text-white font-semibold">local only</span> until you choose where it runs. The suggestion comes from
        each app&apos;s role, framework and connections. It&apos;s advice only: choosing a type saves it in the blueprint and in
        <span className="font-mono text-zinc-300"> docs/hosting.md</span>, and doesn&apos;t change the generated deploy files.
        </p>
      )}

      <div className="space-y-3">
        {plan.apps.map(item => {
          const onDevice = item.suggestion.type === null
          return (
            <section key={item.app.id} className="bg-surface-900 border border-surface-700 rounded-xl p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold text-white font-mono">{item.app.folderName}</h3>
                  <p className="text-xs text-zinc-500">{item.tech?.name || item.app.techId} · {item.app.role}</p>
                </div>
                {onDevice && !item.override ? (
                  <span className="text-xs text-zinc-400 border border-surface-700 rounded px-2 py-1">{tr("Runs on the user's device")}</span>
                ) : (
                  <label className="text-xs text-zinc-400 flex items-center gap-2">
                    {tr('Hosting')}
                    <Select
                      value={item.override ?? 'local'}
                      aria-label={tr('Hosting')}
                      align="end"
                      onChange={value => choose(item.app, value, item.suggestion.type)}
                      disabled={!onUpdateApp}
                      className="rounded border border-surface-700 bg-surface-950 px-2 py-1.5 text-[13px] text-white min-w-[10.5rem]"
                      options={[
                        ...(item.suggestion.type && item.suggestion.type !== (item.override ?? 'local')
                          ? [{ value: USE_SUGGESTION, label: tr(`Use suggestion (${hostingLabel(item.suggestion.type)})`) }]
                          : []),
                        ...HOSTING_OPTIONS.map(option => ({
                          value: option.id,
                          label: `${tr(option.label)}${option.id === 'local' ? tr(' (default)') : ''}`
                        }))
                      ]}
                    />
                  </label>
                )}
              </div>

              <div className="mt-3 grid grid-cols-1 lg:grid-cols-3 gap-4 text-[13px]">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-zinc-400 mb-1">{tr('Suggested')}</h4>
                  <p className="text-white font-semibold">{tr(hostingLabel(item.suggestion.type))}</p>
                  <ul className="mt-1 space-y-0.5 text-zinc-400">
                    {item.suggestion.reasons.map(reason => <li key={reason}>{tr(reason)}</li>)}
                  </ul>
                </div>
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-zinc-400 mb-1">{tr('Alternatives')}</h4>
                  {item.suggestion.alternatives.length ? (
                    <ul className="space-y-1 text-zinc-400">
                      {item.suggestion.alternatives.map(alt => (
                        <li key={alt.type}><span className="text-zinc-200">{tr(hostingLabel(alt.type))}</span>: {tr(alt.why)}</li>
                      ))}
                    </ul>
                  ) : <p className="text-zinc-500">{tr('None')}</p>}
                </div>
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-zinc-400 mb-1">
                    {tr(item.effective ? `Files for ${hostingLabel(item.effective)}` : 'Files')}
                  </h4>
                  {item.files.length ? (
                    <ul className="space-y-0.5 text-zinc-400">
                      {item.files.map(file => (
                        <li key={file.kind}>{tr(file.label)}{file.path && <span className="font-mono text-zinc-300"> {file.path}</span>}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-zinc-500">{tr(item.effective ? 'Nothing generated for this type; follow the provider’s setup.' : 'Packaged by its own tooling (see the app README).')}</p>
                  )}
                </div>
              </div>
            </section>
          )
        })}
      </div>

      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-300 mb-2">{tr('Stack notes')}</h3>
        <ul className="list-disc pl-5 space-y-1 text-[13px] text-zinc-400">
          {plan.notes.map(note => <li key={note}>{tr(note)}</li>)}
        </ul>
      </section>

      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-300 mb-2">{tr('Hosting types')}</h3>
        <div className="bg-surface-900 border border-surface-700 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-surface-700 bg-surface-950 text-zinc-400 text-xs uppercase">
                <th className="p-3">{tr('Type')}</th>
                <th className="p-3">{tr('Good for')}</th>
                <th className="p-3">{tr('Watch out for')}</th>
                <th className="p-3">{tr('Examples')}</th>
                <th className="p-3">{tr('Upkeep')}</th>
                <th className="p-3">{tr('LazyStack files')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-700 text-zinc-400 align-top">
              {HOSTING_OPTIONS.map(option => {
                const files = resolveGeneratedFiles(option.id, settings)
                return (
                  <tr key={option.id} className="hover:bg-surface-850">
                    <td className="p-3">
                      <div className="font-semibold text-white">{tr(option.label)}</div>
                      <div className="text-xs text-zinc-500">{tr(option.summary)}</div>
                    </td>
                    <td className="p-3">{option.goodFor.map(tr).join(lang === 'zh' ? '；' : '; ')}</td>
                    <td className="p-3">{option.watchOutFor.map(tr).join(lang === 'zh' ? '；' : '; ')}</td>
                    <td className="p-3">{option.examples.map(tr).join(', ')}</td>
                    <td className="p-3 capitalize">{tr(option.upkeep)}</td>
                    <td className="p-3">{files.length ? files.map(file => tr(generatedFileLabel(file.kind))).join(', ') : '–'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[13px] text-zinc-400"><span className="text-zinc-200 font-semibold">{tr('VPS vs cloud VM.')}</span> {tr(VPS_VS_CLOUD_VM_NOTE)}</p>
      </section>

      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-300 mb-2">{tr('Before you pick')}</h3>
        <ul className="list-disc pl-5 space-y-1 text-[13px] text-zinc-400">
          {BEFORE_YOU_PICK.map(item => <li key={item}>{tr(item)}</li>)}
        </ul>
      </section>

      <p className="text-xs text-zinc-500">
        <a href={HOSTING_CREDIT.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-zinc-400 hover:text-white underline underline-offset-2">
          {tr(HOSTING_CREDIT.text)} <ExternalLink className="w-3 h-3" />
        </a>
      </p>
    </div>
  )
}
