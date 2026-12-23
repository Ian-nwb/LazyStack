import React from 'react'
import { PAGE_GROUPS, PageId } from '../navigation'
import { useTr } from '../i18n'

export const Sidebar: React.FC<{ page: PageId; onNavigate: (page: PageId) => void; badges: Partial<Record<PageId, React.ReactNode>> }> = ({ page, onNavigate, badges }) => {
  const tr = useTr()
  return (
    <nav aria-label={tr('Pages')} className="w-52 shrink-0 overflow-y-auto border-r border-surface-700 bg-surface-900 px-3 py-4">
      {PAGE_GROUPS.map(group => (
        <div key={group.label} className="mb-5">
          {group.label && <h2 className="px-3 pb-1.5 text-xs font-semibold text-zinc-500">{tr(group.label)}</h2>}
          <ul className="space-y-0.5">
            {group.pages.map(({ id, label, icon: Icon }) => {
              const active = id === page
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-left ${active ? 'bg-zinc-100 text-zinc-950 font-semibold' : 'text-zinc-300 hover:bg-surface-800 hover:text-white'}`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="flex-1 truncate">{tr(label)}</span>
                    {badges[id] !== undefined && <span className={`text-xs tabular-nums ${active ? 'text-zinc-950' : 'text-zinc-500'}`}>{badges[id]}</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}
