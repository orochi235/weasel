import type { ToolsApi } from '@weasel-js/core';
import type { ReadonlyModeRegistry } from '@weasel-js/modes';
import { useEffect, useRef } from 'react';
import { usePref } from './prefs';

/** Whether `tools.setActive(id)` takes `id`: a tool of the registry. `tools.has` also answers true for an ambient
 *  contribution, which is always on and which `setActive` refuses. */
export const canActivate = (tools: Pick<ToolsApi, 'registry'>, id: string): boolean => Object.hasOwn(tools.registry, id);

/** Keeps `tools.lastTool` true to its name: activates the stored tool once the
 *  canvas has built its tools, then stores each tool the user switches to.
 *  Given `modes`, a tool picked inside a mode that names a default tool is not
 *  stored: leaving the mode puts back the tool it replaced. */
export function useLastTool(tools: ToolsApi | null, modes?: ReadonlyModeRegistry): void {
  const [lastTool, setLastTool] = usePref('tools.lastTool');
  const restored = useRef(false);
  const active = tools?.active ?? null;
  // A remount restores again: StrictMode's would otherwise store the tool the restore is replacing.
  useEffect(() => () => {
    restored.current = false;
  }, []);
  useEffect(() => {
    if (!tools) return;
    if (!restored.current) {
      restored.current = true;
      if (lastTool !== active && canActivate(tools, lastTool)) tools.setActive(lastTool);
      return;
    }
    if (modes?.current().defaultTool !== undefined) return;
    if (active !== null && active !== lastTool) setLastTool(active);
    // The pref is read once, at restore; after that the active tool leads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tools, active]);
}
