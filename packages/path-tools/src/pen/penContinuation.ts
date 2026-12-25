/** The pen continuing an existing node's open subpath: picking it up by an end, and writing it back. */
import { commitSelectionFrom } from '@weasel-js/core';
import type { ActionDeps } from '@weasel-js/routing';
import { anchorsToPath, editAnchorSetTracked, pathToAnchors, reverseAnchors, worldCoords, type PolygonPath } from '@weasel-js/geom';
import { buildPath } from './penScratch';
import { draftToInsertPlane, layerOfNode, openEndNear, penPlaneOf } from './penTargets';
import type { PenContinuation, PenDraftAnchor, PenScratch, PenSubpath } from './usePenTool';

/** From idle, a press on an open subpath's end anchor within `closePx` of the
 *  camera-world point `(wx, wy)` picks that subpath up: it becomes `current`,
 *  turned so the pressed end is last, and the draft is held in the node's own
 *  world from here on. Returns whether it did. */
export function pickUpEndpoint(s: PenScratch, deps: ActionDeps, wx: number, wy: number, closePx: number): boolean {
  if (s.current || s.finishedSubpaths.length > 0) return false;
  const hit = openEndNear(deps, wx, wy, closePx);
  if (!hit) return false;
  const original = deps.editAnchors!.getEditablePath(hit.id) as PolygonPath;
  const picked = pathToAnchors(original).anchors[hit.sub];
  const reversed = hit.end === 'first' && picked.length > 1;
  s.current = { anchors: reversed ? reverseAnchors(picked) : picked, closed: false };
  s.continuing = { id: hit.id, sub: hit.sub, reversed, original };
  s.plane = penPlaneOf(deps, layerOfNode(deps, hit.id));
  return true;
}

/** Bring a continuation up to date with its node before it commits. When the
 *  node changed since pickup, the continued subpath is rebuilt on the node's
 *  current one if that is still open with the picked end where it was;
 *  otherwise the pen lets the node go and keeps what it drew past the picked
 *  end as a new drawing. Either way neither edit is lost. */
export function refreshContinuation(s: PenScratch, deps: ActionDeps): void {
  const cont = s.continuing;
  // A pickup happens only from idle, so the continued subpath is the first one drawn.
  const sub = s.finishedSubpaths[0] ?? s.current;
  if (!cont || !sub || !deps.editAnchors) return;
  const now = deps.editAnchors.getEditablePath(cont.id) as PolygonPath | null;
  if (now && samePath(now, cont.original)) return;
  const picked = orientedSub(cont.original, cont);
  const pen = sub.anchors.slice(picked.length - 1);
  const onto = now && !pathToAnchors(now).closed[cont.sub] ? orientedSub(now, cont) : [];
  const end = onto.at(-1), pickedEnd = picked.at(-1);
  if (now && end && pickedEnd && end.x === pickedEnd.x && end.y === pickedEnd.y) {
    // The picked end keeps the node's in-handle and takes the out-handle the pen pulled.
    const joint: PenDraftAnchor = { ...end };
    delete joint.outHandle;
    if (pen[0]?.outHandle) joint.outHandle = pen[0].outHandle;
    sub.anchors = [...onto.slice(0, -1), joint, ...pen.slice(1)];
    s.continuing = { ...cont, original: now };
    return;
  }
  s.continuing = null;
  sub.anchors = pen;
  sub.closed = false;
  if (pen.length < 2 && sub === s.finishedSubpaths[0]) s.finishedSubpaths.shift();
  // A new drawing now, so it lands where the insert dep puts one.
  draftToInsertPlane(s, deps);
}

/** The continued subpath of `path`, run the way the pen draws it: the picked end last. */
function orientedSub(path: PolygonPath, cont: PenContinuation): PenDraftAnchor[] {
  const sub = pathToAnchors(path).anchors[cont.sub];
  if (!sub) return [];
  return cont.reversed ? reverseAnchors(sub) : sub;
}

/** Write the pen's subpaths back into the node it picked up: the first
 *  replaces the subpath it continued, any later ones are appended. Skips
 *  the write when nothing changed, so an empty pick-up leaves no undo
 *  entry. Returns false only when the node refused the edit: an extension
 *  could not finish it, which `editOps` answering no ops tells. */
export function commitContinuation(s: PenScratch, trailing: PenSubpath | null, deps: ActionDeps, autoSelect: boolean): boolean {
  const edit = deps.editAnchors;
  const cont = s.continuing!;
  const drawn = [...s.finishedSubpaths, ...(trailing ? [trailing] : [])];
  if (!edit) return false;
  if (drawn.length === 0) return true;
  const { anchors: added, closed: addedClosed } = pathToAnchors(buildPath(drawn, null));
  if (cont.reversed) added[0] = reverseAnchors(added[0]);
  const next = editAnchorSetTracked(cont.original, (set) => {
    set.anchors.splice(cont.sub, 1, added[0]);
    set.closed.splice(cont.sub, 1, addedClosed[0]);
    set.anchors.push(...added.slice(1));
    set.closed.push(...addedClosed.slice(1));
  })!;
  // Against the original as the anchor model writes it back, which turns a quadratic into its cubic.
  const was = pathToAnchors(cont.original);
  if (samePath(next.path, anchorsToPath(was.anchors, was.closed, cont.original))) return true;
  const label = 'Continue path';
  // `applyEdit` says nothing of an edit it could not finish; the ops it would apply do.
  if (edit.editOps && edit.editOps(cont.id, next.path, label, next.origins).length === 0) return false;
  edit.applyEdit(cont.id, next.path, label, next.origins, autoSelect ? commitSelectionFrom(deps.operands) : undefined);
  return true;
}

function samePath(a: PolygonPath, b: PolygonPath): boolean {
  const ac = worldCoords(a), bc = worldCoords(b);
  if (a.commands.length !== b.commands.length || ac.length !== bc.length) return false;
  for (let i = 0; i < a.commands.length; i++) if (a.commands[i] !== b.commands[i]) return false;
  return ac.every((v, i) => v === bc[i]);
}
