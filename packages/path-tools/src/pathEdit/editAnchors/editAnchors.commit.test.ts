import { describe, it, expect } from 'vitest';
import type { AffordanceHit, InvocationCtx } from '@weasel-js/routing';
import type { EditAnchorsDep } from '@weasel-js/core';
import { createEditAnchorsDepForTests as makeDep, stubDepsForTests as stubDeps } from '@weasel-js/core/test-seams';
import { PATH_L, PATH_M, PATH_Z, pathToAnchors, translatePath, type PolygonPath } from '@weasel-js/geom';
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
