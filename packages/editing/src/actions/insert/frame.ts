import type { InvocationCtx } from '@weasel-js/routing';
import { pointerStateOf } from '@weasel-js/core';
import { resolveParams } from '@weasel-js/routing';
import { snapMods } from '@weasel-js/core/engine';
import type { GestureReaders } from '@weasel-js/core';
import type { InsertPoint, SnapMods, SnapOutcome } from '@weasel-js/core/engine';
import { landedBounds } from './lands';
import { insertShape } from './shape';
import { frameInputs, insertBehaviorFrame, type InsertFrame, type InsertSession } from './session';

const samePoint = (a: InsertPoint, b: InsertPoint): boolean => a.x === b.x && a.y === b.y;
const plus = (a: InsertPoint, b: InsertPoint): InsertPoint => ({ x: a.x + b.x, y: a.y + b.y });
const minus = (a: InsertPoint, b: InsertPoint): InsertPoint => ({ x: a.x - b.x, y: a.y - b.y });

type FrameSession = Pick<
  InsertSession, 'opts' | 'snap' | 'behaviors' | 'gestureCtx' | 'place' | 'scene' | 'dep' | 'descriptor' | 'plane' | 'planeOf' | 'startShift'
>;

/** Hands the behaviors the proposal of a frame and sets up the context they read. */
function behaviorProposer(session: FrameSession, readers: GestureReaders, raw: Pick<InsertFrame, 'pointer' | 'altHeld' | 'points' | 'carried'>, moveCtx: Pick<InvocationCtx, 'modifiers' | 'screen' | 'roles'>, userRotation: number) {
  const resolved = resolveParams(session.opts?.params);
  const gctx = session.gestureCtx;
  gctx.modifiers = { ...moveCtx.modifiers };
  gctx.pointer = pointerStateOf(raw.pointer, moveCtx);
  gctx.view = readers.view();
  gctx.plane = readers.plane();
  return (start: InsertPoint, current: InsertPoint, landings: InsertFrame['landings'], carried = raw.carried) => {
    // The extent the preview draws and the commit stores, measured where the dep would store it.
    const shape = insertShape(resolved, { shaped: { start, current }, altHeld: raw.altHeld, carried, landings }, raw.points, userRotation, session.place.site);
    const { bounds } = landedBounds(session, shape);
    return { start, current, bounds, pose: bounds };
  };
}

/**
 * Shape the pointer into the drag's endpoints: the end snaps (with the line
 * kind's Shift step as its input subspace, about the snapped start), then each
 * behavior's `onMove` runs, seeing the points the one before it left. A point a
 * snap target holds is not moved by a behavior. When a behavior moves the start,
 * an end no behavior has claimed and no target holds is snapped again about the
 * new start before the next behavior is asked, so each sees a shape that can appear.
 */
function resizeFrame(
  session: FrameSession,
  readers: GestureReaders,
  prev: InsertFrame,
  raw: Pick<InsertFrame, 'pointer' | 'altHeld' | 'points'>,
  moveCtx: Pick<InvocationCtx, 'modifiers' | 'screen' | 'roles'>,
  userRotation: number,
): Omit<InsertFrame, 'pointer' | 'altHeld' | 'points' | 'inputs' | 'carryModifiers' | 'behavior'> {
  const gctx = session.gestureCtx;
  const origin = prev.origin;
  const mods = snapMods(moveCtx);
  const toward = plus(raw.pointer, prev.offset);
  const aimed = session.snap.end(toward, mods);
  let end = aimed;
  let about: InsertPoint | undefined;
  let start = origin;
  let current = aimed.point;
  if (session.behaviors.length > 0) {
    const startHeld = session.snap.startHeld();
    const propose = behaviorProposer(session, readers, { ...raw, carried: prev.carried }, moveCtx, userRotation);
    gctx.current = current;
    let claimed = false;
    for (const b of session.behaviors) {
      const r = b.onMove?.(gctx, propose(start, current, resizeLandings(prev, start, current, end)));
      if (!r) continue;
      if (r.start && !startHeld && !samePoint(r.start, start)) {
        start = r.start;
        // The end the snap placed turns about the start as it now stands.
        if (!claimed && !end.held) {
          about = samePoint(start, origin) ? undefined : start;
          end = about ? session.snap.end(toward, mods, about) : aimed;
          current = end.point;
        }
      }
      if (r.current && !end.held) {
        current = r.current;
        claimed = true;
      }
      gctx.current = current;
    }
  }
  return {
    shaped: { start, current },
    aim: aimed.point,
    offset: prev.offset,
    landings: resizeLandings(prev, start, current, end),
    endQuery: { point: toward, mods, ...(about ? { about } : {}) },
    site: prev.site,
    origin,
    rawStart: prev.rawStart,
    startMods: prev.startMods,
    startLanding: prev.startLanding,
    carried: prev.carried,
  };
}

