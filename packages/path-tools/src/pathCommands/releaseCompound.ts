/**
 * Release Compound Path: each selected path with more than one subpath becomes one path per subpath.
 */
import {
  type AnyScene, commitOps, type NodeId, operandPathNodes, pathOperandIds, pathCopy, type PathNode, pathOperationTags,
} from '@weasel-js/core';
import type { Action, ActionDeps, ImmediateInvoker } from '@weasel-js/routing';
import { ActionDisabledReason, BETWEEN_GESTURES } from '@weasel-js/routing';
import { forEachSegment, PATH_M, splitSubpathsTracked, type PolygonPath } from '@weasel-js/geom';
import * as groups from '@weasel-js/core/groups';
import { icon } from '../icons.gen';
import { planReplace, replaceOps, type ReplacePlan } from '../shared/replaceNodes';

const LABEL = 'Release Compound Path';

/** Whether `path` opens a second subpath, by a move or by drawing on after a close, as `splitSubpaths` cuts it:
 *  cheaper than splitting it to count. */
function isCompound(path: PolygonPath): boolean {
  let opened = 0;
  forEachSegment(path.commands, path.coords, (cmd, _ci, _px, _py, _i, opens) => {
    if (cmd === PATH_M || opens) opened++;
    return opened < 2;
  }, { x: 0, y: 0 });
  return opened > 1;
}

/** The selected paths with more than one subpath, and which of them can be replaced. */
function planRelease(deps: ActionDeps | undefined): { compound: PathNode[]; plan: ReplacePlan } {
  const compound = operandPathNodes(deps).filter((n) => isCompound(n.path));
  const plan = planReplace(deps?.scene as AnyScene, compound.map(({ id }) => ({ id, standIn: () => 'none' })));
  return { compound, plan };
}

/**
 * Split each selected compound path into one path per subpath, as one undo step. The pieces take the
 * path's place (its parent, layer, and slot in the stack) and its paint, each with the per-anchor stroke
 * widths and colors of its own anchors, and are selected. Even-odd holes become filled paths of their own.
 * The path's children stay, lifted out to its parent above the pieces. A locked path, one with a locked child,
 * or one a live effect or a constraint still reads is left whole.
 */
export const releaseCompoundAction: Action & { requires: string[] } = {
  id: 'releaseCompound',
  label: LABEL,
  icon: icon('releaseCompound'),
  group: groups.path,
  tags: pathOperationTags('command'),
  eligible: { capability: 'shape.create' },
  defaultBinding: [{
    spec: { kind: 'key', key: '|', code: 'Backslash', mods: { shift: true }, phase: BETWEEN_GESTURES }, opts: { id: 'releaseCompound.key' },
  }],
  requires: ['operands', 'scene', 'applyOps', 'view'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const scene = deps.scene as AnyScene | undefined;
      if (!scene) return;
      const { compound, plan } = planRelease(deps);
      if (plan.going.size === 0) return;
      const made = new Map(compound.filter((n) => plan.going.has(n.id)).map((node) => [node.id, {
        nodes: splitSubpathsTracked(node.path).flatMap(({ path, origins }) => pathCopy(scene, node, path, origins) ?? []),
      }]));
      const selected = pathOperandIds(scene, deps.operands?.get() ?? []);
      commitOps(deps, replaceOps(scene, plan, made, LABEL), LABEL, {
        select: selected.flatMap((id) => made.get(id as NodeId)?.nodes.map((n) => n.id) ?? [id]),
      });
    },
  } satisfies ImmediateInvoker,
  enabled: (deps) => {
    if (operandPathNodes(deps).length === 0) return ActionDisabledReason.SelectionRequired;
    return planRelease(deps).plan.reason ?? true;
  },
};
