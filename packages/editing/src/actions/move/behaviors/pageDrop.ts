import type { MoveBehavior } from '@weasel-js/core/engine';
import { pageDropOps, pageDrops } from '../commit/pageDrop';
import { refusalOverlays } from '../refusal';
import type { MoveGesture } from '../session';
import { swapArmed } from '../sessionOf';

/**
 * The move behavior that keeps a paged scene's content on its pages: a page's
 * child released on another page moves into it, and one released off every
 * page goes to the top of the tree with the pasteboard on, or stays in its
 * page with part of it still on it with the pasteboard off. With the
 * pasteboard on, a root released on a page moves into it. A move within one
 * page, and one of a node deeper than a page's child, is left to the
 * behaviors after it. While the pointer is over a page, or a group on one,
 * that refuses the drop with a reason, it draws the refusal, and a release
 * there moves nothing.
 *
 * Built by the move action for one drag in a paged scene, before
 * reparent-on-drop, whose `reparentOnDrop` param it does not read. `claimed`
 * says whether an earlier behavior answers this frame's drop, so the refusal is
 * drawn once.
 */
export function pageDrop(move: MoveGesture, claimed: () => boolean = () => false): MoveBehavior<unknown> & {
  /** Whether this frame's drop is refused here. */
  claimsDrop(): boolean;
} {
  let refused = false;
  return {
    claimsDrop: () => refused,
    onMove(ctx, proposed) {
      refused = false;
      // Only a `canDropInto` dep refuses with a reason; without one, the pages wait for the release.
      if (!move.session().mayRefuse || swapArmed(ctx) || claimed()) return undefined;
      const at = { x: ctx.pointer.worldX, y: ctx.pointer.worldY };
      const drops = pageDrops(move.session(), at, { dx: proposed.dx, dy: proposed.dy });
      if (drops === null || !('refused' in drops)) return undefined;
      refused = true;
      return { overlays: refusalOverlays(drops.refused, at) };
    },
    onEnd(_ctx, end) {
      if (end.answered) return;
      const session = move.session();
      const { delta } = move.frame();
      if (delta.dx === 0 && delta.dy === 0) return;
      const drops = pageDrops(session, end.pointer, delta);
      if (drops === null) return;
      if ('refused' in drops) return null;
      return pageDropOps(session, drops, delta);
    },
  };
}