/**
 * Carry the last accepted frame with the start: the start is moved unsnapped by
 * the pointer's step and snapped where it lands, in the container its site is
 * carried into, and the shape keeps its size about it. Nothing resizes: Alt
 * keeps its state from before the carry, the end is never snapped or claimed (a
 * behavior's `current` answer is ignored), and a behavior's `start` answer moves
 * the whole shape, unless a target holds the start. With no answer the start is
 * where the carry put it, as a resize frame's is. The end's landing stays only
 * while the shape stays put. The offset from the pointer to the end as the snap
 * left it is kept, so resizing resumes from the carried end.
 */
function carryFrame(
  session: FrameSession,
  readers: GestureReaders,
  prev: InsertFrame,
  raw: Pick<InsertFrame, 'pointer' | 'points'>,
  moveCtx: Pick<InvocationCtx, 'modifiers' | 'screen' | 'roles'>,
  userRotation: number,
): Omit<InsertFrame, 'pointer' | 'altHeld' | 'points' | 'inputs' | 'carryModifiers' | 'behavior'> {
  const step = minus(raw.pointer, prev.pointer);
  const site = plus(prev.site, step);
  // The container under the carried site is the one the start snaps in.
  session.place.site = site;
  const rawStart = plus(prev.rawStart, step);
  const startMods = snapMods(moveCtx);
  const origin = placeStart(session, rawStart, startMods);
  const startLanding = session.snap.landingAt(origin);
  session.gestureCtx.start = origin;
  const d = minus(origin, prev.origin);
  const displacement = (start: InsertPoint) => plus(prev.carried, minus(start, prev.shaped.start));
  const size = minus(prev.shaped.current, prev.shaped.start);
  const landings = (start: InsertPoint) => endpointLandings(
    samePoint(start, origin) ? startLanding : undefined,
    samePoint(start, prev.shaped.start) ? prev.landings.end : undefined,
  );
  let start = origin;
  if (session.behaviors.length > 0) {
    const startHeld = session.snap.startHeld();
    const propose = behaviorProposer(session, readers, { ...raw, altHeld: prev.altHeld, carried: prev.carried }, moveCtx, userRotation);
    session.gestureCtx.current = plus(start, size);
    for (const b of session.behaviors) {
      const r = b.onMove?.(session.gestureCtx, propose(start, plus(start, size), landings(start), displacement(start)));
      if (!r?.start || startHeld) continue;
      start = r.start;
      session.gestureCtx.current = plus(start, size);
    }
  }
  const current = plus(start, size);
  const aim = plus(prev.aim, d);
  return {
    shaped: { start, current },
    aim,
    offset: minus(aim, raw.pointer),
    landings: landings(start),
    site,
    origin,
    rawStart,
    startMods,
    startLanding,
    carried: displacement(start),
  };
}

/** Snap the start, unsnapped at `rawStart`, where it lands, and turn the end about it: a snap target holds it where it
 *  put it, and otherwise it keeps the shift the behaviors' `onStart` gave it. The start it stands at. */
