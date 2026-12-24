import { describe, expect, it } from 'vitest';
import type { ActionDeps, AffordanceHit, ImmediateInvoker, InvocationCtx } from '@weasel-js/routing';
import { cornerAt, cornerFrames, cornerSpecAt, pathFromD, polygonFromPoints, resolveCorners, withCorner, type PolygonPath } from '@weasel-js/geom';
import type { EditAnchorsDep } from '@weasel-js/core';
import { createEditAnchorsDepForTests as makeEditAnchorsDep } from '@weasel-js/core/test-seams';
import { editFilletAction } from './editFillet';
import { cycleFilletAction, DEFAULT_FILLET_TRIM_SHARE, setFilletsAction } from './filletCommands';

const stubDeps = (deps: Record<string, unknown>) => deps as ActionDeps;

const square = (): PolygonPath =>
  polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]);

function dragCtx(dep: EditAnchorsDep, kind: string, world: { x: number; y: number }): InvocationCtx {
  const affordance: AffordanceHit = { kind, targetIds: ['node-a'] };
  return {
    world,
    screen: world,
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: stubDeps({ selection: ['node-a'], editAnchors: dep }),
    drag: { start: world, current: world, delta: { x: 0, y: 0 }, affordance },
  };
}

function editing(path: PolygonPath, selected: number[] = []) {
  const edits: PolygonPath[] = [];
  const dep = makeEditAnchorsDep({
    getEditablePath: () => path,
    applyEdit: (_id, p) => { edits.push(p as PolygonPath); },
  });
  dep.setSelectedAnchors(selected);
  return { dep, edits };
}

function start(dep: EditAnchorsDep, kind: string, at: { x: number; y: number }) {
  const invoker = editFilletAction.invoker;
  if (invoker?.timing !== 'ongoing') throw new Error('expected ongoing');
  const ctx = dragCtx(dep, kind, at);
  return { handle: invoker.start(ctx, undefined), ctx };
}

