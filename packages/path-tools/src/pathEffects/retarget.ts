/**
 * An along effect's path after the effect is made: swap it for another, or
 * let the effect go and keep its sources. Each moves the `hidden` flag with
 * it where the effect hides its sources, and undoes as one step.
 */
import {
  type Action, type ActionDeps, ActionDisabledReason, type ImmediateInvoker, type NodeId,
} from '@weasel-js/routing';
import {
  commitOps, hiddenSourcesTakenWith, reachesLocked, pathEffectOf, type AnyNode, sourcesOf, type AnyScene,
} from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { isTextData } from '@weasel-js/text';
import { PATH_EFFECTS_GROUP, selectedEffects } from './actions';
import { releasedOps, takenOps } from './hiding';
import { measuresAsPath } from './readable';
import { hiddenSourceDeleteOps } from '@weasel-js/editing';
import * as coreOps from '@weasel-js/core/ops';

/** Whether `effect` reading `target` would loop: `target` is already one of
 *  its sources, or derives from it. */
export function closesLoop(scene: AnyScene, effect: AnyNode, target: AnyNode): boolean {
  return sourcesOf(effect).includes(target.id) || scene.removalClosure([effect.id]).includes(target.id);
}

const ALONG_KINDS: readonly unknown[] = ['bendAlong', 'repeatAlong', 'textAlong'];

const isAlong = (node: AnyNode | undefined): node is AnyNode =>
  node !== undefined && ALONG_KINDS.includes(pathEffectOf(node)?.kind) && sourcesOf(node).length >= 2;

/** The along effect and the path to lay it along, from a selection of exactly
 *  those two in either order; a reason when the selection is not that. */
function pathTarget(deps: ActionDeps | undefined): { effect: AnyNode; path: AnyNode } | ActionDisabledReason {
  const scene = deps?.scene as AnyScene | undefined;
  const nodes = (deps?.operands?.get() ?? []).map((id) => scene?.get(id as NodeId));
  if (!scene || nodes.length !== 2) return ActionDisabledReason.SelectionRequired;
  const effect = nodes.find(isAlong);
  const path = nodes.find((n) => n !== effect);
  if (!effect || !path || path.kind !== 'mark' || closesLoop(scene, effect, path) || !measuresAsPath(scene, path.id)) return ActionDisabledReason.NotApplicable;
  // Text has no outline of its own to lay text along.
  if (pathEffectOf(effect)?.kind === 'textAlong' && isTextData(path.data)) return ActionDisabledReason.NotApplicable;
  if (scene.isLocked(effect.id)) return ActionDisabledReason.Locked;
  return { effect, path };
}

const SET_LABEL = 'Set Path';

/**
 * Lay a Bend, Repeat, or Text Along Path effect along another path: select the
 * effect and the path, in either order. With two along effects selected, the
 * first selected is the one retargeted. A text node cannot be a Text Along
 * Path's path. Where the effect hides its sources, the new path is hidden and
 * the old one shown again, unless another effect still hides it or it was
 * hidden before this one was made.
 */
export const setEffectPathAction: Action & { requires: string[] } = {
  id: 'setEffectPath',
  label: SET_LABEL,
  group: PATH_EFFECTS_GROUP,
  eligible: { capability: 'shape.create' },
  requires: ['operands', 'scene', 'applyOps'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const target = pathTarget(deps);
      if (typeof target === 'string') return;
      const scene = deps.scene as AnyScene;
      const { effect, path } = target;
      const [shape, old] = sourcesOf(effect) as [NodeId, NodeId];
      commitOps(deps, [
        coreOps.setDependsOn({ id: effect.id, from: effect.dependsOn, to: [shape, path.id], label: SET_LABEL }),
        ...releasedOps(scene, old, [effect], SET_LABEL),
        ...takenOps(scene, effect, 1, path.id, SET_LABEL),
      ], SET_LABEL, { select: [effect.id] });
    },
  } satisfies ImmediateInvoker,
  enabled: (deps) => {
    const target = pathTarget(deps);
    return typeof target === 'string' ? target : true;
  },
};

const RELEASE_LABEL = 'Release';

/** What releasing `effects` does: their sources, the ops showing those they hid, and everything it removes. */
function releasePlan(scene: AnyScene, effects: readonly AnyNode[]) {
  const leaving = effects.map((n) => n.id);
  // Every effect the batch removes, those reading a released one included: none of them still hides a source.
  const going = scene.removalClosure(leaving).flatMap((id) => scene.get(id) ?? []);
  const sources = new Set(effects.flatMap((e) => sourcesOf(e).filter((id) => scene.get(id) !== undefined)));
  const show: Op[] = [];
  for (const source of sources) show.push(...releasedOps(scene, source, going, RELEASE_LABEL, effects));
  // A released effect's own sources stay, whatever else hid them; a cascaded effect's other hidden sources go with it.
  const removes = [...leaving, ...hiddenSourcesTakenWith(scene, leaving, sources)];
  return { leaving, sources, show, removes };
}

/**
 * Delete each selected path effect and select its sources, shown again where
 * it hid them — unless another effect still hides one.
 * An effect deleted along the way, one reading a released one, takes the
 * sources it hid with it. Disabled while anything it would delete is locked.
 */
export const releasePathEffectAction: Action & { requires: string[] } = {
  id: 'releasePathEffect',
  label: RELEASE_LABEL,
  group: PATH_EFFECTS_GROUP,
  requires: ['operands', 'scene', 'applyOps'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const scene = deps.scene as AnyScene | undefined;
      const effects = selectedEffects(deps);
      if (!scene || effects.length === 0) return;
      const { leaving, sources, show, removes } = releasePlan(scene, effects);
      if (reachesLocked(scene, removes)) return;
      const taken = new Set<NodeId>();
      const ops: Op[] = [...show];
      for (const effect of effects) {
        if (taken.has(effect.id)) continue;
        for (const id of scene.removalClosure([effect.id])) taken.add(id);
        ops.push(coreOps.deleteNode(scene, effect, RELEASE_LABEL));
      }
      ops.push(...hiddenSourceDeleteOps(scene, leaving, RELEASE_LABEL, sources));
      // What the batch removes, worked out before it runs: the effects and the hidden sources they take.
      const gone = new Set(scene.removalClosure(removes));
      commitOps(deps, ops, RELEASE_LABEL, { select: [...sources].filter((id) => !gone.has(id)) });
    },
  } satisfies ImmediateInvoker,
  enabled: (deps) => {
    const effects = selectedEffects(deps);
    if (effects.length === 0) return ActionDisabledReason.SelectionRequired;
    const scene = deps!.scene as AnyScene;
    return reachesLocked(scene, releasePlan(scene, effects).removes) ? ActionDisabledReason.Locked : true;
  },
};
