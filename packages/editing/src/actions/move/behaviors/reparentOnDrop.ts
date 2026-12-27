import type { MoveBehavior } from '@weasel-js/core/engine';
import { planLandings } from '../commit/landingPlan';
import { landingPlanOps } from '../commit/landingPlanOps';
import { refusalOverlays } from '../refusal';
import type { MoveGesture } from '../session';
import { dropPreempted } from '../dropClaim';

/**
 * The move behavior that reparents the selection under the node the pointer is
 * released over, when the binding's `reparentOnDrop` param asks for it. While
 * the pointer is over a container that refuses the drop with a reason, it draws
 * the refusal, and a release there moves nothing.
 *
 * Built by the move action for one drag and run last, so a binding's behavior
 * or a layout drop that claims the commit preempts it. It draws nothing
 * on a frame whose drop an earlier behavior has claimed, nor when `paged`, where
 * the page drop draws every refusal.
 */
export function reparentOnDrop(move: MoveGesture, paged = false): MoveBehavior<unknown> {
  const owner = {};
  const off = () => move.session().reparentOnDrop() === 'off';
  return {
    onMove(ctx, proposed) {
      // Only a `canDropInto` dep refuses with a reason; without one, the hit-test waits for the release.
      if (!move.session().mayRefuse || paged || dropPreempted(ctx, owner) || off()) return undefined;
      const at = { x: ctx.pointer.worldX, y: ctx.pointer.worldY };
      const plan = planLandings(move.session(), at, { dx: proposed.dx, dy: proposed.dy });
      return 'refused' in plan ? { overlays: refusalOverlays(plan.refused, at) } : undefined;
    },
    onEnd(_ctx, end) {
      if (end.answered) return;
      const session = move.session();
      const { delta, dragged } = move.frame();
      // A pointer that never left the press drops nothing; a behavior holding the pose still lets it drop.
      if (!dragged || off()) return;
      // Resolves the drop target via the `nodeAtPoint` dep (sourced by
      // `<SceneCanvas>`) and reparents each moved root under it, then
      // writes the translated pose in the new parent's frame so the
      // visual position is preserved across the parent swap.
      // An end with no drag carries no pointer: the dispatcher's `cancelAll`
      // reports the world origin.
      const plan = planLandings(session, end.pointer, delta);
      if ('refused' in plan) return null;
      return plan.landings.size === 0 ? undefined : landingPlanOps(session, plan, delta);
    },
  };
}
