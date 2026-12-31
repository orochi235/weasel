/** The pen finishing a path by joining it onto another open subpath's end. */
import { commitOps } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import type { ActionDeps } from '@weasel-js/routing';
import { anchorsToPath, boundsOfPath, editAnchorSetTracked, pathToAnchors, reverseAnchors, type PathAnchorHit, type PolygonPath } from '@weasel-js/geom';
import { commitPen, type PenCommitSettings } from './penCommit';
import { penOptionValues } from './penOptions';
import { carryPenPath, draftToInsertPlane, layerOfNode, penPlaneOf } from './penTargets';
import { refreshContinuation } from './penContinuation';
import { buildPath, insertedPathFor, resetScratch } from './penScratch';
import { subpathNow } from './penSubpath';
import type { PenScratch } from './usePenTool';
import * as coreOps from '@weasel-js/core/ops';

/** Whether an anchor about to land on `hit` finishes the path by joining
 *  onto another open subpath. Its own continued subpath never counts —
 *  reaching that one's far end is a close. Declines when the deps can't
 *  commit the join as one op batch. */
export function joinable(s: PenScratch, deps: ActionDeps, hit: PathAnchorHit | null): hit is PathAnchorHit {
  if (!hit || hit.end === null || !s.current || s.current.anchors.length === 0) return false;
  const cont = s.continuing;
  if (cont && hit.id === cont.id && hit.sub === cont.sub) return false;
  const scene = deps.scene;
  if (!scene && !deps.applyOps) return false;
  if (!(cont ? deps.editAnchors?.editOps : deps.insert?.build)) return false;
  return cont?.id === hit.id || scene?.get(hit.id as never) !== undefined;
}

/** Finish the path onto `hit`, the endpoint its last anchor was just placed
 *  on: the other subpath's anchors follow on from it, turned around when
 *  `hit` is its last anchor, and its node is deleted. The path being drawn
 *  keeps its identity — a continued node keeps its id and style, and a new
 *  path is minted the way any pen path is. One op batch, so one undo.
 *  `captured` is the target node's path when `hit` was found, the path now
 *  when absent; a target subpath that cannot be told apart in the path now
 *  (`subpathNow`), its end moved among them, declines.
 *  Returns whether the join committed; one refused leaves the draft as it was. */
export function commitJoin(
  s: PenScratch,
  deps: ActionDeps,
  hit: PathAnchorHit,
  settings: PenCommitSettings,
  captured?: PolygonPath | null,
): boolean {
  refreshContinuation(s, deps);
  // The node it continued changed past rebuilding on, and nothing can mint the joined path.
  if (!s.continuing && !deps.insert?.build) return commitPen(s, deps, settings);
  if (!s.continuing) draftToInsertPlane(s, deps);
  const edit = deps.editAnchors!;
  const scene = deps.scene;
  const current = s.current!;
  const { anchors: added, closed: addedClosed } = pathToAnchors(buildPath([...s.finishedSubpaths, current], null));

  const cont = s.continuing;
  const sameNode = cont?.id === hit.id;
  const otherPath = edit.getEditablePath(hit.id) as PolygonPath | null;
  if (hit.end === null || !otherPath || (!sameNode && !scene?.get(hit.id as never))) return false;
  // `hit` was found at the press: by the release its node may be gone, or its subpath gone, moved, or closed.
  const targetSub = subpathNow(captured ?? otherPath, hit.sub, hit.end, otherPath);
  if (targetSub === null) return false;
  // Carried from its own plane into the draft's, through the camera as it is now.
  const otherSet = pathToAnchors(sameNode ? otherPath : carryPenPath(deps, otherPath, penPlaneOf(deps, layerOfNode(deps, hit.id)), s.plane));
  const target = otherSet.anchors[targetSub];
  if (!target || otherSet.closed[targetSub]) return false;
  const tail = hit.end === 'last' ? reverseAnchors(target) : target;
  const joined = added[added.length - 1];
  const joint = joined[joined.length - 1];
  const out = current.anchors[current.anchors.length - 1].outHandle ?? tail[0].outHandle;
  if (out) joint.outHandle = { ...out };
  joined.push(...tail.slice(1));

  const rest = sameNode ? { anchors: [], closed: [] } : {
    anchors: otherSet.anchors.filter((_, i) => i !== targetSub),
    closed: otherSet.closed.filter((_, i) => i !== targetSub),
  };
  const label = 'Join paths';
  const ops: Op[] = [];
  let keptId: string;
  let made: ReturnType<NonNullable<NonNullable<ActionDeps['insert']>['build']>> = null;
  if (cont) {
    const combined = pathToAnchors(anchorsToPath([...added, ...rest.anchors], [...addedClosed, ...rest.closed]));
    if (cont.reversed) combined.anchors[0] = reverseAnchors(combined.anchors[0]);
    const next = editAnchorSetTracked(cont.original, (set) => {
      set.anchors.splice(cont.sub, 1, combined.anchors[0]);
      set.closed.splice(cont.sub, 1, combined.closed[0]);
      set.anchors.push(...combined.anchors.slice(1));
      set.closed.push(...combined.closed.slice(1));
      if (!sameNode) return;
      set.anchors.splice(targetSub, 1);
      set.closed.splice(targetSub, 1);
    })!;
    const edited = edit.editOps!(cont.id, next.path, label, next.origins);
    // No ops: the edit could not be finished, so the other path must stay too.
    if (edited.length === 0) return false;
    ops.push(...edited);
    keptId = cont.id;
  } else {
    const closed = [...addedClosed, ...rest.closed];
    const { path, closed: anyClosed } = insertedPathFor(anchorsToPath([...added, ...rest.anchors], closed), closed);
    const built = deps.insert!.build!(boundsOfPath(path), { kind: 'path', path, closed: anyClosed, style: penOptionValues(settings.toolOptions, deps).style });
    if (built === null) return false;
    ops.push(...built.ops);
    keptId = built.id;
    made = built;
  }
  if (!sameNode) ops.push(coreOps.delete({ node: scene!.get(hit.id as never) as { id: string } }));

  const commit = () => commitOps(deps, ops, label, settings.autoSelect ? { select: [keptId] } : {});
  if (!(made?.batch && scene ? scene.batch(label, commit, made.batch) : commit())) return false;
  made?.inserted?.();
  resetScratch(s);
  return true;
}
