import React from 'react'
import { Canvas as SharedCanvas, type CanvasHandle } from '../../../src/planner/Canvas'
import type { Result, Stack } from '../../../src/planner/engine'
import type { Effect } from '../../../src/planner/outlook'
import { HostLogo, Logo } from '../ui'
import { canLink, link, patchNode } from './store'

export type { CanvasHandle }
interface Props { stack: Stack; result: Result; /** What each condition does, by its id. */ around: Map<string, Effect>; /** A button stands in the top right corner. */ corner: boolean; linking: string | null; onLinking: (id: string | null) => void; onOpen: (id: string) => void; onEdge: (id: string) => void }

/** Pocket wrapper binding the shared Canvas to Pocket's store. */
export const Canvas = React.forwardRef<CanvasHandle, Props>(function Canvas(props, ref) {
  return (
    <SharedCanvas
      ref={ref}
      {...props}
      onMove={(id, x, y, merge) => patchNode(id, { x, y }, merge)}
      onLink={link}
      canLink={canLink}
      renderLogo={(id, kind, size) => <Logo id={id} kind={kind} size={size} />}
      renderHostLogo={(host, size) => <HostLogo host={host} size={size} />}
    />
  )
})
