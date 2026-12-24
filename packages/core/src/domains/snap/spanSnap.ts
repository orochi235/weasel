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
  /** Snap the end. */
  end(p: Point, mods: SnapMods): SnapOutcome;
  /** Turn the end about `p`, a start placed by something other than this
   *  snap. Whether that moved the point the end turns about. */
  anchor(p: Point): boolean;
  /** Whether a target holds the start. */
  startHeld(): boolean;
  /** The host's landing (`SnapOutcome.landing`) for an end at `p`: the start's
   *  or the end's, when `p` is where that one last snapped to. */
  landingAt(p: Point): unknown;
  /** Clears the gesture's marks. */
  close(): void;
}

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
  let live: { session: SnapSession; key: string } | null = null;
  // The start's own session, kept open so its marks stay drawn until the end
  // snaps: the end's session drops a point target on its origin, the start.
  let placed: SnapSession | null = null;

  const settle = (): void => {
    placed?.end();
    placed = null;
  };
  const open = (): SnapSession => {
    settle();
    const c = constrain();
    const each = shared();
    const key = JSON.stringify([c ?? null, each.parent ?? null]);
    if (live?.key === key) return live.session;
    live?.session.end();
    live = { session: begin({ ...each, gesture: 'point', press: start, origin: start, ...(c ? { constrain: c } : {}) }), key };
    return live.session;
  };
  const drop = (): void => {
    settle();
    live?.session.end();
    live = null;
  };
  const place = (p: Point, mods: SnapMods): SnapOutcome => {
    raw = p;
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
    end(p, mods) {
      endOut = open().at(p, mods);
      return endOut;
    },
    anchor(p) {
      if (p.x === start.x && p.y === start.y) return false;
      start = p;
      held = false;
      startOut = null;
      drop();
      return true;
    },
    startHeld: () => held,
    landingAt: (p) => at(startOut, p) ?? at(endOut, p),
    close: drop,
  };
}
