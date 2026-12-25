/** Committing what the pen drew: a new path node, or the node it continued. */
import { boundsOfPath } from '@weasel-js/geom';
import { commitSelectionFrom } from '@weasel-js/core';
import type { ActionDeps, ToolOptionsSpec } from '@weasel-js/routing';
import { commitContinuation, refreshContinuation } from './penContinuation';
import { penOptionValues } from './penOptions';
import { buildPath, insertedPathFor, resetScratch } from './penScratch';
import { draftToInsertPlane } from './penTargets';
import type { PenScratch } from './usePenTool';

/** What a commit reads from the tool's options at the moment it runs. */
export interface PenCommitSettings {
  autoSelect: boolean;
  toolOptions: ToolOptionsSpec;
}

/** Commit the scratch and clear it. A continued node takes the drawing back;
 *  otherwise a path node is inserted through the `insert` dep, unless all
 *  that was drawn is one open anchor. Returns whether it committed, or had
 *  nothing to; one refused, by an absent `insert` dep, one answering null,
 *  or an edit the continued node cannot finish, leaves the draft to retry. */
export function commitPen(s: PenScratch, deps: ActionDeps, settings: PenCommitSettings): boolean {
  refreshContinuation(s, deps);
  const trailing = s.current && s.current.anchors.length > 0 ? s.current : null;
  // A new subpath of one anchor draws nothing; committing it would store an invisible one.
  const open = trailing && trailing.anchors.length >= 2 ? trailing : null;
  if (s.continuing) {
    // With nothing finished, `trailing` is the continued subpath itself, kept whatever its length.
    if (!commitContinuation(s, s.finishedSubpaths.length === 0 ? trailing : open, deps, settings.autoSelect)) return false;
    resetScratch(s);
    return true;
  }
  if (s.finishedSubpaths.length === 0 && !open) {
    resetScratch(s);
    return true;
  }
  draftToInsertPlane(s, deps);
  const drawn = open ? [...s.finishedSubpaths, open] : s.finishedSubpaths;
  const { path, closed } = insertedPathFor(buildPath(drawn, null), drawn.map((sp) => sp.closed));
  const select = settings.autoSelect ? commitSelectionFrom(deps.operands) : undefined;
  const id = deps.insert?.commit(boundsOfPath(path), { kind: 'path', path, closed, style: penOptionValues(settings.toolOptions, deps).style }, undefined, select);
  if (id === null || id === undefined) return false;
  resetScratch(s);
  return true;
}
