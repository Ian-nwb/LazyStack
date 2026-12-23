import { useTr } from '../i18n'
import React, { useMemo } from 'react'
import { File, Folder, FolderOpen } from 'lucide-react'
import { ProjectSettings } from '../types'
import { planScaffold } from '../../electron/scaffolding/plan'
import { createDatabaseCredentials } from '../../electron/scaffolding/templates/meta'
import { buildPlanTree, PlanTreeNode, PlanTreeOptions } from '../utils/planTree'

/** Builds the display tree for the blueprint from the generator's own plan. */
export function usePlanTree(settings: ProjectSettings, options: PlanTreeOptions = {}): { tree: PlanTreeNode | null; error: string | null } {
  const appDetail = options.appDetail
  return useMemo(() => {
    try {
      const plan = planScaffold(settings, createDatabaseCredentials(settings))
      return { tree: buildPlanTree(plan, settings, { appDetail }), error: null }
    } catch (error) {
      return { tree: null, error: error instanceof Error ? error.message : 'The blueprint could not be planned.' }
    }
  }, [settings, appDetail])
}

const Node: React.FC<{ node: PlanTreeNode }> = ({ node }) => {
  const tr = useTr()
  return (
  <div>
    <div className={`flex items-center gap-1.5 ${node.kind === 'dir' ? 'text-zinc-100' : 'text-zinc-400'}`}>
      {node.kind === 'dir' ? <Folder className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : <File className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />} {node.name}{node.kind === 'dir' ? '/' : ''}
      {node.note && <span className="text-zinc-500 font-sans text-xs ml-1">({tr(node.note)})</span>}
    </div>
    {(node.children.length > 0 || node.hiddenCount) ? (
      <div className="pl-4 border-l border-surface-700 space-y-0.5">
        {node.children.map(child => (
          <Node key={child.path} node={child} />
        ))}
        {node.hiddenCount ? <div className="text-zinc-500">… {node.hiddenCount} {tr('more')}</div> : null}
      </div>
    ) : null}
  </div>
)
}

export const PlanTree: React.FC<{ settings: ProjectSettings; appDetail?: 'none' | 'summary'; caption?: string; className?: string }> = ({ settings, appDetail = 'summary', caption, className }) => {
  const tr = useTr()
  const { tree, error } = usePlanTree(settings, { appDetail })
  if (error || !tree) {
    return <div className="border border-surface-700 rounded-xl p-5 text-[13px] text-zinc-400">{tr('The files cannot be shown until the stack is valid.')} {tr(error || '')}</div>
  }
  return (
    <div className={className || "bg-surface-900 border border-surface-700 rounded-xl p-5 text-zinc-300 leading-relaxed max-w-3xl"}>
      <div className="flex items-center gap-1.5 text-white font-bold mb-2"><FolderOpen className="w-4 h-4 shrink-0" aria-hidden="true" /> {tree.name}/</div>
      <div className="pl-4 border-l border-surface-700 space-y-0.5">
        {tree.children.map(child => <Node key={child.path} node={child} />)}
      </div>
      <p className="mt-4 text-xs text-zinc-500 font-sans">{tr(caption || 'This tree is computed from the files the generator will write. Folders deeper than two levels are collapsed.')}</p>
    </div>
  )
}
