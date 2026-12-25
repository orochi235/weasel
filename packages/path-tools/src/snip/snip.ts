/** Snip: cut a stroke back to the crossings on either side of a click. */
import { type ActionDeps, ActionDisabledReason, defineAction } from '@weasel-js/routing';
import { snipPathAt, type SnipResult } from '@weasel-js/geom';
import { commitOps, reshapeOps, type PathNode, pathOperationTags } from '@weasel-js/core';
import { pref } from '@weasel-js/prefs-schema';
import { outlinesBesides, pressOf, scenePathNodes, strokeOutlines, strokeReachPref, type StrokePressParams } from '../shared/scenePaths';
import { icon } from '../icons.gen';
import type {} from '../actionParamSchema';
import * as groups from '@weasel-js/core/groups';
import * as coreOps from '@weasel-js/core/ops';

const SNIP_LABEL = 'Snip';

/** Snip's params as a form, for the last-operation panel. */
export const SNIP_PATH_PARAMS = pref.group(SNIP_LABEL, { radiusPx: strokeReachPref() });

/** What a snip at the press in `params` would do: the stroke it reaches, and
 *  what `snipPathAt` makes of it. Null when it reaches none it can snip.
 *  `params` as {@link snipPathAction} reads them; a hover's pointer serves
 *  as the press, which is how a tool previews the piece. */
export function planSnip(
  deps: ActionDeps,
  params: Readonly<StrokePressParams> | undefined,
): { target: PathNode; result: SnipResult } | null {
  const press = pressOf(deps, params);
  if (!press) return null;
  const all = scenePathNodes(deps);
  const outlines = strokeOutlines(deps);
  const scene = deps.scene as { removalClosure?(ids: readonly string[]): readonly string[] } | undefined;
  for (let i = all.length - 1; i >= 0; i--) {
    const target = all[i];
    const result = snipPathAt(target.path, outlinesBesides(outlines, target.id), press.at, { radius: press.radiusPx, scale: press.scale });
    if (!result) continue;
    // Snipping a stroke away whole deletes it, and with it every node depending on it: pass over such a stroke.
    if (result.path.commands.length === 0 && (scene?.removalClosure?.([target.id]).length ?? 1) !== 1) continue;
    return { target, result };
  }
  return null;
}

/**
 * Snip: remove the piece of the stroke under the press
 * between the nearest crossings on either side — with any other node's
 * outline, or with itself — as `snipPathAt` cuts it. The topmost stroke
 * within `radiusPx` of the press (default 6) is the one snipped; a stroke
 * with nothing left is deleted, unless deleting it would also remove nodes
 * that depend on it, when it is passed over for the stroke under it (a
 * partial snip of such a stroke is still made, since the node survives). Params: `press`, a world point,
 * which a click binding supplies, and `radiusPx`, which the last-operation
 * panel changes.
 */
export const snipPathAction = defineAction({
  id: 'snipPath',
  icon: icon('snip'),
  label: SNIP_LABEL,
  tags: pathOperationTags('click'),
  group: groups.path,
  eligible: { capability: 'shape.create' },
  requires: ['scene', 'applyOps', 'operands', 'view'],
  params: SNIP_PATH_PARAMS,
  invoker: {
    timing: 'immediate',
    run: (deps, params) => {
      const plan = deps.scene ? planSnip(deps, params) : null;
      if (!plan) return;
      const { target, result } = plan;
      const gone = result.path.commands.length === 0;
      const ops = gone
        ? [coreOps.deleteNode(deps.scene as never, target.node, SNIP_LABEL)]
        : reshapeOps(target, result.path, SNIP_LABEL);
      commitOps(deps, ops, SNIP_LABEL, gone ? { select: (deps.operands?.get() ?? []).filter((id) => id !== target.id) } : {});
    },
  },
  // A click's point enables it, as Reach's does, and the run decides; without one, the press in its params does.
  enabled: (deps, at, _carried, params) =>
    (at || (deps?.scene && planSnip(deps, params)) ? true : ActionDisabledReason.NotApplicable),
});
