import { useCallback, useState } from 'react'
import type { ProjectSettings } from '../types'
import { withoutVariableValues } from '../utils/appVariables'
import { load, save } from './storage'

/** Things kept between sessions beside the draft: saved stacks, recent projects and favourite frameworks. */
export interface SavedStack { id: string; name: string; savedAt: string; settings: Omit<ProjectSettings, 'parentDir' | 'targetDir'> }
export interface RecentProject { dir: string; name: string; openedAt: string }

const RECENT_LIMIT = 10

function useStored<T>(key: string, fallback: T, isValid: (value: any) => boolean) {
  const [value, setValue] = useState<T>(() => load(key, fallback, isValid))
  const update = useCallback((change: (value: T) => T) => setValue(current => {
    const next = change(current)
    save(key, next)
    return next
  }), [key])
  return [value, update] as const
}

export function useLibrary() {
  const [stacks, setStacks] = useStored<SavedStack[]>('stacks', [], Array.isArray)
  const [recent, setRecent] = useStored<RecentProject[]>('recent', [], Array.isArray)
  const [favourites, setFavourites] = useStored<string[]>('favourites', [], Array.isArray)

  return {
    stacks, recent, favourites,
    /** Saving under an existing name replaces that stack. Variable values stay out, as in lazystack.json. */
    saveStack: (name: string, settings: ProjectSettings) => {
      const { parentDir: _parent, targetDir: _target, ...portable } = withoutVariableValues(settings)
      setStacks(list => [{ id: `stack_${Date.now()}`, name, savedAt: new Date().toISOString(), settings: portable }, ...list.filter(item => item.name !== name)])
    },
    removeStack: (id: string) => setStacks(list => list.filter(item => item.id !== id)),
    addRecent: (dir: string, name: string) => setRecent(list => [{ dir, name, openedAt: new Date().toISOString() }, ...list.filter(item => item.dir !== dir)].slice(0, RECENT_LIMIT)),
    removeRecent: (dir: string) => setRecent(list => list.filter(item => item.dir !== dir)),
    toggleFavourite: (techId: string) => setFavourites(list => list.includes(techId) ? list.filter(id => id !== techId) : [...list, techId])
  }
}
export type Library = ReturnType<typeof useLibrary>
