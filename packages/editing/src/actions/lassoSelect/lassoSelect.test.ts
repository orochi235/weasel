import { describe, it, expect } from 'vitest';
import { lassoSelectAction } from './action';
import type { InvocationCtx } from '@weasel-js/routing';
import type { LassoSelectDep, LassoSelectBehavior, LassoSelectProposed } from '@weasel-js/core/engine';
import { getScratch, overlaysOf } from '@weasel-js/routing';
import {
  LASSO_VERTICES,
  selectFromLasso,
} from './behaviors/selectFromLasso';
import type { NodeId } from '@weasel-js/core';
import * as coreOps from '@weasel-js/core/ops';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeLassoSelectDep(
  hits: string[] = [],
  initial: string[] = [],
): LassoSelectDep & { calls: { hitTestArea: unknown[]; hitTestLasso: unknown[]; setSelection: unknown[][] } } {
  let selection = initial.slice();
  const calls = {
    hitTestArea: [] as unknown[],
    hitTestLasso: [] as unknown[],
    setSelection: [] as unknown[][],
  };
  return {
    calls,
    hitTestArea(bounds) {
      calls.hitTestArea.push(bounds);
      return hits;
    },
    hitTestLasso(polygon, mode) {
      calls.hitTestLasso.push({ polygon, mode });
      return hits;
    },
    getSelection() {
      return selection;
    },
    setSelection(ids) {
      calls.setSelection.push(ids.slice());
      selection = [...ids];
    },
  };
}

function makeCtx(dep?: LassoSelectDep, world = { x: 10, y: 20 }): InvocationCtx {
  return {
    world,
    screen: world,
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: dep ? { lassoSelect: dep } : {},
  };
}