describe('editFilletAction', () => {
  it('matches only corner-widget affordances', () => {
    const [{ spec: binding }] = editFilletAction.defaultBinding as unknown as [{ spec: { target: { kindOf: (h: unknown) => boolean } } }];
    expect(binding.target.kindOf({ kind: 'fillet:2' })).toBe(true);
    expect(binding.target.kindOf({ kind: 'anchor:2' })).toBe(false);
  });

  it('turns a drag along the bisector into a round radius, committed once', () => {
    const { dep, edits } = editing(square());
    // Anchor 1 is (100, 0); its bisector points to (-1, 1) / sqrt 2.
    const { handle, ctx } = start(dep, 'fillet:1', { x: 90, y: 10 });
    const s = Math.SQRT1_2 * 10;
    handle.onMove!({ ...ctx, world: { x: 90 - s, y: 10 + s } });
    expect(handle.previewIds!()).toEqual(['node-a']);
    handle.onMove!({ ...ctx, world: { x: 90 - 2 * s, y: 10 + 2 * s } });
    expect(edits).toHaveLength(0);
    handle.onEnd!({ ...ctx, world: { x: 90 - 2 * s, y: 10 + 2 * s } }, 'commit');
    expect(edits).toHaveLength(1);
    const corner = cornerAt(edits[0], 1)!;
    expect(corner.shape).toBe('round');
    // 20 along the bisector of a right angle cuts 20 / cos 45° along each edge.
    expect(corner.radius).toBeCloseTo(20 / Math.SQRT1_2, 4);
  });

  it('clamps the radius to the room the edges leave', () => {
    const { dep, edits } = editing(square());
    const { handle, ctx } = start(dep, 'fillet:1', { x: 90, y: 10 });
    handle.onMove!({ ...ctx, world: { x: -500, y: 600 } });
    handle.onEnd!({ ...ctx, world: { x: -500, y: 600 } }, 'commit');
    expect(cornerAt(edits[0], 1)!.radius).toBeCloseTo(100, 4);
  });

  it('shares an edge two selected corners both cut, so each stores the radius drawn', () => {
    const { dep, edits } = editing(square(), [1, 2]);
    const { handle, ctx } = start(dep, 'fillet:1', { x: 90, y: 10 });
    handle.onMove!({ ...ctx, world: { x: -500, y: 600 } });
    handle.onEnd!({ ...ctx, world: { x: -500, y: 600 } }, 'commit');
    expect(cornerAt(edits[0], 1)!.radius).toBeCloseTo(50, 4);
    expect(cornerAt(edits[0], 2)!.radius).toBeCloseTo(50, 4);
  });

  it('gives every selected corner the radius when a selected widget is pressed', () => {
    const { dep, edits } = editing(square(), [1, 2]);
    const { handle, ctx } = start(dep, 'fillet:1', { x: 90, y: 10 });
    handle.onMove!({ ...ctx, world: { x: 80, y: 20 } });
    handle.onEnd!({ ...ctx, world: { x: 80, y: 20 } }, 'commit');
    expect(cornerAt(edits[0], 1)!.radius).toBeCloseTo(cornerAt(edits[0], 2)!.radius, 6);
    expect(cornerAt(edits[0], 0)).toBeNull();
  });

  it('sets the other selected corners too when the pressed one is selected by the end of a line closing onto it', () => {
    const { dep, edits } = editing(pathFromD('M 0 0 L 100 0 L 100 100 L 0 100 L 0 0 Z') as PolygonPath, [4, 2]);
    const { handle, ctx } = start(dep, 'fillet:0', { x: 10, y: 10 });
    handle.onEnd!({ ...ctx, world: { x: 20, y: 20 } }, 'commit');
    expect(trims(edits[0])).toEqual([20, 0, 20, 0]);
  });

  it('replays the drag giving a sharp corner the shape its params name, and a shaped corner keeps its own', () => {
    const { dep, edits } = editing(withCorner(square(), 2, { shape: 'scoop', radius: 5 }), [1, 2]);
    const { handle, ctx } = start(dep, 'fillet:1', { x: 90, y: 10 });
    handle.onMove!({ ...ctx, world: { x: 80, y: 20 } });
    handle.onEnd!({ ...ctx, world: { x: 80, y: 20 } }, 'commit');
    handle.replay!({ shape: 'bevel' });
    expect(edits).toHaveLength(2);
    expect(cornerAt(edits[1], 1)!.shape).toBe('bevel');
    expect(cornerAt(edits[1], 1)!.radius).toBeCloseTo(cornerAt(edits[0], 1)!.radius, 6);
    expect(cornerAt(edits[1], 2)!.shape).toBe('scoop');
  });

  it('commits the radius at the release point, past the last move', () => {
    const { dep, edits } = editing(square());
    const { handle, ctx } = start(dep, 'fillet:1', { x: 90, y: 10 });
    const s = Math.SQRT1_2 * 10;
    handle.onMove!({ ...ctx, world: { x: 90 - s, y: 10 + s } });
    handle.onEnd!({ ...ctx, world: { x: 90 - 2 * s, y: 10 + 2 * s } }, 'commit');
    expect(cornerAt(edits[0], 1)!.radius).toBeCloseTo(20 / Math.SQRT1_2, 4);
  });

  it('commits nothing when the drag leaves every corner as it was', () => {
    const capped = editing(withCorner(square(), 1, { shape: 'round', radius: 100 }));
    const past = start(capped.dep, 'fillet:1', { x: 90, y: 10 });
    past.handle.onMove!({ ...past.ctx, world: { x: -500, y: 600 } });
    past.handle.onEnd!({ ...past.ctx, world: { x: -500, y: 600 } }, 'commit');
    expect(capped.edits).toHaveLength(0);
    const bare = editing(square());
    const sharp = start(bare.dep, 'fillet:1', { x: 90, y: 10 });
    sharp.handle.onMove!({ ...sharp.ctx, world: { x: 200, y: -100 } });
    sharp.handle.onEnd!({ ...sharp.ctx, world: { x: 200, y: -100 } }, 'commit');
    expect(bare.edits).toHaveLength(0);
  });

  it('draws the radius asked of one of two crowded corners, and leaves the other as drawn', () => {
    const { dep, edits } = editing(crowded(80, 80));
    const { handle, ctx } = start(dep, 'fillet:0', { x: 30, y: 30 });
    // 10 back along the edges, from the 50 drawn.
    handle.onMove!({ ...ctx, world: { x: 25, y: 25 } });
    handle.onEnd!({ ...ctx, world: { x: 25, y: 25 } }, 'commit');
    expect(trims(edits[0])).toEqual([40, 50, 0, 0]);
  });

  it('commits nothing on cancel', () => {
    const { dep, edits } = editing(square());
    const { handle, ctx } = start(dep, 'fillet:1', { x: 90, y: 10 });
    handle.onMove!({ ...ctx, world: { x: 80, y: 20 } });
    handle.onEnd!(ctx, 'cancel');
    expect(edits).toHaveLength(0);
  });
});

