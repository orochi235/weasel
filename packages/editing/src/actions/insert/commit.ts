import type { DragSample, NodeId } from '@weasel-js/routing';
import { resolveParams } from '@weasel-js/routing';
import { defaultCommitAdapter, operandMethods, type CommitSelection, type InsertEnds } from '@weasel-js/core/engine';
import { commitRunOps, readRunLifecycle, reduceBehaviorEnd, runBehaviorSettled } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { clearedSelection, restoreSelection, type InsertFrame, type InsertSession } from './session';
import { insertShape } from './shape';
import * as ops from '@weasel-js/core/ops';

/** Close the insert: put the selection the draw cleared back unless it
 *  committed, end the snapping, and settle the behaviors. Every step runs,
 *  whatever the one before it throws. */
export function closeInsert(
  session: Pick<InsertSession, 'behaviors' | 'gestureCtx' | 'priorSelection' | 'selection' | 'snap'>,
  committed: boolean,
): void {
  try {
    if (!committed) restoreSelection(session);
  } finally {
    try {
      session.snap.close();
    } finally {
      runBehaviorSettled(session.behaviors, session.gestureCtx, committed);
    }
  }
}

/** How {@link commitInsert} commits, beyond the frame. */
export interface InsertCommitOptions {
  /** Runs as the behaviors hear `onEnd`. */
  told?: () => void;
  /** The container to land in, already chosen (`InsertEnds.parent`): a replay pins the one the commit landed in. */
  parent?: NodeId | null;
  /** Selection recorded by the original commit, including an intentional absence of a clear. */
  replay?: { selection: CommitSelection | undefined };
  replayLanding?: InsertEnds['replayLanding'];
  recordSelection?: (selection: CommitSelection | undefined) => void;
}

/** Commit the insert. Returns whether it committed: a behavior's ops reached
 *  the scene, or the `insert` dep minted a node. `points` is the pointer
 *  trail as the release left it. */
export function commitInsert(
  session: InsertSession,
  frame: Pick<InsertFrame, 'shaped' | 'altHeld'> & Partial<Pick<InsertFrame, 'carried' | 'landings' | 'site'>>,
  points: ReadonlyArray<DragSample> | null,
  userRotation: number,
  { told, parent, replay, replayLanding, recordSelection }: InsertCommitOptions = {},
): boolean {
  // Resolve params at commit time so thunked params (polygon
  // `sides` adjusted mid-drag, etc.) see the latest tool state.
  const resolved = resolveParams(session.opts?.params);

  if (session.behaviors.length > 0) {
    // The start a move behavior answered reaches the release here alone: moves derive theirs from the unshaped one.
    session.gestureCtx.start = frame.shaped.start;
    told?.();
    const r = reduceBehaviorEnd(session.behaviors, session.gestureCtx);
    if (r === null) return false;
    // An empty claim lands nothing, so the press's selection clear is put back rather than lost unrecorded.
    if (r !== undefined) {
      if (r.length === 0) return false;
      // The selection op leads the batch, so it carries the name the behavior's own ops give the entry.
      const label = readRunLifecycle(resolved, 'Insert', session.behaviors).labelFor(r);
      return commitBehaviorOps(session, resolved, [...selectionOps(session, label), ...r]);
    }
  }

  // The dep judges whether the shape is worth a node: a 3D host sizes its own footprint from the ends.
  const { bounds, extras, ends } = insertShape(resolved, frame, points, userRotation, frame.site ?? session.place.site);

  const plane = session.plane();
  const pinned = {
    ...ends, ...(plane ? { plane } : {}), ...(parent === undefined ? {} : { parent }),
    ...(replayLanding ? { replayLanding } : {}),
  };
  const selection = replay ? replay.selection : clearedSelection(session);
  const id = session.dep.commit(bounds, extras, pinned, selection);
  if (id !== null) recordSelection?.(selection);
  return id !== null;
}

/** Apply a behavior's answer: into the scene when there is one, else
 *  through the consumer's `applyOps`, which owns the document. */
function commitBehaviorOps(session: InsertSession, resolved: Record<string, unknown> | undefined, batch: Op[]): boolean {
  const lifecycle = readRunLifecycle(resolved, 'Insert', session.behaviors);
  if (session.scene) {
    return commitRunOps(
      {
        scene: session.scene,
        applyOps: session.applyOps,
        adapter: defaultCommitAdapter(session.scene, operandMethods(session.selection)),
      },
      lifecycle,
      batch,
    );
  }
  if (session.applyOps) return session.applyOps(batch, lifecycle.labelFor(batch)) !== false;
  console.warn('[weasel] insert: a behavior answered the release with ops, but the canvas has neither a scene nor applyOps to take them; nothing was inserted.');
  return false;
}

/** The press's selection clear, as ops for a behavior's batch: none once something was selected since. */
function selectionOps(session: Pick<InsertSession, 'priorSelection' | 'selection'>, label: string) {
  const cleared = clearedSelection(session);
  return cleared ? [ops.setSelection({ from: cleared.from, to: [], label })] : [];
}
