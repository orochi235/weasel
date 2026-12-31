/**
 * A tween's spine after the tween is made: lay it along a path, swap that
 * path for another, or let it go. The spine is the tween's third source, so
 * each is a retarget of the tween's `dependsOn`, undone as one step, that
 * moves the `hidden` flag with it as Set Path does where the tween hides its
 * sources.
 */
import {
  type Action, type ActionDeps, ActionDisabledReason, type ImmediateInvoker, type NodeId,
} from '@weasel-js/routing';
import { commitOps, pathEffectOf, type AnyNode, sourcesOf, type AnyScene } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { PATH_EFFECTS_GROUP } from './actions';
import { releasedOps, takenOps } from './hiding';
import { measuresAsPath } from './readable';
import { closesLoop } from './retarget';
import { icon } from '../icons.gen';
import * as coreOps from '@weasel-js/core/ops';

const isTween = (node: AnyNode | undefined): node is AnyNode =>
  node !== undefined && pathEffectOf(node)?.kind === 'tween' && sourcesOf(node).length >= 2;

/** The tween and the path to lay it along, from a selection of exactly those
 *  two in either order; a reason when the selection is not that. */
function spineTarget(deps: ActionDeps | undefined): { tween: AnyNode; spine: AnyNode } | ActionDisabledReason {
  const scene = deps?.scene as AnyScene | undefined;
  const nodes = (deps?.operands?.get() ?? []).map((id) => scene?.get(id as NodeId));
  if (!scene || nodes.length !== 2) return ActionDisabledReason.SelectionRequired;
  const tween = nodes.find(isTween);
  const spine = nodes.find((n) => n !== tween);
  if (!tween || !spine || spine.kind !== 'mark' || closesLoop(scene, tween, spine) || !measuresAsPath(scene, spine.id)) return ActionDisabledReason.NotApplicable;
  return scene.isLocked(tween.id) ? ActionDisabledReason.Locked : { tween, spine };
}

const SET_LABEL = 'Set Spine';

/**
 * Lay a tween's steps along a path: select the tween and the path, in either
 * order. A tween that already has a spine swaps it for this one, and the old
 * spine stays in the scene, shown again if the tween hid it.
 */
export const setTweenSpineAction: Action & { requires: string[] } = {
  id: 'setTweenSpine',
  label: SET_LABEL,
  icon: icon('setTweenSpine'),
  group: PATH_EFFECTS_GROUP,
  eligible: { capability: 'shape.create' },
  requires: ['operands', 'scene', 'applyOps'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const target = spineTarget(deps);
      if (typeof target === 'string') return;
      const scene = deps.scene as AnyScene;
      const { tween, spine } = target;
      const [a, b, old] = sourcesOf(tween);
      commitOps(deps, [
        coreOps.setDependsOn({ id: tween.id, from: tween.dependsOn, to: [a!, b!, spine.id], label: SET_LABEL }),
        ...(old !== undefined ? releasedOps(scene, old, [tween], SET_LABEL) : []),
        ...takenOps(scene, tween, 2, spine.id, SET_LABEL),
      ], SET_LABEL, { select: [tween.id] });
    },
  } satisfies ImmediateInvoker,
  enabled: (deps) => {
    const target = spineTarget(deps);
    return typeof target === 'string' ? target : true;
  },
};

/** The selected tweens that have a spine. */
function tweensWithSpines(deps: ActionDeps | undefined): AnyNode[] {
  const scene = deps?.scene as AnyScene | undefined;
  if (!scene) return [];
  return (deps?.operands?.get() ?? [])
    .map((id) => scene.get(id as NodeId))
    .filter((n): n is AnyNode => isTween(n) && sourcesOf(n).length >= 3);
}

const RELEASE_LABEL = 'Release Spine';

/**
 * Take each selected tween off its spine, back to a straight run between its
 * two shapes, and select the spines: ordinary paths again, where they were,
 * and shown again where the tween hid them and nothing else still does.
 */
export const releaseTweenSpineAction: Action & { requires: string[] } = {
  id: 'releaseTweenSpine',
  label: RELEASE_LABEL,
  icon: icon('releaseTweenSpine'),
  group: PATH_EFFECTS_GROUP,
  requires: ['operands', 'scene', 'applyOps'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const tweens = tweensWithSpines(deps);
      if (tweens.some((t) => deps.scene!.isLocked(t.id))) return;
      const ops: Op[] = [];
      const bySpine = new Map<NodeId, AnyNode[]>();
      for (const tween of tweens) {
        const [a, b, spine] = sourcesOf(tween);
        ops.push(coreOps.setDependsOn({ id: tween.id, from: tween.dependsOn, to: [a!, b!], label: RELEASE_LABEL }));
        bySpine.set(spine!, [...(bySpine.get(spine!) ?? []), tween]);
      }
      if (ops.length === 0) return;
      for (const [spine, held] of bySpine) ops.push(...releasedOps(deps.scene as AnyScene, spine, held, RELEASE_LABEL));
      commitOps(deps, ops, RELEASE_LABEL, { select: [...bySpine.keys()] });
    },
  } satisfies ImmediateInvoker,
  enabled: (deps) => {
    const tweens = tweensWithSpines(deps);
    if (tweens.length > 0) return tweens.some((t) => deps!.scene!.isLocked(t.id)) ? ActionDisabledReason.Locked : true;
    return (deps?.operands?.get() ?? []).length > 0 ? ActionDisabledReason.NotApplicable : ActionDisabledReason.SelectionRequired;
  },
};
