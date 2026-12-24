import type { DragSample } from '@weasel-js/routing';
import { resolveParams } from '@weasel-js/routing';
import { defaultCommitAdapter, operandMethods } from '@weasel-js/core/engine';
import { commitRunOps, type Op, readRunLifecycle, reduceBehaviorEnd, runBehaviorSettled } from '@weasel-js/core';
import { GESTURE_KEY, clearedSelection, restoreSelection, type InsertFrame, type InsertSession } from './session';
import { insertShape, isCommittableExtent } from './shape';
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

/** Commit the insert. Returns whether it committed: a behavior's ops reached
 *  the scene, or the `insert` dep minted a node. `points` is the pointer
 *  trail as the release left it; `told` runs as the behaviors hear `onEnd`. */
export function commitInsert(
  session: InsertSession,
  frame: Pick<InsertFrame, 'shaped' | 'altHeld'>,
  points: ReadonlyArray<DragSample> | null,
  userRotation: number,
  told?: () => void,
): boolean {
  // Resolve params at commit time so thunked params (polygon
  // `sides` adjusted mid-drag, etc.) see the latest tool state.
  const resolved = resolveParams(session.opts?.params);

  if (session.behaviors.length > 0) {
    // The start a move behavior answered reaches the release here alone: moves derive theirs from the unshaped one.
    session.gestureCtx.origin.set(GESTURE_KEY, frame.shaped.start);
    told?.();
    const r = reduceBehaviorEnd(session.behaviors, session.gestureCtx);
    if (r === null) return false;
    // An empty claim lands nothing, so the press's selection clear is put back rather than lost unrecorded.
    if (r !== undefined) return r.length > 0 && commitBehaviorOps(session, resolved, [...selectionOps(session), ...r]);
  }

  const { bounds, extras, ends } = insertShape(resolved, frame, points, userRotation, session.snap.landingAt, session.place.site);
  // Sub-threshold drag — no insert.
  if (!isCommittableExtent(bounds, extras)) return false;

  const id = session.dep.commit(bounds, extras, ends, clearedSelection(session.priorSelection));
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
  if (session.applyOps) {
    session.applyOps(batch, lifecycle.labelFor(batch));
    return true;
  }
  console.warn('[weasel] insert: a behavior answered the release with ops, but the canvas has neither a scene nor applyOps to take them; nothing was inserted.');
  return false;
}

/** The press's selection clear, as ops for a behavior's batch. */
function selectionOps(session: Pick<InsertSession, 'priorSelection'>) {
  const prior = session.priorSelection;
  return prior.length > 0 ? [ops.setSelection({ from: prior, to: [], label: 'Insert' })] : [];
}
