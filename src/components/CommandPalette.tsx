import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { useTr } from '../i18n'

export interface Command { id: string; group: string; label: string; detail?: string; keywords?: string; run: () => void }

/** Best first: exact start of the name, start of a word, anywhere in the name, then other text. */
function score(command: Command, words: string[]): number {
  const label = command.label.toLowerCase()
  const rest = `${command.group} ${command.detail || ''} ${command.keywords || ''}`.toLowerCase()
  let total = 0
  for (const word of words) {
    if (label.startsWith(word)) total += 4
    else if (label.split(/[^\p{L}\p{N}.+#]+/u).some(part => part.startsWith(word))) total += 3
    else if (label.includes(word)) total += 2
    else if (rest.includes(word)) total += 1
    else return 0
  }
  return total
}

export const CommandPalette: React.FC<{ commands: Command[]; onClose: () => void }> = ({ commands, onClose }) => {
  const tr = useTr()
  const dialog = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [query, setQuery] = useState('')
  const [at, setAt] = useState(0)
  useEffect(() => {
    const element = dialog.current!
    if (!element.open) element.showModal()
    return () => element.close()
  }, [])
  const results = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    // With nothing typed: pages and actions only, not 250 frameworks and databases.
    if (!words.length) return commands.filter(command => command.group === 'Go to' || command.group === 'Action')
    return commands.map(command => ({ command, rank: score(command, words) })).filter(item => item.rank > 0).sort((a, b) => b.rank - a.rank).slice(0, 60).map(item => item.command)
  }, [commands, query])
  const active = Math.min(at, Math.max(0, results.length - 1))
  useEffect(() => { list.current?.children[active]?.scrollIntoView({ block: 'nearest' }) }, [active])
  const run = (command?: Command) => { if (!command) return; onClose(); command.run() }

  return (
    <dialog ref={dialog} aria-label={tr('Search')} className="dialog w-[40rem] mt-[12vh]" onCancel={event => { event.preventDefault(); onClose() }} onMouseDown={event => { if (event.target === dialog.current) onClose() }}>
      <label className="relative block border-b border-surface-700">
        <Search className="w-4 h-4 text-zinc-500 absolute left-5 top-1/2 -translate-y-1/2" />
        <input
          autoFocus value={query} onChange={event => { setQuery(event.target.value); setAt(0) }}
          onKeyDown={event => {
            if (event.key === 'ArrowDown') { event.preventDefault(); setAt((active + 1) % Math.max(1, results.length)) }
            else if (event.key === 'ArrowUp') { event.preventDefault(); setAt((active - 1 + results.length) % Math.max(1, results.length)) }
            else if (event.key === 'Enter') { event.preventDefault(); run(results[active]) }
          }}
          role="combobox" aria-expanded="true" aria-controls="palette-results" aria-activedescendant={results[active] ? `palette-${active}` : undefined}
          aria-label={tr('Search')} placeholder={tr('Find a framework, database, page or action')} className="w-full bg-transparent pl-12 pr-5 py-4 text-base outline-none"
        />
      </label>
      <ul ref={list} id="palette-results" role="listbox" aria-label={tr('Results')} className="overflow-y-auto max-h-[26rem] py-2">
        {results.map((command, index) => (
          <li key={command.id} id={`palette-${index}`} role="option" aria-selected={index === active} onMouseMove={() => setAt(index)} onClick={() => run(command)}
            className={`flex items-baseline gap-3 px-5 py-2 text-sm cursor-pointer ${index === active ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-200'}`}>
            <span className="font-medium shrink-0">{command.label}</span>
            {command.detail && <span className={`truncate text-[13px] ${index === active ? '' : 'text-zinc-500'}`}>{command.detail}</span>}
            <span className={`ml-auto shrink-0 text-[13px] ${index === active ? '' : 'text-zinc-500'}`}>{tr(command.group)}</span>
          </li>
        ))}
        {results.length === 0 && <li className="px-5 py-6 text-sm text-zinc-400">{tr('Nothing matches.')}</li>}
      </ul>
    </dialog>
  )
}