/** A 100-unit square with a round radius stored on each corner in turn. */
const crowded = (...radii: number[]): PolygonPath =>
  radii.reduce((p, radius, i) => withCorner(p, i, { shape: 'round', radius }), square());

/** How far each corner of `path` cuts, as drawn. */
const trims = (path: PolygonPath): number[] => cornerFrames(path).map((f) => Math.round(f.trim * 1e6) / 1e6);

describe('cycleFilletAction', () => {
  const run = (dep: EditAnchorsDep) =>
    (cycleFilletAction.invoker as ImmediateInvoker).run(stubDeps({ editAnchors: dep }), undefined);

  it('steps the selected corners to the next keyword and keeps their radius', () => {
    const path = withCorner(square(), 1, { shape: 'round', radius: 10 });
    const { dep, edits } = editing(path, [1]);
    run(dep);
    const spec = cornerSpecAt(edits[0], 1)!;
    expect(spec.shape).toBe('bevel');
    expect(spec.radius).toBeCloseTo(10, 9);
  });

  it('gives a bare corner the keyword after round and a radius that shows it', () => {
    const { dep, edits } = editing(square(), [3]);
    run(dep);
    expect(cornerSpecAt(edits[0], 3)?.shape).toBe('bevel');
    expect(cornerSpecAt(edits[0], 3)?.radius).toBeCloseTo(DEFAULT_FILLET_TRIM_SHARE * 100, 6);
    expect(resolveCorners(edits[0]).coords.length).toBeGreaterThan(square().coords.length);
  });

  it('cuts the share of a bare corner\'s room its params name', () => {
    const { dep, edits } = editing(square(), [3]);
    (cycleFilletAction.invoker as ImmediateInvoker).run(stubDeps({ editAnchors: dep }), { share: 0.5 });
    expect(cornerSpecAt(edits[0], 3)?.radius).toBeCloseTo(50, 6);
  });

  it('cuts a sharp corner selected beside a cut one, the two sharing their edge', () => {
    const { dep, edits } = editing(withCorner(square(), 1, { shape: 'round', radius: 100 }), [1, 2]);
    run(dep);
    expect(cornerSpecAt(edits[0], 2)!.radius).toBeGreaterThan(0);
  });

  it('gives a sharp corner only the room the cut one beside it leaves, and the cut one keeps its radius', () => {
    const { dep, edits } = editing(crowded(80), [0, 1]);
    run(dep);
    expect(trims(edits[0])).toEqual([80, 20, 0, 0]);
    expect(cornerFrames(edits[0]).slice(0, 2).map((f) => f.spec?.shape)).toEqual(['bevel', 'bevel']);
  });

  it('is disabled with no corner anchor selected', () => {
    const { dep } = editing(square());
    expect(cycleFilletAction.enabled!(stubDeps({ editAnchors: dep }))).not.toBe(true);
  });
});

