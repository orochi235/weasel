import type { Op, NodeId } from '@weasel-js/core';
import type { BehaviorResult, MoveBehavior } from '@weasel-js/core/engine';
import { layoutDropOps } from '../commit/layoutDrop';
import { layoutReleaseOps } from '../commit/layoutRelease';
import { createDepartures } from '../layout/departures';
import { runDropPass } from '../layout/dropPass';
import { holdersOf, landReleased, releasedPoses, stepGlide, type Released } from '../layout/glide';
import type { DropPass } from '../layout/types';
import type { MoveFrame, MoveGesture } from '../session';
import { swapArmed } from '../sessionOf';
import { refusalOverlays } from '../refusal';

/**
 * The move behavior that drops the selection into the layout container under
 * it. Each move it resolves the drop and shows the siblings making room; on
 * release it answers with the container's `commitDrop`, or, outside every
 * container, with what the source layouts' `releaseDrop` and the exits decide.
 *
 * Built by the move action for one drag, after the binding's own behaviors, and
 * only when the `layout` dep is present.
 */
export function layoutDrop(move: MoveGesture): MoveBehavior<unknown> & {
  /** Whether this frame's pass answers the drop: a container takes it or refuses it. */
  claimsDrop(): boolean;
} {
  // The pass the last onMove made, the try it made it in, and the frame that try started from.
  let drop: DropPass | null = null;
  let dropAt = { x: 0, y: 0 };
  let dropTry = -1;
  let basis: MoveFrame | null = null;
  // The pass while its frame runs, or once that frame was accepted and nothing has been tried since:
  // a frame that failed before reaching this behavior's onMove withdraws the drop of the one before it.
  const live = (): DropPass | null => (dropTry === move.tries() ? drop : null);
  const held = (): DropPass | null => (move.frame() !== basis ? live() : null);
  const departures = createDepartures();
  const gliding = new Set<NodeId>();
  let released: Map<NodeId, Released> | null = null;
  // Before the commit: where each dragged id is shown as the gesture closes.
  const noteReleased = (): void => {
    const session = move.session();
    if (session.layout?.reflow) released = releasedPoses(session, move.frame().previews);
  };

  return {
    claimsDrop: () => {
      const d = live();
      return d?.pass != null || d?.refused !== undefined;
    },

    onMove(ctx): BehaviorResult<unknown> | void {
      drop = null;
      dropTry = move.tries();
      basis = move.frame();
      const session = move.session();
      const reflow = session.layout?.reflow;
      if (swapArmed(ctx)) {
        if (reflow) stepGlide(reflow, gliding, new Map(), holdersOf(session));
        return undefined;
      }
      dropAt = { x: ctx.pointer.worldX, y: ctx.pointer.worldY };
      drop = runDropPass(session, move.proposed(), dropAt, departures);
      const opaque = drop ? new Set(drop.reflow.keys()) : undefined;
      const overlays = drop?.refused ? refusalOverlays(drop.refused, { x: ctx.pointer.worldX, y: ctx.pointer.worldY }) : undefined;
      if (!reflow) return { poses: drop?.reflow, opaque, overlays };
      const holders = holdersOf(session);
      const targets = drop?.reflow ?? new Map<NodeId, unknown>();
      stepGlide(reflow, gliding, targets, holders);
      const placed = new Map([...targets].filter(([id]) => holders.has(id)));
      return { ...(placed.size > 0 ? { poses: placed } : {}), opaque, overlays };
    },

    onEnd(_ctx, end): Op[] | null | void {
      noteReleased();
      if (end.answered) return;
      const resolved = held();
      // Released over a container that refuses the drop: the drag goes home.
      if (resolved?.refused) return null;
      const session = move.session();
      const { delta, dragged } = move.frame();
      // A pointer that never left the press drops nothing, though a behavior holding the pose still lets it drop.
      if (!dragged) return;
      // A drop or a release that claims the selection and writes nothing
      // commits nothing: the translate must not run in its place.
      const orAbort = (ops: Op[] | null): Op[] | null => (ops !== null && ops.length > 0 ? ops : null);
      // Layout drop commit — takes precedence over reparent-on-drop when a
      // layout container accepted the drag this gesture. The scene may have
      // changed since that frame, so the container is asked again as it is now;
      // one that no longer takes the drop sends the drag home.
      if (resolved?.pass) {
        const now = runDropPass(session, delta, dropAt, departures)?.pass ?? null;
        return now?.container.id === resolved.pass.container.id ? orAbort(layoutDropOps(session, now, delta)) : null;
      }
      const release = layoutReleaseOps(session, delta, resolved?.dropCenter ?? null, end.pointer);
      return release === undefined ? undefined : orAbort(release);
    },

    onCancel: noteReleased,

    onSettled(): void {
      const session = move.session();
      const reflow = session.layout?.reflow;
      // After the commit: each glide settles onto the pose the document now
      // holds, or back home on a cancel — the dragged ids from where they
      // were let go.
      if (reflow) {
        for (const id of gliding) reflow.settle(id as string);
        landReleased(session, reflow, released ?? new Map());
      }
      gliding.clear();
    },
  };
}
