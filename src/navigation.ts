import { Activity, Boxes, Database, FolderTree, Globe, Home, Layers, Network, Play, Server, Share2, Stethoscope, Workflow, type LucideIcon } from 'lucide-react'

export type PageId = 'start' | 'apps' | 'databases' | 'gateway' | 'structure' | 'canvas' | 'files' | 'diagram' | 'ports' | 'hosting' | 'ready' | 'run' | 'tools'

export interface PageItem { id: PageId; label: string; icon: LucideIcon }

/** The sidebar, in order. The command palette and the Alt+number shortcuts read the same list. */
export const PAGE_GROUPS: Array<{ label: string; pages: PageItem[] }> = [
  { label: '', pages: [{ id: 'start', label: 'Start', icon: Home }] },
  { label: 'Build', pages: [
    { id: 'apps', label: 'Apps', icon: Layers },
    { id: 'databases', label: 'Databases', icon: Database },
    { id: 'gateway', label: 'Gateway', icon: Globe },
    { id: 'structure', label: 'Structure', icon: FolderTree },
    { id: 'canvas', label: 'Canvas', icon: Workflow }
  ] },
  { label: 'Review', pages: [
    { id: 'files', label: 'Files', icon: Boxes },
    { id: 'diagram', label: 'Diagram', icon: Share2 },
    { id: 'ports', label: 'Ports', icon: Network },
    { id: 'hosting', label: 'Hosting', icon: Server },
    { id: 'ready', label: 'Ready check', icon: Activity }
  ] },
  { label: 'Project', pages: [
    { id: 'run', label: 'Run', icon: Play },
    { id: 'tools', label: 'Host tools', icon: Stethoscope }
  ] }
]

export const PAGES = PAGE_GROUPS.flatMap(group => group.pages)
