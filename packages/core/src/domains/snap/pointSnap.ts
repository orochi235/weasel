import type { SnapBegin, SnapDep, SnapMods, SnapOutcome, SnapSession } from 'interactions/actions/depTypes/snapDep';
import { createBareSnapSession } from './session2d';
import type { Point } from '@weasel-js/geom';

const FREE: SnapMods = { suspend: false, constrain: false };

/** A drawing tool's point snapping: the points it places one by one, and the
 *  cursor it trails from the last of them. */
export interface PointSnap {
  /** Where a point placed at `p` lands, in a `point` session of its own
   *  whose `origin` is the point placed before. */
  place(dep: SnapDep | undefined, p: Point, mods: SnapMods, origin?: Point): SnapOutcome;
  /** Where the cursor at `p`, in the view `viewId` (null for the surface's own), lands with `mods` held, none by
   *  default: where a point placed there now would. `dep` may be another view's, as the one a tool was last pressed
   *  in is once the pointer moves on. One session runs while `dep`, `viewId`, and `origin` stay the same, and its
   *  marks stay drawn until {@link stop}. */
  trail(dep: SnapDep | undefined, p: Point, viewId: string | null, origin?: Point, mods?: SnapMods): Point;
  /** End the cursor's session, clearing its marks. */
  stop(): void;
}

/** A {@link PointSnap}. With no `snap` dep, or one that runs no sessions,
 *  every point lands where it is. */
export function pointSnap(): PointSnap {
  let live: { session: SnapSession; dep: SnapDep | undefined; viewId: string | null; origin: Point | undefined } | null = null;
  const begin = (dep: SnapDep | undefined, req: SnapBegin) => dep?.begin(req) ?? createBareSnapSession(req);
  const request = (p: Point, origin: Point | undefined): SnapBegin => ({ gesture: 'point', press: p, ...(origin ? { origin } : {}) });
  const stop = () => {
    live?.session.end();
    live = null;
  };
  return {
    place(dep, p, mods, origin) {
      const session = begin(dep, request(p, origin));
      try {
        return session.at(p, mods);
      } finally {
        session.end();
      }
    },
    trail(dep, p, viewId, origin, mods = FREE) {
      if (!live || live.dep !== dep || live.viewId !== viewId || live.origin?.x !== origin?.x || live.origin?.y !== origin?.y) {
        stop();
        live = { session: begin(dep, { ...request(p, origin), viewId }), dep, viewId, origin: origin && { ...origin } };
      }
      return live.session.at(p, mods).point;
    },
    stop,
  };
}
