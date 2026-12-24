/**
 * Release Compound Path: each selected path with more than one subpath becomes one path per subpath.
 */
import {
  commitOps, operandPathNodes, pathCopy, pathOperationTags, scenePoseFrame, slotOf,
  type NodeId, type Op, type PathNode, type Scene,
} from '@weasel-js/core';
import type { Action, ActionDeps, ImmediateInvoker } from '@weasel-js/routing';
import { ActionDisabledReason, BETWEEN_GESTURES } from '@weasel-js/routing';
import { forEachSegment, PATH_M, splitSubpathsTracked, type PolygonPath } from '@weasel-js/geom';
import * as groups from '@weasel-js/core/groups';
import * as coreOps from '@weasel-js/core/ops';
import { icon } from '../icons.gen';

const LABEL = 'Release Compound Path';

/** Whether `path` opens a new subpath anywhere past its start, by a move or by drawing on after a close, as
 *  `splitSubpaths` cuts it: cheaper than splitting it to count. */
function isCompound(path: PolygonPath): boolean {
  let found = false;
  forEachSegment(path.commands, path.coords, (cmd, _ci, _px, _py, i, opens) => {
    if (i > 0 && (cmd === PATH_M || opens)) found = true;
    return !found;
  }, { x: 0, y: 0 });
  return found;
}

/** Whether removing `id` would take a locked node with it, which the scene refuses. */
function removesLocked(scene: Scene<unknown, string, unknown>, id: NodeId): boolean {
  return scene.removalClosure([id]).some((n) => scene.isLocked(n));
}

type Release = { node: PathNode; pieces: ReturnType<typeof splitSubpathsTracked>; at: number };

/** Each selected path with more than one subpath, with its subpaths, back to front. */
function planRelease(deps: ActionDeps | undefined): Release[] {
  const scene = deps?.scene;
  if (!scene) return [];
  return operandPathNodes(deps)
    .map((node) => ({ node, pieces: splitSubpathsTracked(node.path), at: slotOf(scene, node.id) }))
    .filter((r) => r.pieces.length > 1 && !removesLocked(scene, r.node.id))
    .sort((a, b) => b.at - a.at);
}

/** Ops lifting `node`'s children out to its own parent, just above it, where they are drawn now. */
function liftChildren(scene: Scene<unknown, string, unknown>, node: PathNode, at: number): Op[] {
  const frame = scenePoseFrame(scene);
  const parent = node.node.parent ?? null;
  return scene.childrenOf(node.id).flatMap((id, j) => {
    const to = frame.localUnder(parent, frame.world(id));
    return [
      coreOps.reparent({ id, fromParentId: node.id, toParentId: parent, ...(at < 0 ? {} : { toIndex: at + 1 + j }), label: LABEL }),
      coreOps.setPose({ id, from: scene.get(id)!.pose, to, label: LABEL }),
    ];
  });
}

/**
 * Split each selected compound path into one path per subpath, as one undo step. The pieces take the
 * path's place (its parent, layer, and slot in the stack) and its paint, each with the per-anchor stroke
 * widths and colors of its own anchors, and are selected. Even-odd holes become filled paths of their own.
 * The path's children stay, lifted out to its parent above the pieces. A path whose removal would take a
 * locked node is left whole.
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
  requires: ['operands', 'scene', 'applyOps'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const scene = deps.scene;
      const plan = planRelease(deps);
      if (!scene || plan.length === 0) return;
      const ops: Op[] = [];
      const made = new Map<string, string[]>();
      for (const { node, pieces, at } of plan) {
        ops.push(...liftChildren(scene, node, at), coreOps.deleteNode(scene, node.node, LABEL));
        const copies = pieces.flatMap(({ path, origins }) => pathCopy(scene, node, path, origins) ?? []);
        copies.forEach((copy, k) => { ops.push(coreOps.insertNode(copy, at < 0 ? at : at + k, LABEL)); });
        made.set(node.id, copies.map((c) => c.id));
      }
      const selected = deps.operands?.get() ?? [];
      commitOps(deps, ops, LABEL, { select: selected.flatMap((id) => made.get(id) ?? [id]) });
    },
  } satisfies ImmediateInvoker,
  enabled: (deps) => {
    const nodes = operandPathNodes(deps);
    if (nodes.length === 0) return ActionDisabledReason.SelectionRequired;
    const compound = nodes.filter((n) => isCompound(n.path));
    if (compound.length === 0) return ActionDisabledReason.NotApplicable;
    const scene = deps?.scene;
    return !scene || compound.some((n) => !removesLocked(scene, n.id)) ? true : ActionDisabledReason.Locked;
  },
};
