/**
 * Handle snapping: a control handle dragged in path edit snaps its angle to
 * steps and to the line through the anchor's other handle, keeping its
 * length. The drag runs a `'handle'` snap session about the anchor, and
 * {@link handleSnapSource} offers it the angles.
 */
import { anchorAt, DEG_TO_RAD, type Point } from '@weasel-js/geom';
import { stepAngles, type AngleCandidate, type PathEditExtension, type SnapMark, type SnapSession, type SnapSource } from '@weasel-js/core';

/** Angle snapping for a control-handle drag. */
export interface HandleSnapOptions {
  /** Snap to every multiple of this angle's size, in radians. Default 45°; 0, or a
   *  value that is not finite, turns the steps off and leaves only the opposite handle. */
  angleStep?: number;
  /** How near, in radians, the handle must come to an angle to snap. Read
   *  by the drag as it starts. Default 6°. */
  reachRad?: number;
  /** Also snap onto the line through the anchor's other handle. Default true. */
  opposite?: boolean;
}

/** Options, or a thunk read on every move: null or undefined from it leaves
 *  the handle unsnapped. */
export type HandleSnapOptionsInput = HandleSnapOptions | (() => HandleSnapOptions | null | undefined);

const DEFAULT_ANGLE_STEP = 45 * DEG_TO_RAD;
const DEFAULT_REACH_RAD = 6 * DEG_TO_RAD;
/** How far a guide reaches past the handle, as a share of its length at the press or now, whichever is longer. */
const LINE_OVERSHOOT = 1.25;

const reader = (options: HandleSnapOptionsInput) => (typeof options === 'function' ? options : () => options);

/**
 * A handle drag's angle targets: the multiples of `angleStep` either side of
 * the handle, and the two angles that put it on the line through the anchor's
 * other handle, which the drag brings as `also.anchors`, ahead of a step they tie
 * with. Each draws its line.
 */
export function handleSnapSource(options: HandleSnapOptionsInput = {}): SnapSource {
  const read = reader(options);
  return {
    id: 'handle',
    roles: [],
    gestures: ['handle'],
    collect: () => [],
    *angles(q): Iterable<AngleCandidate> {
      const opts = read();
      if (!opts) return;
      const { pivot } = q;
      const reach = Math.max(Math.hypot(q.press.x - pivot.x, q.press.y - pivot.y), q.radius ?? 0) * LINE_OVERSHOOT;
      // Yielded first, so the opposite handle wins a tie with a step.
      for (const other of opts.opposite === false ? [] : q.also?.anchors ?? []) {
        if (other.x === pivot.x && other.y === pivot.y) continue;
        const angle = Math.atan2(pivot.y - other.y, pivot.x - other.x);
        yield { angle, mark: { kind: 'line', from: other, to: along(pivot, angle, reach) } };
        // The line's other way runs from the anchor through the other handle.
        const toward = Math.max(reach, Math.hypot(other.x - pivot.x, other.y - pivot.y));
        yield { angle: angle + Math.PI, mark: { kind: 'line', from: pivot, to: along(pivot, angle + Math.PI, toward) } };
      }
      const step = Math.abs(opts.angleStep ?? DEFAULT_ANGLE_STEP);
      if (!Number.isFinite(step) || step === 0) return;
      for (const angle of turnSteps(q.theta, step)) yield { angle, mark: guideLine(pivot, angle, reach) };
    },
  };
}

/**
 * Handle snapping as a path-edit extension: each control-handle drag runs a
 * `'handle'` session on the canvas's `snap` dep, in polar coordinates about
 * its anchor, and the handle keeps the length the pointer and the locks give
 * it. A held angle lock holds the angle; a held length lock keeps the length
 * while the angle snaps. The angles come from {@link handleSnapSource}, which
 * `createHandleSnapPreset` registers beside it.
 */
export function createHandleSnapExtension(options: HandleSnapOptionsInput = {}): PathEditExtension {
  const read = reader(options);
  return {
    id: 'handleSnap',
    drag(start) {
      if (start.part === 'anchor') return null;
      const pressed = anchorAt(start.anchors, start.anchorIndex);
      const handle = start.part === 'controlIn' ? pressed?.inHandle : pressed?.outHandle;
      if (!pressed || !handle) return null;
      const anchor = { x: pressed.x, y: pressed.y };
      const other = start.part === 'controlIn' ? pressed.outHandle : pressed.inHandle;
      const session: SnapSession | undefined = start.snap?.begin({
        gesture: 'handle',
        press: { x: handle.x, y: handle.y },
        pivot: anchor,
        ids: [start.id],
        theta0: Math.atan2(handle.y - anchor.y, handle.x - anchor.x),
        reachRad: read()?.reachRad ?? DEFAULT_REACH_RAD,
        ...(other ? { also: { anchors: [{ x: other.x, y: other.y }] } } : {}),
      });
      if (!session) return null;
      return {
        handle(to, { locks }) {
          const dx = to.x - anchor.x;
          const dy = to.y - anchor.y;
          const len = Math.hypot(dx, dy);
          const off = !read() || len === 0;
          const { theta } = session.angle(Math.atan2(dy, dx), { suspend: off, constrain: false, hold: locks.angle }, len);
          if (off || locks.angle) return to;
          return along(anchor, theta, len);
        },
        end: () => session.end(),
      };
    },
  };
}

const TURN = 2 * Math.PI;

/**
 * The steps either side of `theta`, counted from 0 up to a whole turn, so a direction is offered as the same step
 * whichever sign `atan2` gives it; 0 stands for the turn's end.
 */
function turnSteps(theta: number, step: number): number[] {
  const t = ((theta % TURN) + TURN) % TURN;
  const steps = stepAngles(t, step).filter((angle) => angle > 0 && angle < TURN - 1e-9);
  return [0, ...steps];
}

function along(from: Point, angle: number, len: number): Point {
  return { x: from.x + Math.cos(angle) * len, y: from.y + Math.sin(angle) * len };
}

/** The line through `pivot` at `angle`, `reach` either side of it. */
function guideLine(pivot: Point, angle: number, reach: number): SnapMark {
  return { kind: 'line', from: along(pivot, angle + Math.PI, reach), to: along(pivot, angle, reach) };
}
