import type { SnapBegin, SnapConstrain, SnapDep, SnapMods, SnapOutcome, SnapSession } from 'interactions/actions/snapDep';
import { createBareSnapSession } from './session2d';
import type { Point } from '@weasel-js/geom';

/** A two-point gesture's snapping: a drawn line, a measurement, a box. */
export interface SpanSnap {
  /** Snap the start, pressed at `p`. The end then snaps about where it lands. */
  start(p: Point, mods: SnapMods): SnapOutcome;
  /** Move the start by `(dx, dy)` from where it was pressed or last carried
   *  to, unsnapped, and snap it there. */
  carry(dx: number, dy: number, mods: SnapMods): SnapOutcome;
  /** Snap the end. With `about`, it turns about that point for this call
   *  alone: the start, and the session of an end about it, stay as they are. */
  end(p: Point, mods: SnapMods, about?: Point): SnapOutcome;
  /** Turn the end about `p`, a start placed by something other than this
   *  snap. Whether that moved the point the end turns about. */
  anchor(p: Point): boolean;
  /** Whether a target holds the start. */
  startHeld(): boolean;
  /** The host's landing (`SnapOutcome.landing`) for an end at `p`: the start's
   *  or the end's, when `p` is where that one last snapped to. */
  landingAt(p: Point): unknown;
  startLandingAt(p: Point): unknown;
  /** Clears the gesture's marks. */
  close(): void;
}

/** An open session of the end, and what it was opened with. */
interface Leg { session: SnapSession; key: string }

/**
 * A `point` session for each end of a span. The end's session has the
 * snapped start as its `origin`, so a `constrain` step turns about the start
 * as drawn. `constrain` and `common` are read whenever the end snaps, and a new
 * value of either reopens the end's session. With no `snap` dep, or one that runs no
 * sessions, only `constrain` applies. `common` goes into every session's
 * request.
 */
export function createSpanSnap(
  dep: SnapDep | undefined,
  constrain: () => SnapConstrain | undefined = () => undefined,
  common: Pick<SnapBegin, 'parent'> | (() => Pick<SnapBegin, 'parent'>) = {},
): SpanSnap {
  const shared = typeof common === 'function' ? common : () => common;
  const begin = (req: SnapBegin): SnapSession => dep?.begin(req) ?? createBareSnapSession(req);
  let raw: Point = { x: 0, y: 0 };
  let start: Point = raw;
  let held = false;
  let startOut: SnapOutcome | null = null;
  let endOut: SnapOutcome | null = null;
  // The end's session about the start, and the one about the last `about` that differed from it.
  let live: Leg | null = null;
  let aside: Leg | null = null;
  // The start's own session, kept open so its marks stay drawn until the end
  // snaps: the end's session drops a point target on its origin, the start.
  let placed: SnapSession | null = null;

  const settle = (): void => {
    const session = placed;
    placed = null;
    session?.end();
  };
  const open = (leg: Leg | null, origin: Point): Leg => {
    const c = constrain();
    const each = shared();
    const key = JSON.stringify([c ?? null, each.parent ?? null, origin.x, origin.y]);
    if (leg?.key === key) return leg;
    leg?.session.end();
    return { session: begin({ ...each, gesture: 'point', press: origin, origin, ...(c ? { constrain: c } : {}) }), key };
  };
  const drop = (): void => {
    const legs = [live, aside];
    live = aside = null;
    try {
      settle();
    } finally {
      try {
        legs[0]?.session.end();
      } finally {
        legs[1]?.session.end();
      }
    }
  };
  const place = (p: Point, mods: SnapMods): SnapOutcome => {
    raw = p;
    endOut = null;
    drop();
    placed = begin({ ...shared(), gesture: 'point', press: p });
    const landed = placed.at(p, mods);
    start = landed.point;
    held = landed.held;
    startOut = landed;
    return landed;
  };
  const at = (out: SnapOutcome | null, p: Point): unknown =>
    (out && out.point.x === p.x && out.point.y === p.y ? out.landing : undefined);

  return {
    start: place,
    carry: (dx, dy, mods) => place({ x: raw.x + dx, y: raw.y + dy }, mods),
    end(p, mods, about = start) {
      settle();
      const leg = about.x === start.x && about.y === start.y ? (live = open(live, start)) : (aside = open(aside, about));
      endOut = leg.session.at(p, mods);
      return endOut;
    },
    anchor(p) {
      if (p.x === start.x && p.y === start.y) return false;
      start = p;
      held = false;
      startOut = endOut = null;
      drop();
      return true;
    },
    startHeld: () => held,
    landingAt: (p) => at(startOut, p) ?? at(endOut, p),
    startLandingAt: (p) => at(startOut, p),
    close: drop,
  };
}
