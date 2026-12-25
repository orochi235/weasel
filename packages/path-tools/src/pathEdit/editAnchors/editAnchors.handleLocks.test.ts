import { describe, expect, it } from 'vitest';
import type { AffordanceHit, InvocationCtx, OngoingHandle, OngoingOverlay } from '@weasel-js/routing';
import { overlaysOf } from '@weasel-js/routing';
import { PATH_C, PATH_M, PATH_Z, pathToAnchors, type PolygonPath } from '@weasel-js/geom';
import type { EditAnchorsDep, EditAnchorsParams, HandleLocks } from '@weasel-js/core';
import { createEditAnchorsDepForTests as makeEditAnchorsDep, stubDepsForTests as stubDeps } from '@weasel-js/core/test-seams';
import { editAnchorsAction } from './editAnchors';

const NO_MODS = { alt: false, ctrl: false, meta: false, shift: false };

function pointsOf(guide: OngoingOverlay | null | undefined) {
  if (guide?.kind !== 'polyline') throw new Error('expected a polyline guide');
  return guide.points;
}

/** Anchor 0 at (0,0) with its out handle at (10,0); anchor 1 at (20,20). */
const curve = (): PolygonPath => ({
  kind: 'polygon',
  commands: new Uint8Array([PATH_M, PATH_C, PATH_Z]),
  coords: new Float32Array([0, 0, 10, 0, 20, 10, 20, 20]),
  fillRule: 'nonzero',
});

/** Anchor 1 at (0,0), smooth, its in handle at (-20,0) and its out handle at (10,0); ends at (-40,0) and (40,0). */
const smoothUnequal = (): PolygonPath => ({
  kind: 'polygon',
  commands: new Uint8Array([PATH_M, PATH_C, PATH_C]),
  coords: new Float32Array([-40, 0, -30, 5, -20, 0, 0, 0, 10, 0, 30, 5, 40, 0]),
  fillRule: 'nonzero',
});