export function placeStart(session: Pick<InsertSession, 'snap' | 'startShift'>, rawStart: InsertPoint, mods: SnapMods): InsertPoint {
  const landed = session.snap.start(rawStart, mods);
  const origin = landed.held ? landed.point : plus(landed.point, session.startShift);
  session.snap.anchor(origin);
  return origin;
}

function endpointLandings(start: unknown, end: unknown): InsertFrame['landings'] {
  return { ...(start !== undefined ? { start } : {}), ...(end !== undefined ? { end } : {}) };
}

function resizeLandings(prev: InsertFrame, start: InsertPoint, current: InsertPoint, end: SnapOutcome): InsertFrame['landings'] {
  return endpointLandings(
    samePoint(start, prev.origin) ? prev.startLanding : undefined,
    samePoint(current, end.point) ? end.landing : undefined,
  );
}

/** A frame's landing for an end at `p` (`insertShape`'s `landingAt`). */
export function frameLandingAt(frame: Pick<InsertFrame, 'shaped' | 'landings'>): (p: InsertPoint) => unknown {
  return (p) => (samePoint(p, frame.shaped.start) ? frame.landings.start : samePoint(p, frame.shaped.current) ? frame.landings.end : undefined);
}

/** Whether this event keeps the last frame in carry mode. */
export function carriesFrame(prev: InsertFrame, ctx: InvocationCtx, repositioning: boolean): boolean {
  if (repositioning) return true;
  const before = prev.carryModifiers;
  if (!before || !samePoint(prev.pointer, ctx.world)) return false;
  const after = ctx.modifiers;
  const mods = snapMods(ctx);
  return before.alt === after.alt && before.ctrl === after.ctrl && before.meta === after.meta && before.shift === after.shift
    && prev.startMods.suspend === mods.suspend && prev.startMods.constrain === mods.constrain;
}

/** One pump event's pointer, modifiers, and trail, and the frame they shape
 *  from `prev`. Each behavior's `onMove` runs once per call. While the shape is
 *  being repositioned the frame is `prev` carried, so nothing resizes. Moves the
 *  session's site, start and snap with it; a caller that drops the frame puts
 *  them back ({@link restoreFrame}). */
export function nextFrame(
  session: FrameSession,
  readers: GestureReaders,
  prev: InsertFrame,
  moveCtx: InvocationCtx,
  carrying: boolean,
  userRotation: number,
): InsertFrame {
  const pointer = { x: moveCtx.world.x, y: moveCtx.world.y };
  // The dispatcher mutates its own per-gesture trail in place but attaches the array reference to each
  // InvocationCtx.drag: keep the latest reference in case it swaps it.
  const points = moveCtx.drag?.points ? moveCtx.drag.points : prev.points;
  // Alt flips the origin mode on the next move tick; a carry keeps the mode it had.
  const altHeld = carrying ? prev.altHeld : moveCtx.modifiers.alt;
  const shaped = carrying
    ? carryFrame(session, readers, prev, { pointer, points }, moveCtx, userRotation)
    : resizeFrame(session, readers, prev, { pointer, altHeld, points }, moveCtx, userRotation);
  return {
    pointer, points, altHeld, ...shaped, inputs: frameInputs(session, userRotation),
    behavior: insertBehaviorFrame(session.gestureCtx),
    ...(carrying ? { carryModifiers: { ...moveCtx.modifiers } } : {}),
  };
}

/** Restore the accepted context and snap query after a move is refused or throws. */
export function restoreFrame(session: Pick<InsertSession, 'place' | 'gestureCtx' | 'snap' | 'startShift'>, frame: InsertFrame, movedStart: boolean): void {
  session.place.site = frame.site;
  Object.assign(session.gestureCtx, frame.behavior);
  const end = frame.endQuery;
  if (movedStart || !end) placeStart(session, frame.rawStart, frame.startMods);
  if (end) session.snap.end(end.point, end.mods, end.about);
}
