import { describe, it, expect } from 'vitest';
import type { AffordanceHit, InvocationCtx } from '@weasel-js/routing';
import type { EditAnchorsDep } from '@weasel-js/core';
import { createEditAnchorsDepForTests as makeDep, stubDepsForTests as stubDeps } from '@weasel-js/core/test-seams';
import { PATH_C, PATH_L, PATH_M, PATH_Z, pathToAnchors, translatePath, type PolygonPath } from '@weasel-js/geom';
import { editAnchorsAction } from './editAnchors';

const triangle = (): PolygonPath => ({
  kind: 'polygon',
  commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_Z]),
  coords: new Float32Array([0, 0, 10, 0, 5, 10]),
  fillRule: 'nonzero',
});

function drag(dep: EditAnchorsDep, extra: Record<string, unknown> = {}, shift = false) {
  const invoker = editAnchorsAction.invoker;
  if (invoker?.timing !== 'ongoing') throw new Error('ongoing');
  const affordance: AffordanceHit = { kind: 'anchor:0', targetIds: ['node-a'] };
  const ctx: InvocationCtx = {
    world: { x: 0, y: 0 },
    screen: { x: 0, y: 0 },
    modifiers: { alt: false, ctrl: false, meta: false, shift },
    deps: stubDeps({ operands: ['node-a'], editAnchors: dep, ...extra }),
    drag: { start: { x: 0, y: 0 }, current: { x: 0, y: 0 }, delta: { x: 0, y: 0 }, affordance },
  };
  const handle = invoker.start(ctx, undefined);
  let last = ctx;
  const to = (x: number, y: number) => handle.onMove!(last = { ...ctx, world: { x, y } });
  // A release carries the pointer: where the last move left it, unless given.
  const end = (at?: { x: number; y: number }) => handle.onEnd!(at ? { ...ctx, world: at } : last, 'commit');
  return { to, end };
}

