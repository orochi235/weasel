import type { MoveBehavior } from '@weasel-js/core/engine';
import { reparentOps, resolveDrop } from '../commit/reparent';
import { refusalOverlays } from '../refusal';
import type { MoveGesture } from '../session';
import { swapArmed } from '../sessionOf';

/**
 * The move behavior that reparents the selection under the node the pointer is
 * released over, when the binding's `reparentOnDrop` param asks for it. While
 * the pointer is over a container that refuses the drop with a reason, it draws
 * the refusal, and a release there moves nothing.
 *
 * Built by the move action for one drag and run last, so a binding's behavior
 * or a layout drop that claims the commit preempts it. `claimed` says whether an
 * earlier behavior answers this frame's drop, so the refusal is drawn once.
 */
export function reparentOnDrop(move: MoveGesture, claimed: () => boolean = () => false): MoveBehavior<unknown> {
  const dropAt = (at: { x: number; y: number }) => {
    const session = move.session();
    return session.reparentOnDrop() === 'off' || session.landing.length === 0 ? null : resolveDrop(session, at);
  };
  return {
    onMove(ctx) {
      // Only a `canDropInto` dep refuses with a reason; without one, the hit-test waits for the release.
      if (!move.session().mayRefuse || swapArmed(ctx) || claimed()) return undefined;
      const at = { x: ctx.pointer.worldX, y: ctx.pointer.worldY };
      const drop = dropAt(at);
      return drop !== null && 'refused' in drop ? { overlays: refusalOverlays(drop.refused, at) } : undefined;
    },
    onEnd(_ctx, end) {
      if (end.answered) return;
      const session = move.session();
      const { delta, dragged } = move.frame();
      // A pointer that never left the press drops nothing; a behavior holding the pose still lets it drop.
      if (!dragged) return;
      // Resolves the drop target via the `nodeAtPoint` dep (sourced by
      // `<SceneCanvas>`) and reparents each moved root under it, then
      // writes the translated pose in the new parent's frame so the
      // visual position is preserved across the parent swap.
      // An end with no drag carries no pointer: the dispatcher's `cancelAll`
      // reports the world origin.
      const drop = dropAt(end.pointer);
      if (drop === null) return undefined;
      if ('refused' in drop) return null;
      return reparentOps(session, drop, session.reparentOnDrop(), delta);
    },
  };
}
