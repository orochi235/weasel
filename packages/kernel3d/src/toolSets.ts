import { useMemo } from 'react';
import { type Tool } from '@weasel-js/core';
import { toolSet, type ToolSet } from '@weasel-js/routing';
import { useOrbitTool } from './orbit/tools';

/** The ids `useKernel3dTools` keys its tools by. */
export type Kernel3dToolId = 'orbit';

/** The 3D camera tools, named for the `view` palette group they sit in. */
export const KERNEL3D_TOOLS: ToolSet<Kernel3dToolId> = toolSet('view', ['orbit'], { label: '3D view' });

/** Every tool in {@link KERNEL3D_TOOLS}, keyed by id, for `<SceneCanvas tools>`. */
export function useKernel3dTools(): Record<Kernel3dToolId, Tool> {
  const orbit = useOrbitTool();
  return useMemo(() => ({ orbit }), [orbit]);
}