describe('setFilletsAction', () => {
  const run = (dep: EditAnchorsDep, params: Record<string, unknown>) =>
    (setFilletsAction.invoker as ImmediateInvoker).run(stubDeps({ editAnchors: dep }), params);

  it('sets the shape and radius of the selected corners, clamped to their room', () => {
    const { dep, edits } = editing(square(), [0, 2]);
    run(dep, { shape: 'scoop', radius: 500 });
    expect(cornerSpecAt(edits[0], 0)).toEqual({ shape: 'scoop', radius: 100 });
    expect(cornerSpecAt(edits[0], 2)).toEqual({ shape: 'scoop', radius: 100 });
    expect(cornerSpecAt(edits[0], 1)).toBeNull();
  });

  it('clamps adjacent selected corners against each other\'s new radius, and a corner left alone against its own', () => {
    const { dep, edits } = editing(withCorner(square(), 2, { shape: 'round', radius: 30 }), [0, 1]);
    run(dep, { radius: 80 });
    // Corner 1 has 70 beside corner 2's 30; the two then split their 100-unit edge 80 : 70.
    expect(cornerSpecAt(edits[0], 0)!.radius).toBeCloseTo(160 / 3, 6);
    expect(cornerSpecAt(edits[0], 1)!.radius).toBeCloseTo(140 / 3, 6);
    expect(cornerSpecAt(edits[0], 2)).toEqual({ shape: 'round', radius: 30 });
  });

  it('gives a bare corner a visible radius with its shape, unless the call names one', () => {
    const { dep, edits } = editing(square(), [1]);
    run(dep, { shape: 'scoop' });
    expect(cornerSpecAt(edits[0], 1)?.radius).toBeGreaterThan(0);
    run(dep, { shape: 'bevel', radius: 7 });
    expect(cornerSpecAt(edits[1], 1)).toEqual({ shape: 'bevel', radius: 7 });
  });

  it('takes a superellipse parameter as the shape, and refuses one that is not finite', () => {
    const { dep, edits } = editing(withCorner(square(), 1, { shape: 'round', radius: 5 }), [1]);
    run(dep, { shape: 1.5 });
    expect(cornerSpecAt(edits[0], 1)).toEqual({ shape: 1.5, radius: 5 });
    run(dep, { shape: Infinity });
    expect(edits).toHaveLength(1);
  });

  it('keeps every drawn radius when only the shape changes', () => {
    const path = withCorner(withCorner(square(), 0, { shape: 'round', radius: 80 }), 1, { shape: 'round', radius: 80 });
    const { dep, edits } = editing(path, [0]);
    run(dep, { shape: 'bevel' });
    const drawn = cornerFrames(edits[0]);
    expect(drawn.find((f) => f.index === 0)!.trim).toBeCloseTo(50, 6);
    expect(drawn.find((f) => f.index === 1)!.trim).toBeCloseTo(50, 6);
  });

  const enabled = (dep: EditAnchorsDep, params: Record<string, unknown>) =>
    setFilletsAction.enabled!(stubDeps({ editAnchors: dep }), undefined, undefined, params) === true;

  it('draws the radius asked, and the crowded neighbor left alone stays as it was drawn', () => {
    const { dep, edits } = editing(crowded(80, 80), [0]);
    run(dep, { radius: 40 });
    expect(trims(edits[0])).toEqual([40, 50, 0, 0]);
    expect(cornerSpecAt(edits[0], 1)).toEqual({ shape: 'round', radius: 50 });
  });

  it('keeps every corner of a crowded chain as drawn but the one it sets', () => {
    const path = crowded(100, 80, 100);
    const [first, second, third] = trims(path);
    const { dep, edits } = editing(path, [0]);
    run(dep, { radius: 10 });
    expect(first).toBeGreaterThan(10);
    expect(trims(edits[0])).toEqual([10, second, third, 0]);
  });

  it('leaves the larger radius a neighbor stores, where its cut stays as drawn', () => {
    // The 20-unit side clamps corner 1, whatever corner 0 does.
    const strip = polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 20 }, { x: 0, y: 20 }]);
    const { dep, edits } = editing(withCorner(strip, 1, { shape: 'round', radius: 100 }), [0]);
    run(dep, { radius: 15 });
    expect(trims(edits[0]).slice(0, 2)).toEqual([15, 20]);
    expect(cornerSpecAt(edits[0], 1)).toEqual({ shape: 'round', radius: 100 });
  });

  it('is disabled for the radius a corner already draws, whatever it stores', () => {
    const { dep, edits } = editing(crowded(80, 80), [0]);
    expect(enabled(dep, { radius: 50 })).toBe(false);
    run(dep, { radius: 50 });
    expect(edits).toHaveLength(0);
    expect(enabled(dep, { radius: 40 })).toBe(true);
  });

  it('is disabled for the shape a corner already has, stored at the end of a line closing onto it', () => {
    const closing = withCorner(
      pathFromD('M 0 0 L 100 0 L 100 100 L 0 100 L 0 0 Z') as PolygonPath, 4, { shape: 'round', radius: 10 },
    );
    const { dep } = editing(closing, [0]);
    expect(enabled(dep, { shape: 'round' })).toBe(false);
    expect(enabled(dep, { shape: 'bevel' })).toBe(true);
  });

  it('keeps the shape when only a radius is given', () => {
    const { dep, edits } = editing(withCorner(square(), 1, { shape: 'bevel', radius: 5 }), [1]);
    run(dep, { radius: 12 });
    expect(cornerSpecAt(edits[0], 1)).toEqual({ shape: 'bevel', radius: 12 });
  });
});
