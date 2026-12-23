import React from 'react'
import { Blocks, Boxes, BrainCircuit, ChartColumn, CircleDot, Cloud, Hexagon, Landmark, Languages, Radio, Rocket, SlidersHorizontal, Smartphone, Split, Workflow, Folder, LucideIcon } from 'lucide-react'

const ICONS: Record<string, LucideIcon> = {
  'monorepo': Boxes,
  'microservices': Workflow,
  'polyglot': Languages,
  'hexagonal': Hexagon,
  'serverless': Cloud,
  'cqrs': Split,
  'custom': SlidersHorizontal,
  'domain-driven': Landmark,
  'modular-monolith': Blocks,
  'event-driven': Radio,
  'data-platform': ChartColumn,
  'ai-ml-platform': BrainCircuit,
  'clean-architecture': CircleDot,
  'jamstack-edge': Rocket,
  'mobile-crossplatform': Smartphone
}

/** The line icon for an architecture layout, drawn like every other icon in the app. */
export const ArchitectureIcon: React.FC<{ preset: string }> = ({ preset }) => {
  const Icon = ICONS[preset] || Folder
  return <Icon className="w-4 h-4 text-zinc-300 shrink-0" aria-hidden="true" />
}