describe('editAnchors commit', () => {
  it('commits nothing for a drag released where it was pressed', () => {
    const path = triangle();
    const applied: unknown[] = [];
    const dep = makeDep({ getStorageKind: () => 'pose', getNodeShape: () => null, getEditablePath: () => path, applyEdit: (...a) => { applied.push(a); } });
    const d = drag(dep);
    d.to(40, 40);
    d.to(0, 0);
    d.end();
    expect(applied).toEqual([]);
  });

  it('commits the frame it made, not the frame the dep finished from it', () => {
    const path = triangle();
    let committed: PolygonPath | null = null;
    const dep = makeDep({
      getStorageKind: () => 'pose', getNodeShape: () => null, getEditablePath: () => path,
      // Not idempotent: finishing twice moves the path twice.
      finishEdit: (_id, p) => ({ path: translatePath(p as PolygonPath, 1, 0), others: [] }),
      applyEdit: (_id, p) => { committed = p as PolygonPath; },
    });
    const d = drag(dep);
    d.to(20, 20);
    d.end();
    expect(pathToAnchors(committed!).anchors[0][0]).toMatchObject({ x: 20, y: 20 });
  });

  it('takes a release past the last move as a frame of its own', () => {
    const path = triangle();
    let committed: PolygonPath | null = null;
    const dep = makeDep({ getStorageKind: () => 'pose', getNodeShape: () => null, getEditablePath: () => path, applyEdit: (_id, p) => { committed = p as PolygonPath; } });
    const d = drag(dep);
    d.to(10, 10);
    d.end({ x: 30, y: 5 });
    expect(pathToAnchors(committed!).anchors[0][0]).toMatchObject({ x: 30, y: 5 });
  });

  it('moves a point grabbed off center by the pointer\'s displacement, not to the pointer', () => {
    const grab = (kind: string, path: PolygonPath, press: { x: number; y: number }, to: { x: number; y: number }) => {
      let committed: PolygonPath | null = null;
      const dep = makeDep({ getStorageKind: () => 'pose', getNodeShape: () => null, getEditablePath: () => path, applyEdit: (_id, p) => { committed = p as PolygonPath; } });
      const invoker = editAnchorsAction.invoker;
      if (invoker?.timing !== 'ongoing') throw new Error('ongoing');
      const ctx: InvocationCtx = {
        world: press, screen: press,
        modifiers: { alt: false, ctrl: false, meta: false, shift: false },
        deps: stubDeps({ operands: ['node-a'], editAnchors: dep }),
        drag: { start: press, current: press, delta: { x: 0, y: 0 }, affordance: { kind, targetIds: ['node-a'] } },
      };
      const handle = invoker.start(ctx, undefined);
      const moved = { ...ctx, world: to };
      handle.onMove!(moved);
      handle.onEnd!(moved, 'commit');
      return pathToAnchors(committed!).anchors[0][0];
    };
    // Pressed four units right of the anchor, then dragged straight down.
    expect(grab('anchor:0', triangle(), { x: 4, y: 0 }, { x: 4, y: 10 })).toMatchObject({ x: 0, y: 10 });
    const curve: PolygonPath = {
      kind: 'polygon', commands: new Uint8Array([PATH_M, PATH_C, PATH_Z]),
      coords: new Float32Array([0, 0, 10, 0, 20, 10, 20, 20]), fillRule: 'nonzero',
    };
    // Pressed two units above the handle at (10, 0), then dragged right.
    expect(grab('controlOut:0', curve, { x: 10, y: -2 }, { x: 15, y: -2 }).outHandle).toEqual({ x: 15, y: 0 });
  });

  it('declines a press made on another path, or on this one before it changed', () => {
    const pressed = triangle();
    const startOn = (editingId: string, now: PolygonPath, payload: Record<string, unknown>) => {
      const dep = makeDep({ editingId, getStorageKind: () => 'pose', getNodeShape: () => null, getEditablePath: () => now, applyEdit: () => {} });
      const invoker = editAnchorsAction.invoker;
      if (invoker?.timing !== 'ongoing') throw new Error('ongoing');
      const at = { x: 10, y: 0 };
      return invoker.start({
        world: at, screen: at,
        modifiers: { alt: false, ctrl: false, meta: false, shift: false },
        deps: stubDeps({ operands: ['node-a'], editAnchors: dep }),
        drag: { start: at, current: at, delta: { x: 0, y: 0 }, affordance: { kind: 'anchor:1', targetIds: [String(payload.targetId)], payload } },
      }, undefined);
    };
    const press = { targetId: 'a', anchorIndex: 1, part: 'anchor', pressedPath: pressed };
    expect(startOn('a', pressed, press)).not.toEqual({});
    // The open path switched to another between the press and the threshold.
    expect(startOn('b', pressed, press)).toEqual({});
    // An anchor inserted ahead of the pressed one, or an undo, renumbers the path.
    const inserted: PolygonPath = { ...pressed, commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]), coords: new Float32Array([0, 0, 5, 0, 10, 0, 5, 10]) };
    expect(startOn('a', inserted, press)).toEqual({});
    // A hit with no pressed path keeps the index check alone.
    expect(startOn('a', inserted, { targetId: 'a', anchorIndex: 1, part: 'anchor' })).not.toEqual({});
  });

  it('writes nothing once something else changes the path mid-drag, by an outside write or an undo', () => {
    for (const change of ['write', 'undo'] as const) {
      const pressed = triangle();
      let doc = pressed;
      const applied: unknown[] = [];
      const dep = makeDep({ getStorageKind: () => 'pose', getNodeShape: () => null, getEditablePath: () => doc, applyEdit: (...a) => { applied.push(a); } });
      dep.setSelectedAnchors([2]);
      const d = drag(dep);
      d.to(10, 10);
      // An inspector writes the path, or an undo puts back an earlier one.
      doc = change === 'write' ? translatePath(pressed, 3, 0) as PolygonPath : { ...pressed, coords: new Float32Array([0, 0, 10, 0, 5, 20]) };
      d.to(20, 20);
      d.end();
      expect(applied).toEqual([]);
    }
  });

  it('begins no snap session for a Shift-press that drags nothing', () => {
    const path = triangle();
    let begun = 0;
    const snap = { begin: () => { begun++; return { at: (p: unknown) => ({ point: p }), end: () => {} }; } };
    const dep = makeDep({
      getStorageKind: () => 'pose', getNodeShape: () => null, getEditablePath: () => path, applyEdit: () => {},
      selectedAnchors: new Set([0]),
    });
    const d = drag(dep, { snap }, true);
    d.to(20, 20);
    d.end();
    expect(begun).toBe(0);
  });
});
