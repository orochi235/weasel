import { useMemo } from 'react';
import { defineAction, type ToolKeybinding } from '@weasel-js/routing';
import type { PolygonPath } from '@weasel-js/geom';
import { type Tool, type AnyScene } from '@weasel-js/core';
import { ANY_MODS } from '@weasel-js/gestures';
import { planSnip } from './snip';
import { useStrokeClickTool, type StrokeClickExtras, type StrokeClickToolOptions } from '../shared/strokeClickTool';
import { createPiecePreview } from './piecePreview';
import { icon } from '../icons.gen';
import type {} from '../actionParamSchema';

/** Options for `useSnipTool`; the default keybinding is `{ key: 'Y' }`. */
export type UseSnipToolOptions = StrokeClickToolOptions;

const SNIP_KEY: ToolKeybinding = { key: 'Y' };
const SNIP_PREVIEW_ID = 'snip.preview';
const SNIP_UNPREVIEW_ID = 'snip.unpreview';

/**
 * Snip tool. A click on a stroke removes its piece between the
 * crossings on either side — a declarative shell over the `snipPath` action,
 * which owns the hit-test and the commit. While it is up, the piece under the
 * pointer is drawn dashed, through the same `planSnip` the click commits.
 */
export function useSnipTool(options: UseSnipToolOptions = {}): Tool {
  const extras = useMemo<StrokeClickExtras>(() => {
    const preview = createPiecePreview();
    const action = defineAction({
      id: SNIP_PREVIEW_ID,
      label: 'Snip: show the piece under the pointer',
      eligible: { capability: 'shape.create' },
      requires: ['scene', 'view', 'actionParams'],
      invoker: {
        timing: 'immediate',
        run: (deps, params) => {
          // The click's reach, `snipPath`'s tunings included.
          const reach = deps.actionParams?.('snipPath', params ?? {}) ?? params;
          const plan = deps.scene ? planSnip(deps, reach) : null;
          const scene = deps.scene as AnyScene | undefined;
          preview.show(plan && scene ? { path: plan.result.removed as PolygonPath, scene } : null);
        },
      },
    });
    const clear = defineAction({
      id: SNIP_UNPREVIEW_ID,
      label: 'Snip: stop showing the piece',
      eligible: { capability: 'shape.create' },
      invoker: { timing: 'immediate', run: () => preview.show(null) },
    });
    return {
      actions: [action, clear],
      bindings: [
        { spec: { kind: 'hover', mods: ANY_MODS }, actionId: SNIP_PREVIEW_ID, opts: { id: 'snip.hover' } },
        { spec: { kind: 'hover', motion: 'leave', mods: ANY_MODS }, actionId: SNIP_UNPREVIEW_ID, opts: { id: 'snip.leave' } },
      ],
      overlay: preview.layer,
      onDeactivate: () => preview.show(null),
    };
  }, []);
  return useStrokeClickTool(
    { id: 'snip', label: 'Snip', icon: icon('snip'), hookName: 'useSnipTool', actionId: 'snipPath', keybinding: SNIP_KEY },
    options,
    extras,
  );
}