function getOngoingInvoker(action: typeof lassoSelectAction) {
  if (!action.invoker || action.invoker.timing !== 'ongoing') {
    throw new Error('Expected ongoing invoker');
  }
  return action.invoker;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('lassoSelectAction descriptor', () => {
  it('declares id, label, no default binding, and ongoing timing', () => {
    expect(lassoSelectAction.id).toBe('lassoSelect');
    expect(lassoSelectAction.label).toBe('Lasso Select');
    expect(lassoSelectAction.defaultBinding).toBeUndefined();
    expect(lassoSelectAction.invoker?.timing).toBe('ongoing');
  });

  it('requires lassoSelect dep', () => {
    expect(lassoSelectAction.requires).toContain('lassoSelect');
  });

  it('enabled returns true (always enabled)', () => {
    expect(lassoSelectAction.enabled!()).toBe(true);
  });

  it('start returns empty handle when deps are absent', () => {
    const invoker = getOngoingInvoker(lassoSelectAction);
    const handle = invoker.start(makeCtx(undefined), undefined);
    expect(handle).toEqual({});
  });

  it('overlay() exposes lasso shape with vertices + current; updates on move; clears on end', () => {
    // Dispatcher-side chrome surface for the lasso polyline.
    const invoker = getOngoingInvoker(lassoSelectAction);
    const dep = makeLassoSelectDep();
    const startCtx: InvocationCtx = {
      world: { x: 0, y: 0 },
      screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: true },
      deps: { lassoSelect: dep },
    };
    const handle = invoker.start(startCtx, undefined);

    // Initial: single vertex at the start point; current matches.
    const initial = (overlaysOf(handle)[0] ?? null);
    expect(initial?.kind).toBe('lasso');
    expect(initial && 'vertices' in initial ? Array.from(initial.vertices) : null).toEqual([{ x: 0, y: 0 }]);
    expect(initial && 'current' in initial ? initial.current : null).toEqual({ x: 0, y: 0 });
    expect(initial && 'shiftHeld' in initial ? initial.shiftHeld : null).toBe(true);

    const moveCtx = (wx: number, wy: number): InvocationCtx => ({
      world: { x: wx, y: wy },
      screen: { x: wx, y: wy },
      modifiers: { alt: false, ctrl: false, meta: false, shift: true },
      deps: {},
    });

    // Move past the vertex-spacing threshold — vertex appends, current tracks.
    handle.onMove!(moveCtx(10, 0));
    handle.onMove!(moveCtx(10, 10));
    const mid = (overlaysOf(handle)[0] ?? null);
    expect(mid?.kind).toBe('lasso');
    const midVerts = mid && 'vertices' in mid ? Array.from(mid.vertices) : [];
    expect(midVerts).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
    expect(mid && 'current' in mid ? mid.current : null).toEqual({ x: 10, y: 10 });

    // Commit → overlay clears.
    handle.onEnd!(moveCtx(10, 10), 'commit');
    expect((overlaysOf(handle)[0] ?? null)).toBeNull();

    // Cancel path on a fresh handle.
    const handle2 = invoker.start(startCtx, undefined);
    expect((overlaysOf(handle2)[0] ?? null)).not.toBeNull();
    handle2.onEnd!(moveCtx(0, 0), 'cancel');
    expect((overlaysOf(handle2)[0] ?? null)).toBeNull();
  });

  it('onEnd(commit) calls hitTestLasso with accumulated vertices and sets selection', () => {
    const invoker = getOngoingInvoker(lassoSelectAction);
    const dep = makeLassoSelectDep(['nodeA', 'nodeB']);
    const handle = invoker.start(makeCtx(dep, { x: 0, y: 0 }), undefined);

    // Accumulate enough vertices (need >=3 for a polygon)
    const moveCtx = (wx: number, wy: number): InvocationCtx => ({
      world: { x: wx, y: wy },
      screen: { x: wx, y: wy },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: {},
    });
    handle.onMove!(moveCtx(10, 0));
    handle.onMove!(moveCtx(10, 10));
    handle.onMove!(moveCtx(0, 10));

    const endCtx: InvocationCtx = {
      world: { x: 0, y: 10 },
      screen: { x: 0, y: 10 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: {},
    };
    handle.onEnd!(endCtx, 'commit');

    expect(dep.calls.hitTestLasso.length).toBe(1);
    expect(dep.calls.setSelection).toEqual([['nodeA', 'nodeB']]);
  });

  it("selects each hit at the depth the dep's targetOf names, once", () => {
    const dep = { ...makeLassoSelectDep(['a', 'b', 'c']), targetOf: (id: string) => (id === 'c' ? 'c' : 'g') };
    const handle = getOngoingInvoker(lassoSelectAction).start(makeCtx(dep, { x: 0, y: 0 }), undefined);
    for (const [x, y] of [[10, 0], [10, 10], [0, 10]]) handle.onMove!(makeCtx(undefined, { x, y }));
    handle.onEnd!(makeCtx(undefined, { x: 0, y: 10 }), 'commit');
    expect(dep.getSelection()).toEqual(['g', 'c']);
  });

  it("hit-tests in the binding's params.mode, 'intersect' when none is given", () => {
    const invoker = getOngoingInvoker(lassoSelectAction);
    const run = (opts: Parameters<typeof invoker.start>[1]) => {
      const dep = makeLassoSelectDep();
      const handle = invoker.start(makeCtx(dep, { x: 0, y: 0 }), opts);
      for (const [x, y] of [[10, 0], [10, 10], [0, 10]]) {
        handle.onMove!({ ...makeCtx(), world: { x, y }, screen: { x, y } });
      }
      handle.onEnd!(makeCtx(), 'commit');
      return (dep.calls.hitTestLasso[0] as { mode: string }).mode;
    };
    expect(run(undefined)).toBe('intersect');
    expect(run({ params: { mode: 'enclosed' } })).toBe('enclosed');
    expect(run({ params: () => ({ mode: 'centers' }) })).toBe('centers');
  });

  it('reads a zero-spacing lasso that never left the press as a click', () => {
    const invoker = getOngoingInvoker(lassoSelectAction);
    const dep = makeLassoSelectDep(['hit'], ['old']);
    delete (dep as Partial<LassoSelectDep>).hitTestLasso;
    const press = { x: 0, y: 0 };
    const handle = invoker.start(makeCtx(dep, press), { params: { minVertexSpacing: 0 } });
    handle.onMove!(makeCtx(dep, press));
    handle.onEnd!(makeCtx(dep, press), 'commit');
    expect(dep.calls.hitTestArea).toEqual([]);
    expect(dep.calls.setSelection).toEqual([[]]);
  });

  it("spaces vertices by the binding's params.minVertexSpacing, 2 world-px when none is given", () => {
    const invoker = getOngoingInvoker(lassoSelectAction);
    const run = (opts: Parameters<typeof invoker.start>[1]) => {
      const handle = invoker.start(makeCtx(makeLassoSelectDep(), { x: 0, y: 0 }), opts);
      for (const x of [1, 2, 3, 4, 5, 6]) {
        handle.onMove!({ ...makeCtx(), world: { x, y: 0 }, screen: { x, y: 0 } });
      }
      const o = (overlaysOf(handle)[0] ?? null);
      return o && 'vertices' in o ? o.vertices.map((v) => v.x) : null;
    };
    expect(run(undefined)).toEqual([0, 2, 4, 6]);
    expect(run({ params: { minVertexSpacing: 0 } })).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(run({ params: () => ({ minVertexSpacing: 5 }) })).toEqual([0, 5]);
  });

  it('onEnd(commit) falls back to hitTestArea AABB when hitTestLasso is absent', () => {
    const invoker = getOngoingInvoker(lassoSelectAction);
    const dep = makeLassoSelectDep(['nodeX']);
    // Remove hitTestLasso to test fallback
    delete (dep as { hitTestLasso?: unknown }).hitTestLasso;
    const handle = invoker.start(makeCtx(dep, { x: 0, y: 0 }), undefined);

    const moveCtx = (wx: number, wy: number): InvocationCtx => ({
      world: { x: wx, y: wy },
      screen: { x: wx, y: wy },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: {},
    });
    handle.onMove!(moveCtx(10, 0));
    handle.onMove!(moveCtx(10, 10));
    handle.onMove!(moveCtx(0, 10));

    const endCtx: InvocationCtx = {
      world: { x: 0, y: 10 },
      screen: { x: 0, y: 10 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: {},
    };
    handle.onEnd!(endCtx, 'commit');

    expect(dep.calls.hitTestArea.length).toBe(1);
    expect(dep.calls.setSelection).toEqual([['nodeX']]);
  });

  it('onEnd(cancel) does not call setSelection', () => {
    const invoker = getOngoingInvoker(lassoSelectAction);
    const dep = makeLassoSelectDep(['nodeA']);
    const handle = invoker.start(makeCtx(dep, { x: 0, y: 0 }), undefined);

    const moveCtx = (wx: number, wy: number): InvocationCtx => ({
      world: { x: wx, y: wy },
      screen: { x: wx, y: wy },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: {},
    });
    handle.onMove!(moveCtx(10, 0));
    handle.onMove!(moveCtx(10, 10));

    const endCtx: InvocationCtx = {
      world: { x: 0, y: 10 },
      screen: { x: 0, y: 10 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: {},
    };
    handle.onEnd!(endCtx, 'cancel');

    expect(dep.calls.setSelection).toEqual([]);
  });

  it('shift+commit extends selection (deduplicates)', () => {
    const invoker = getOngoingInvoker(lassoSelectAction);
    const dep = makeLassoSelectDep(['nodeB'], ['nodeA']);
    const startCtx: InvocationCtx = {
      world: { x: 0, y: 0 },
      screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: true },
      deps: { lassoSelect: dep },
    };
    const handle = invoker.start(startCtx, undefined);

    const moveCtx = (wx: number, wy: number): InvocationCtx => ({
      world: { x: wx, y: wy },
      screen: { x: wx, y: wy },
      modifiers: { alt: false, ctrl: false, meta: false, shift: true },
      deps: {},
    });
    handle.onMove!(moveCtx(10, 0));
    handle.onMove!(moveCtx(10, 10));
    handle.onMove!(moveCtx(0, 10));

    const endCtx: InvocationCtx = {
      world: { x: 0, y: 10 },
      screen: { x: 0, y: 10 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: true },
      deps: {},
    };
    handle.onEnd!(endCtx, 'commit');

    // Extended: nodeA (existing) + nodeB (hit) deduplicated
    expect(dep.calls.setSelection).toEqual([['nodeA', 'nodeB']]);
  });
});

describe('lassoSelectAction behaviors', () => {
  const SQUARE: Array<[number, number]> = [[10, 0], [10, 10], [0, 10]];

  function drive(
    dep: LassoSelectDep,
    behaviors: LassoSelectBehavior[],
    params?: Record<string, unknown>,
  ): void {
    const invoker = getOngoingInvoker(lassoSelectAction);
    const handle = invoker.start(makeCtx(dep, { x: 0, y: 0 }), {
      behaviors,
      ...(params ? { params } : {}),
    });
    for (const [x, y] of SQUARE) {
      handle.onMove!({ ...makeCtx(), world: { x, y }, screen: { x, y } });
    }
    handle.onEnd!(makeCtx(), 'commit');
  }

  it('runs each hook with the gesture pose, the vertices and the proposed lasso', () => {
    const dep = makeLassoSelectDep();
    const seen: string[] = [];
    let lastProposed: LassoSelectProposed | undefined;
    drive(dep, [{
      onStart: (ctx) => { seen.push(`start ${JSON.stringify(ctx.origin.get('gesture'))}`); },
      onMove: (_ctx, proposed) => { lastProposed = proposed; },
      onEnd: (ctx) => {
        seen.push(`end ${getScratch(ctx.scratch, LASSO_VERTICES)?.length}`);
        return undefined;
      },
    }]);
    expect(seen).toEqual([
      'start {"worldX":0,"worldY":0,"shiftHeld":false}',
      'end 4',
    ]);
    expect(lastProposed?.vertices).toHaveLength(4);
    expect(lastProposed?.shiftHeld).toBe(false);
  });

  it('commits the ops a behavior returns in place of the default selection', () => {
    const dep = makeLassoSelectDep(['hit']);
    drive(dep, [{ onEnd: () => [coreOps.setSelection({ from: [], to: ['chosen' as NodeId] })] }]);
    expect(dep.calls.setSelection).toEqual([['chosen']]);
    expect(dep.calls.hitTestLasso).toEqual([]);
  });

  it('commits nothing when a behavior aborts with null', () => {
    const dep = makeLassoSelectDep(['hit']);
    drive(dep, [{ onEnd: () => null }]);
    expect(dep.calls.setSelection).toEqual([]);
  });

  it('falls through to the default selection when every behavior defers', () => {
    const dep = makeLassoSelectDep(['hit']);
    drive(dep, [{ onEnd: () => undefined }]);
    expect(dep.calls.setSelection).toEqual([['hit']]);
  });

  it("selectFromLasso reaches the dep's hit-test in its own mode", () => {
    const dep = makeLassoSelectDep(['hit']);
    drive(dep, [selectFromLasso({ mode: 'enclosed' })], { mode: 'centers' });
    expect(dep.calls.hitTestLasso).toHaveLength(1);
    expect((dep.calls.hitTestLasso[0] as { mode: string }).mode).toBe('enclosed');
    expect(dep.calls.setSelection).toEqual([['hit']]);
  });
});

describe('a lasso flat on one axis', () => {
  it('selects what it crosses under the default commit, as a flat marquee does', () => {
    const invoker = getOngoingInvoker(lassoSelectAction);
    const dep = makeLassoSelectDep(['crossed'], ['held']);
    const handle = invoker.start(makeCtx(dep, { x: 0, y: 0 }), undefined);
    const at = (x: number): InvocationCtx => ({
      world: { x, y: 0 }, screen: { x, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps: {},
    });
    handle.onMove!(at(20));
    handle.onMove!(at(40));
    handle.onEnd!(at(40), 'commit');
    expect(dep.calls.hitTestLasso).toHaveLength(1);
    expect(dep.calls.setSelection).toEqual([['crossed']]);
  });

  it('reads as a click when the pointer never leaves its vertex spacing', () => {
    const invoker = getOngoingInvoker(lassoSelectAction);
    const dep = makeLassoSelectDep(['crossed'], ['held']);
    const handle = invoker.start(makeCtx(dep, { x: 0, y: 0 }), undefined);
    handle.onMove!({ ...makeCtx(), world: { x: 1, y: 1 }, screen: { x: 1, y: 1 } });
    handle.onEnd!(makeCtx(), 'commit');
    expect(dep.calls.hitTestLasso).toHaveLength(0);
    expect(dep.calls.setSelection).toEqual([[]]);
  });
});

describe('the lasso at a zoom', () => {
  const zoomed = (scale: number) => ({
    get: () => ({ x: 0, y: 0, scale: { x: scale, y: scale } }),
    set: () => {},
  });

  function drawSquare(scale: number, side: number) {
    const invoker = getOngoingInvoker(lassoSelectAction);
    const dep = makeLassoSelectDep(['inside'], ['held']);
    const start: InvocationCtx = { ...makeCtx(dep, { x: 0, y: 0 }), deps: { lassoSelect: dep, view: zoomed(scale) } };
    const handle = invoker.start(start, undefined);
    const steps = 30;
    const corners = [[side, 0], [side, side], [0, side], [0, 0]];
    let from = [0, 0];
    for (const [cx, cy] of corners) {
      for (let i = 1; i <= steps; i++) {
        const x = from[0] + ((cx - from[0]) * i) / steps;
        const y = from[1] + ((cy - from[1]) * i) / steps;
        handle.onMove!({ ...makeCtx(), world: { x, y }, screen: { x: x * scale, y: y * scale } });
      }
      from = [cx, cy];
    }
    handle.onEnd!(makeCtx(), 'commit');
    return dep;
  }

  it('spaces vertices in screen px, so a deep zoom keeps a 150 px loop around a 1.5 unit square', () => {
    const dep = drawSquare(100, 1.5);
    expect(dep.calls.setSelection).toEqual([['inside']]);
    const { polygon } = dep.calls.hitTestLasso[0] as { polygon: unknown[] };
    expect(polygon.length).toBeGreaterThan(40);
  });

  it('reads a 1 px jiggle as a click at a far zoom-out', () => {
    const dep = drawSquare(0.1, 10);
    expect(dep.calls.hitTestLasso).toHaveLength(0);
    expect(dep.calls.setSelection).toEqual([[]]);
  });
});

describe('the lasso behaviors\' gesture context', () => {
  it('carries the plane, read again each move, and the kit settings', () => {
    const invoker = getOngoingInvoker(lassoSelectAction);
    const dep = makeLassoSelectDep([], []);
    let plane = { origin: { x: 0, y: 0 }, scale: { x: 2, y: 2 } };
    const view = { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), set: () => {}, plane: () => plane };
    const kitSettings = { get: () => undefined };
    const seen: unknown[] = [];
    const behavior = {
      onStart: (g: { plane?: unknown; kitSettings?: unknown }) => { seen.push(g.plane, g.kitSettings); },
      onMove: (g: { plane?: unknown }) => { seen.push(g.plane); },
    };
    const start: InvocationCtx = { ...makeCtx(dep, { x: 0, y: 0 }), deps: { lassoSelect: dep, view, kitSettings } as never };
    const handle = invoker.start(start, { behaviors: [behavior] } as never);
    const first = plane;
    plane = { origin: { x: 0, y: 0 }, scale: { x: 3, y: 3 } };
    handle.onMove!({ ...makeCtx(), world: { x: 50, y: 0 } });
    handle.onEnd!(makeCtx(), 'cancel');
    expect(seen).toEqual([first, kitSettings, plane]);
  });
});

describe('lassoSelectAction release point', () => {
  it('closes the lasso through where the pointer was released, past the last move', () => {
    const dep = makeLassoSelectDep(['a']);
    const handle = getOngoingInvoker(lassoSelectAction).start(makeCtx(dep, { x: 0, y: 0 }), undefined);
    handle.onMove!(makeCtx(dep, { x: 40, y: 0 }));
    handle.onMove!(makeCtx(dep, { x: 40, y: 40 }));
    const release = { ...makeCtx(dep, { x: 0, y: 40 }), drag: { start: { x: 0, y: 0 }, current: { x: 0, y: 40 }, delta: { x: 0, y: 40 } } };
    handle.onEnd!(release as InvocationCtx, 'commit');
    const { polygon } = dep.calls.hitTestLasso[0] as { polygon: { x: number; y: number }[] };
    expect(polygon.at(-1)).toEqual({ x: 0, y: 40 });
  });

  it('closes its overlay and cancels its behaviors when the release sample throws', () => {
    const dep = makeLassoSelectDep(['a']);
    const seen: string[] = [];
    let moves = 0;
    const behavior: LassoSelectBehavior = {
      onMove: () => { if (++moves > 1) throw new Error('boom'); },
      onCancel: () => { seen.push('cancel'); },
      onSettled: (_ctx, committed) => { seen.push(`settled ${committed}`); },
    };
    const handle = getOngoingInvoker(lassoSelectAction).start(makeCtx(dep, { x: 0, y: 0 }), { behaviors: [behavior] });
    handle.onMove!(makeCtx(dep, { x: 40, y: 0 }));
    const release = { ...makeCtx(dep, { x: 0, y: 40 }), drag: { start: { x: 0, y: 0 }, current: { x: 0, y: 40 }, delta: { x: 0, y: 40 } } };
    expect(() => handle.onEnd!(release as InvocationCtx, 'commit')).toThrow('boom');
    expect(handle.overlay!()).toBeNull();
    expect(seen).toEqual(['cancel', 'settled false']);
  });
});

describe('lassoSelectAction closing point', () => {
  it('commits the last pointer position the overlay drew, though it falls inside the vertex spacing', () => {
    const dep = makeLassoSelectDep(['a']);
    const handle = getOngoingInvoker(lassoSelectAction).start(makeCtx(dep, { x: 0, y: 0 }), undefined);
    for (const [x, y] of [[40, 0], [40, 40], [0, 40], [0, 41]]) handle.onMove!(makeCtx(dep, { x, y }));
    expect(handle.overlay!()).toMatchObject({ current: { x: 0, y: 41 } });
    handle.onEnd!(makeCtx(dep, { x: 0, y: 41 }), 'commit');
    const { polygon } = dep.calls.hitTestLasso[0] as { polygon: { x: number; y: number }[] };
    expect(polygon.at(-1)).toEqual({ x: 0, y: 41 });
  });

  it('lasso-selects a drag that reported a single far move, rather than reading it as a click', () => {
    const dep = makeLassoSelectDep(['a'], ['held']);
    const handle = getOngoingInvoker(lassoSelectAction).start(makeCtx(dep, { x: 0, y: 0 }), undefined);
    handle.onMove!(makeCtx(dep, { x: 40, y: 40 }));
    handle.onEnd!(makeCtx(dep, { x: 40, y: 40 }), 'commit');
    expect(dep.calls.hitTestLasso).toHaveLength(1);
    expect(dep.calls.setSelection).toEqual([['a']]);
  });

  it('settles a Shift-click as not committed with or without selectFromLasso spelled out', () => {
    const settledWith = (behaviors: LassoSelectBehavior[]): boolean | undefined => {
      const dep = makeLassoSelectDep(['a'], ['held']);
      let settled: boolean | undefined;
      const spy: LassoSelectBehavior = { onSettled: (_g, committed) => { settled = committed; } };
      const press = { ...makeCtx(dep, { x: 0, y: 0 }), modifiers: { alt: false, ctrl: false, meta: false, shift: true } };
      const handle = getOngoingInvoker(lassoSelectAction).start(press, { behaviors: [...behaviors, spy] });
      handle.onEnd!(makeCtx(dep, { x: 0, y: 0 }), 'commit');
      expect(dep.getSelection()).toEqual(['held']);
      return settled;
    };
    expect(settledWith([])).toBe(false);
    expect(settledWith([selectFromLasso()])).toBe(false);
  });
});
