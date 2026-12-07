/**
 * Release Compound Path: each selected path with more than one subpath becomes one path per subpath.
 */
import {
  commitOps, operandPathNodes, pathCopy, pathOperationTags, slotOf, type Op, type PathNode,
} from '@weasel-js/core';
import type { Action, ActionDeps, ImmediateInvoker } from '@weasel-js/routing';
import { ActionDisabledReason, BETWEEN_GESTURES } from '@weasel-js/routing';
import {
  forEachSegment, PATH_M, PATH_Z, pathCommandCoordCount, splitSubpaths, type PointOrigin, type PolygonPath,
} from '@weasel-js/geom';
import * as groups from '@weasel-js/core/groups';
import * as coreOps from '@weasel-js/core/ops';
import { icon } from '../icons.gen';

const LABEL = 'Release Compound Path';

/**
 * For each of `pieces`, `whole` split by `splitSubpaths`, where each of its points lies on `whole`: its anchors
 * on the anchor of `whole` they were sliced from. Read by position in the point stream rather than by place, so
 * subpaths that share a point still carry their own per-anchor data. A move `splitSubpaths` adds where a subpath
 * opens without one has no origin.
 */
function subpathOrigins(whole: PolygonPath, pieces: readonly PolygonPath[]): (PointOrigin | null)[][] {
  let points = 0;
  let commands = 0;
  return pieces.map((piece) => {
    const added = commands > 0 && whole.commands[commands] !== PATH_M ? 1 : 0;
    const base = points - added;
    const out: (PointOrigin | null)[] = new Array(piece.coords.length >> 1).fill(null);
    forEachSegment(piece.commands, piece.coords, (cmd, ci) => {
      if (cmd === PATH_Z) return;
      const p = (ci + pathCommandCoordCount(cmd) - 2) >> 1;
      if (p >= added) out[p] = { a: base + p, b: base + p, t: 0 };
    });
    points += out.length - added;
    commands += piece.commands.length - added;
    return out;
  });
}

/** Whether `path` opens a new subpath anywhere past its start, by a move or by drawing on after a close, as
 *  `splitSubpaths` cuts it: cheaper than splitting it to count. */
function isCompound(path: PolygonPath): boolean {
  let found = false;
  forEachSegment(path.commands, path.coords, (cmd, _ci, _px, _py, i, opens) => {
    if (i > 0 && (cmd === PATH_M || opens)) found = true;
    return !found;
  });
  return found;
}

type Release = { node: PathNode; pieces: PolygonPath[]; at: number };

/** Each selected path with more than one subpath, with its subpaths, back to front. */
function planRelease(deps: ActionDeps | undefined): Release[] {
  const scene = deps?.scene;
  if (!scene) return [];
  return operandPathNodes(deps)
    .map((node) => ({ node, pieces: splitSubpaths(node.path), at: slotOf(scene, node.id) }))
    .filter((r) => r.pieces.length > 1)
    .sort((a, b) => b.at - a.at);
}

/**
 * Split each selected compound path into one path per subpath, as one undo step. The pieces take the
 * path's place (its parent, layer, and slot in the stack) and its paint, each with the per-anchor stroke
 * widths and colors of its own anchors, and are selected. Even-odd holes become filled paths of their own.
 */
export const releaseCompoundAction: Action & { requires: string[] } = {
  id: 'releaseCompound',
  label: LABEL,
  icon: icon('releaseCompound'),
  group: groups.path,
  tags: pathOperationTags('command'),
  eligible: { capability: 'creates-shapes' },
  defaultBinding: [{
    spec: { kind: 'key', key: '|', mods: { shift: true }, phase: BETWEEN_GESTURES }, opts: { id: 'releaseCompound.key' },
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
        ops.push(coreOps.deleteNode(scene, node.node, LABEL));
        const origins = subpathOrigins(node.path, pieces);
        const copies = pieces.flatMap((piece, i) => pathCopy(scene, node, piece, origins[i]) ?? []);
        copies.forEach((copy, k) => ops.push(coreOps.insertNode(copy, at < 0 ? at : at + k, LABEL)));
        made.set(node.id, copies.map((c) => c.id));
      }
      const selected = deps.operands?.get() ?? [];
      commitOps(deps, ops, LABEL, { select: selected.flatMap((id) => made.get(id) ?? [id]) });
    },
  } satisfies ImmediateInvoker,
  enabled: (deps) => {
    const nodes = operandPathNodes(deps);
    if (nodes.length === 0) return ActionDisabledReason.SelectionRequired;
    return nodes.some((n) => isCompound(n.path)) ? true : ActionDisabledReason.NotApplicable;
  },
};
