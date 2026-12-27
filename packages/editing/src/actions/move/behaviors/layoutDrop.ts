import { runEvery, type Op, type NodeId } from '@weasel-js/core';
import type { BehaviorResult, MoveBehavior, ReflowTransition } from '@weasel-js/core/engine';
import { layoutDropOps } from '../commit/layoutDrop';
import { decideLayoutRelease, layoutReleaseOps } from '../commit/layoutRelease';
import { runDropPass } from '../layout/dropPass';
import { landReleased, releasedPoses, stepGlide, type Released } from '../layout/glide';
import type { DropPass } from '../layout/types';
import type { MoveFrame, MoveGesture, MoveSession } from '../session';
import { claimDrop, dropPreempted } from '../dropClaim';
import { refusalOverlays, type MoveRefusal } from '../refusal';

/**
 * The move behavior that drops the selection into the layout container under
 * it. Each move it resolves the drop and shows the siblings making room; on
 * release it answers with the container's `commitDrop`, or, outside every
 * container, with what the source layouts' `releaseDrop` and the exits decide.
 * A refusal either would meet is drawn during the drag.
 *
 * Built by the move action for one drag, after the binding's own behaviors, and
 * only when the `layout` dep is present.
 */
export function layoutDrop(move: MoveGesture): MoveBehavior<unknown> {
  const owner = {};
  // The pass the last onMove made, the try it made it in, and the frame that try started from.
  let drop: DropPass | null = null;
  let dropTry = -1;
  let basis: MoveFrame | null = null;
  // The pass, once its frame was accepted and nothing has been tried since:
  // a frame that failed before reaching this behavior's onMove withdraws the drop of the one before it.
  const held = (): DropPass | null => (move.frame() !== basis && dropTry === move.tries() ? drop : null);
  const gliding = new Set<NodeId>();
  // The transition carrying `gliding`, which settles them even after the canvas is handed another.
  let carrier: ReflowTransition | null = null;
  const settleGliding = (): void => {
    if (carrier) stepGlide(carrier, gliding, new Map());
  };
  const reflowNow = (session: MoveSession): ReflowTransition | null => {
    const reflow = session.layout?.reflow ?? null;
    if (reflow !== carrier) settleGliding();
    return (carrier = reflow);
  };
  let released: Map<NodeId, Released> | null = null;
  // Before the commit: where each dragged id is shown as the gesture closes.
  const noteReleased = (): void => {
    const session = move.session();
    if (session.layout?.reflow || session.caught.size > 0) released = releasedPoses(session, move.frame().previews);
  };

  return {
    onMove(ctx, proposed): BehaviorResult<unknown> | void {
      drop = null;
      dropTry = move.tries();
      basis = move.frame();
      const session = move.session();
      const reflow = reflowNow(session);
      if (dropPreempted(ctx, owner)) {
        settleGliding();
        return undefined;
      }
      const at = { x: ctx.pointer.worldX, y: ctx.pointer.worldY };
      drop = runDropPass(session, { dx: proposed.dx, dy: proposed.dy }, at);
      let refused: MoveRefusal | null = drop?.refused ?? null;
      let claims = drop !== null && (drop.pass !== null || refused !== null);
      // Only a `canDropInto` dep refuses with a reason, so without one what the release decides waits for it.
      if (drop !== null && !claims && session.mayRefuse) {
        const release = decideLayoutRelease(session, { dx: proposed.dx, dy: proposed.dy }, drop.dropCenter, at);
        claims = release !== undefined;
        if (release !== undefined && 'refused' in release) refused = release.refused;
      }
      if (claims) claimDrop(ctx, owner);
      const opaque = drop?.pass?.reflowIds;
      const overlays = refused ? refusalOverlays(refused, at) : undefined;
      if (!reflow) return { poses: drop?.reflow, opaque, overlays };
      stepGlide(reflow, gliding, drop?.reflow ?? new Map());
      return { opaque, overlays };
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
      // Takes precedence over reparent-on-drop when a layout container accepted the drag. The release has just run
      // a frame, so the pass is of the scene as it is.
      if (resolved?.pass) return orAbort(layoutDropOps(session, resolved.pass, delta));
      const release = layoutReleaseOps(session, delta, resolved?.dropCenter ?? null, end.pointer);
      return release === undefined ? undefined : orAbort(release);
    },

    onCancel: noteReleased,

    onSettled(): void {
      // After the commit: each glide settles onto the pose the document now
      // holds, or back home on a cancel — the dragged ids from where they
      // were let go.
      const session = move.session();
      runEvery([
        settleGliding,
        () => landReleased(session, session.layout?.reflow ?? null, released ?? new Map()),
      ], (step) => step());
    },
  };
}
