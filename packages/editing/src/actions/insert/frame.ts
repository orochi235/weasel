import type { InvocationCtx } from '@weasel-js/routing';
import { pointerStateOf } from '@weasel-js/core';
import { resolveParams } from '@weasel-js/routing';
import { snapMods } from '@weasel-js/core/engine';
import { landedBounds } from './lands';
import type { GestureReaders } from '@weasel-js/core';
import type { InsertPoint } from '@weasel-js/core/engine';
import type { InsertLiveGesture } from './live';
import { insertShape } from './shape';
import { type InsertFrame, type InsertReach, type InsertSession } from './session';

const samePoint = (a: InsertPoint, b: InsertPoint): boolean => a.x === b.x && a.y === b.y;
const offset = (from: InsertPoint, to: InsertPoint): InsertPoint => ({ x: to.x - from.x, y: to.y - from.y });

/**
 * Shape the raw pointer into the drag's endpoints: the snap session (with
 * the line kind's Shift step as its input subspace, about the snapped
 * start), then each behavior's `onMove`, each seeing the points the one
 * before it returned. A point a snap target holds is not moved by a
 * behavior. When a behavior moves the start, an end no behavior has claimed
 * and no target holds is snapped again about the new start before the next
 * behavior is asked, so each is handed a shape that can appear.
 */
function shapeEndpoints(
  session: Pick<InsertSession, 'opts' | 'snap' | 'behaviors' | 'gestureCtx' | 'place' | 'scene' | 'dep' | 'descriptor' | 'plane'>,
  readers: GestureReaders,
  raw: Pick<InsertFrame, 'pointer' | 'altHeld' | 'points'>,
  moveCtx: Pick<InvocationCtx, 'modifiers' | 'screen' | 'roles'>,
  userRotation: number,
  /** The reach a carry keeps, in place of snapping the end to the pointer. */
  kept: InsertReach | null,
): Pick<InsertFrame, 'shaped' | 'reach'> {
  const gctx = session.gestureCtx;
  const origin = gctx.start;
  let start = origin;
  const endAbout = (about: InsertPoint): { point: InsertPoint; held: boolean } => {
    if (!kept) return session.snap.end(raw.pointer, snapMods(moveCtx), about);
    const by = samePoint(about, origin) ? kept.proposed : kept.turned;
    return { point: { x: origin.x + by.x, y: origin.y + by.y }, held: false };
  };
  const end = endAbout(origin);
  let turned = end.point;
  let current = end.point;

  if (session.behaviors.length > 0) {
    const resolved = resolveParams(session.opts?.params);
    const startHeld = session.snap.startHeld();
    gctx.modifiers = { ...moveCtx.modifiers };
    gctx.pointer = pointerStateOf(raw.pointer, moveCtx);
    gctx.view = readers.view();
    gctx.plane = readers.plane();
    gctx.current = current;
    let shapedEnd = false;
    for (const b of session.behaviors) {
      // The extent the preview draws and the commit stores, which a radial shape's drag box is not.
      // Measured where the dep would store it, so a behavior lining something up sees the box the commit makes.
      const shape = insertShape(resolved, { shaped: { start, current }, altHeld: raw.altHeld }, raw.points, userRotation, undefined, session.place.site);
      const { bounds } = landedBounds(session, shape);
      const r = b.onMove?.(gctx, { start, current, bounds, pose: bounds });
      if (!r) continue;
      if (r.start && !startHeld && !samePoint(r.start, start)) {
        start = r.start;
        // The end the snap placed turns about the start as it now stands; one a target holds stays put.
        if (!shapedEnd && !end.held) current = turned = samePoint(start, origin) ? end.point : endAbout(start).point;
      }
      if (r.current && !end.held) {
        current = r.current;
        shapedEnd = true;
      }
      gctx.current = current;
    }
  }
  return {
    shaped: { start, current },
    reach: kept ?? { proposed: offset(origin, end.point), turned: offset(origin, turned) },
  };
}

/** Move the drag's start point by the pointer's step from `from` to `to`, so
 *  the shape travels with the pointer instead of resizing. The start is
 *  carried unsnapped and snapped where it lands, in the container its site
 *  is carried into. */
export function carryStart(
  session: Pick<InsertSession, 'snap' | 'gestureCtx' | 'place' | 'startShift'>,
  from: InsertPoint,
  to: InsertPoint,
  moveCtx: Pick<InvocationCtx, 'modifiers' | 'roles'>,
): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // The site travels with the shape, and the container under it is the one the start snaps in.
  const { place } = session;
  place.site = { x: place.site.x + dx, y: place.site.y + dy };
  const landed = session.snap.carry(dx, dy, snapMods(moveCtx));
  // A snap target holds the start where it put it; otherwise the start keeps the behaviors' shaping.
  const shift = landed.held ? { x: 0, y: 0 } : session.startShift;
  const origin = { x: landed.point.x + shift.x, y: landed.point.y + shift.y };
  session.gestureCtx.start = origin;
  session.snap.anchor(origin);
}

/** One pump event's pointer, modifiers, and trail, and the endpoints they
 *  shape to. Each behavior's `onMove` runs once per call. While the shape is
 *  being repositioned the end keeps the reach `prev` had, so nothing resizes. */
export function nextFrame(
  session: InsertSession,
  readers: GestureReaders,
  prev: Pick<InsertFrame, 'points' | 'reach'>,
  moveCtx: InvocationCtx,
  live: Pick<InsertLiveGesture, 'userRotation' | 'repositioning'>,
): InsertFrame {
  const raw = {
    pointer: { x: moveCtx.world.x, y: moveCtx.world.y },
    // Each pointermove carries fresh modifier state from the dispatcher;
    // releasing / pressing a key mid-drag takes effect on the next move tick
    // (true modifier-only events don't fire without a cursor change).
    altHeld: moveCtx.modifiers.alt,
    // The dispatcher mutates its own per-gesture trail in place but
    // attaches the array reference to each InvocationCtx.drag — keep
    // the latest reference in case the dispatcher swaps it.
    points: moveCtx.drag?.points ? moveCtx.drag.points : prev.points,
  };
  const kept = live.repositioning ? prev.reach : null;
  return { ...raw, ...shapeEndpoints(session, readers, raw, moveCtx, live.userRotation, kept) };
}
