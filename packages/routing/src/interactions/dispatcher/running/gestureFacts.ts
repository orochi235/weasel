/**
 * What the dispatcher remembers about each gesture between its events: where
 * a drag began, the trail it has drawn, the spread a pinch opened at, and how
 * far its fingers have turned.
 */
import { stylusOf } from '@weasel-js/gestures';
import type { DragSample, DragWatch, Point2 } from '../../actions/invoker';
import type { RoleKeys } from '../../actions/modifierRoles';
import type { InputEvent } from '../routes/matcher';

/**
 * A drag's origin in world (`x`/`y`) and client coordinates, so a context can
 * carry both `drag.delta` and `drag.screenDelta`.
 */
export interface DragOrigin { x: number; y: number; clientX?: number; clientY?: number }

/** One gesture's remembered facts, as an invocation context reads them. */
export interface GestureFacts {
  readonly origin?: DragOrigin;
  /** The live accumulator: it grows with each move. */
  readonly points?: DragSample[];
  /** How far the drag had moved in the surface's own px when it was last measured, for an ending that cannot be. */
  screenDelta?: { x: number; y: number };
  readonly startSpread?: number;
  centroid?: Point2;
  spread?: number;
  /** Degrees a multitouch gesture's fingers have turned since it began. */
  rotation?: number;
  /** The angle its fingers were last at, `NaN` before the first one reported. */
  lastAngle?: number;
  /** The keys each of the action's modifier roles answers to, `'mod'`
   *  already resolved for the platform. */
  readonly roleKeys?: Readonly<Record<string, RoleKeys>>;
  /** What the action's `watch` opened for a pointer drag, told of each sample `points` gains. */
  watch?: DragWatch;
}

/** What `event` establishes for the gesture it starts, whose action's modifier roles answer to `roleKeys`. A drag taken
 *  over mid-gesture goes on from `trail`, the one drawn before the hand-off. */
export function beginFacts(
  event: InputEvent, roleKeys?: Readonly<Record<string, RoleKeys>>, trail?: readonly DragSample[],
): GestureFacts {
  const roles = roleKeys ? { roleKeys } : {};
  if (event.kind === 'pointerdown') {
    const x = event.x ?? 0;
    const y = event.y ?? 0;
    return {
      ...roles,
      origin: {
        x,
        y,
        ...(event.clientX !== undefined ? { clientX: event.clientX } : {}),
        ...(event.clientY !== undefined ? { clientY: event.clientY } : {}),
      },
      points: trail ? [...trail] : [{ x, y, ...stylusOf(event) }],
    };
  }
  if (event.kind === 'multitouch') {
    return {
      ...roles,
      ...(event.spread !== undefined ? { startSpread: event.spread, spread: event.spread } : {}),
      ...(event.centroid !== undefined ? { centroid: event.centroid } : {}),
      rotation: 0,
      lastAngle: event.angle ?? NaN,
    };
  }
  return roles;
}

/** Add a move to the gesture's trail, whether or not its handle previews:
 *  `onEnd` is handed the same trail, so an action that only reads the
 *  finished path, and declares no `onMove`, still gets every vertex. */
export function sampleMove(facts: GestureFacts, event: InputEvent & { kind: 'pointermove' }): void {
  facts.points?.push({ x: event.x, y: event.y, ...stylusOf(event) });
  tellWatch(facts);
}

/** Tell the drag's watch, if it has one, of the trail as it is now. A watch that throws is logged and the drag goes on. */
export function tellWatch(facts: GestureFacts): void {
  const { watch, points } = facts;
  if (!watch || !points) return;
  try {
    watch.sampled(points);
  } catch (err) {
    console.error('weasel dispatcher: a drag watch threw on sampled', err);
  }
}

/** Put the point a drag lifted at on its trail, unless the trail already ends there. A lift's stylus state is not a
 *  sample of the stroke, so it is left off, and so is the point of a release the page never saw (`unseen`): it is
 *  where the pointer came back, not where the button came up. */
export function sampleRelease(facts: GestureFacts, { x, y, unseen }: InputEvent & { kind: 'pointerup' }): void {
  if (unseen === true) return;
  const last = facts.points?.at(-1);
  if (last?.x !== x || last.y !== y) {
    facts.points?.push({ x, y });
    tellWatch(facts);
  }
}

/** Remember a multitouch move's geometry for its ending marker. */
export function measureFingers(facts: GestureFacts, event: InputEvent & { kind: 'multitouch' }): void {
  if (event.centroid !== undefined) facts.centroid = event.centroid;
  if (event.spread !== undefined) facts.spread = event.spread;
  const { rotation, lastAngle } = facts;
  if (rotation === undefined || lastAngle === undefined) return;
  if (event.angle === undefined || !Number.isFinite(event.angle)) return;
  facts.lastAngle = event.angle;
  // A gesture that opened on no angle turns from its first one.
  if (!Number.isFinite(lastAngle)) return;
  // The shorter way round: an angle crossing 180 has not turned a full circle.
  const step = event.angle - lastAngle;
  facts.rotation = rotation + step - 360 * Math.round(step / 360);
}
