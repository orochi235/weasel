import type { MoveBehavior } from '@weasel-js/core/engine';
import { planLandings } from '../commit/landingPlan';
import { landingPlanOps } from '../commit/landingPlanOps';
import { refusalOverlays } from '../refusal';
import type { MoveGesture } from '../session';
import { swapArmed } from '../sessionOf';

/**
 * The move behavior that keeps a paged scene's content on its pages: a page's
 * child released on another page moves into it, and one released off every
 * page goes to the top of the tree with the pasteboard on, or stays in its
 * page with part of it still on it with the pasteboard off. With the
 * pasteboard on, a root released on a page moves into it. Every other dragged
 * root lands as it would alone (`planLandings`), by reparent-on-drop where the
 * binding asks for it; a drag the page rule moves nothing of is left to the
 * behaviors after it. While the drag would land in a page, or a container on
 * one, that refuses it with a reason, it draws the refusal, and a release there
 * moves nothing.
 *
 * Built by the move action for one drag in a paged scene, before
 * reparent-on-drop, whose refusals it draws too. `claimed`
 * says whether an earlier behavior answers this frame's drop, so the refusal is
 * drawn once.
 */
export function pageDrop(move: MoveGesture, claimed: () => boolean = () => false): MoveBehavior<unknown> {
  return {
    onMove(ctx, proposed) {
      // Only a `canDropInto` dep refuses with a reason; without one, the pages wait for the release.
      if (!move.session().mayRefuse || swapArmed(ctx) || claimed()) return undefined;
      const at = { x: ctx.pointer.worldX, y: ctx.pointer.worldY };
      const plan = planLandings(move.session(), at, { dx: proposed.dx, dy: proposed.dy });
      return 'refused' in plan ? { overlays: refusalOverlays(plan.refused, at) } : undefined;
    },
    onEnd(_ctx, end) {
      if (end.answered) return;
      const session = move.session();
      const { delta, dragged } = move.frame();
      if (!dragged) return;
      const plan = planLandings(session, end.pointer, delta);
      if ('refused' in plan) return null;
      return plan.byPage ? landingPlanOps(session, plan, delta) : undefined;
    },
  };
}