function start(
  params?: EditAnchorsParams,
  handleLocks?: HandleLocks,
  press: { path: () => PolygonPath; at: { x: number; y: number }; kind: string } = { path: curve, at: { x: 10, y: 0 }, kind: 'controlOut:0' },
) {
  const committed: { path: PolygonPath | null } = { path: null };
  const dep: EditAnchorsDep = makeEditAnchorsDep({
    getStorageKind: () => 'pose',
    getNodeShape: () => null,
    getEditablePath: press.path,
    applyEdit: (_id, p) => { committed.path = p as PolygonPath; },
    ...(handleLocks ? { handleLocks } : {}),
  });
  const at = press.at;
  const affordance: AffordanceHit = { kind: press.kind, targetIds: ['node-a'] };
  const ctx: InvocationCtx = {
    world: at,
    screen: at,
    modifiers: NO_MODS,
    deps: stubDeps({ selection: ['node-a'], editAnchors: dep }),
    drag: { start: at, current: at, delta: { x: 0, y: 0 }, affordance },
  };
  const invoker = editAnchorsAction.invoker;
  if (invoker?.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle: OngoingHandle = invoker.start(ctx, params ? { params } : undefined);
  // The release carries the pointer and keys the last move left.
  let last = ctx;
  const move = (world: { x: number; y: number }, modifiers = NO_MODS, roles?: Record<string, boolean>) =>
    handle.onMove!(last = { ...ctx, world, modifiers, ...(roles ? { roles } : {}) });
  const out = () => {
    handle.onEnd!(last, 'commit');
    return committed.path ? pathToAnchors(committed.path).anchors[0]![0]!.outHandle! : { x: 10, y: 0 };
  };
  const end = () => {
    handle.onEnd!(last, 'commit');
    return committed.path;
  };
  return { handle, move, out, end };
}

describe('editAnchors handle locks', () => {
  it('holds the length while Mod is down, and draws the circle it keeps to', () => {
    const drag = start();
    drag.move({ x: 0, y: 50 }, { ...NO_MODS, meta: true });
    const guide = overlaysOf(drag.handle)[0];
    expect(guide).toMatchObject({ kind: 'polyline', role: 'lock' });
    // A circle of radius 10 round the anchor.
    for (const p of pointsOf(guide)) {
      expect(Math.hypot(p.x, p.y)).toBeCloseTo(10, 4);
    }
    const h = drag.out();
    expect(h.x).toBeCloseTo(0, 4);
    expect(h.y).toBeCloseTo(10, 4);
  });

  it('takes Ctrl as Mod too', () => {
    const drag = start();
    drag.move({ x: 0, y: -40 }, { ...NO_MODS, ctrl: true });
    const h = drag.out();
    expect(h.x).toBeCloseTo(0, 4);
    expect(h.y).toBeCloseTo(-10, 4);
  });

  it('holds the angle while Shift is down, and draws the line it keeps to', () => {
    const drag = start();
    drag.move({ x: 30, y: 12 }, { ...NO_MODS, shift: true });
    const guide = overlaysOf(drag.handle)[0];
    expect(guide).toMatchObject({ kind: 'polyline', role: 'lock' });
    expect(pointsOf(guide).every((p) => Math.abs(p.y) < 1e-9)).toBe(true);
    expect(drag.out()).toEqual({ x: 30, y: 0 });
  });

  it('marks only the ray the angle lock lets the handle reach', () => {
    const drag = start();
    drag.move({ x: -10, y: 0 }, { ...NO_MODS, shift: true });
    const points = pointsOf(overlaysOf(drag.handle)[0]);
    expect(points[0]).toEqual({ x: 0, y: 0 });
    expect(points.every((p) => p.x >= 0)).toBe(true);
  });

  it('freezes the handle with both modifiers down', () => {
    const drag = start();
    drag.move({ x: -25, y: 40 }, { ...NO_MODS, shift: true, meta: true });
    expect(overlaysOf(drag.handle)[0]).toMatchObject({ role: 'lock' });
    expect(drag.out()).toEqual({ x: 10, y: 0 });
  });

  it('leaves the opposite handle of a smooth anchor alone while both locks freeze the handle', () => {
    const both = { ...NO_MODS, shift: true, meta: true };
    const pressed = { path: smoothUnequal, at: { x: 10, y: 0 }, kind: 'controlOut:1' };
    const frozen = start(undefined, undefined, pressed);
    frozen.move({ x: 25, y: 30 }, both);
    expect(frozen.end()).toBeNull();
    // Frozen after moving freely: back to the press, its opposite as it was, so nothing commits.
    const later = start(undefined, undefined, pressed);
    later.move({ x: 10, y: 10 });
    later.move({ x: 25, y: 30 }, both);
    const shown = pathToAnchors(later.handle.previewPose!('node-a') as PolygonPath).anchors[0]![1]!;
    expect(shown.inHandle).toEqual({ x: -20, y: 0 });
    expect(shown.outHandle).toEqual({ x: 10, y: 0 });
    expect(later.end()).toBeNull();
  });

  it('draws nothing with no lock held', () => {
    const drag = start();
    drag.move({ x: 20, y: 19 });
    expect(overlaysOf(drag.handle)).toEqual([]);
    expect(drag.out()).toEqual({ x: 20, y: 19 });
  });

  it('holds the lock the handleLock param names, without a modifier', () => {
    const drag = start({ handleLock: 'angle' });
    drag.move({ x: 30, y: 12 });
    expect(drag.out()).toEqual({ x: 30, y: 0 });
  });

  it('holds the locks the editAnchors dep holds, over the param', () => {
    const drag = start({ handleLock: 'angle' }, { angle: false, length: true });
    drag.move({ x: 0, y: 50 });
    const h = drag.out();
    expect(h.x).toBeCloseTo(0, 4);
    expect(h.y).toBeCloseTo(10, 4);
  });

  it('declares its locks as modifier roles a tuning can rebind', () => {
    expect(Object.keys(editAnchorsAction.modifierRoles ?? {})).toEqual(
      expect.arrayContaining(['handle.holdAngle', 'handle.holdLength', 'mirror.break', 'selection.add']),
    );
  });

  it('reads the roles the dispatcher resolved over the raw modifiers', () => {
    // Length moved to Alt: Cmd no longer holds it, Alt does.
    const roles = (length: boolean) => ({ 'handle.holdAngle': false, 'handle.holdLength': length, 'mirror.break': false, 'selection.add': false });
    const free = start();
    free.move({ x: 0, y: 50 }, { ...NO_MODS, meta: true }, roles(false));
    expect(free.out()).toEqual({ x: 0, y: 50 });
    const held = start();
    held.move({ x: 0, y: 50 }, { ...NO_MODS, alt: true }, roles(true));
    const h = held.out();
    expect(h.x).toBeCloseTo(0, 4);
    expect(h.y).toBeCloseTo(10, 4);
  });
});
