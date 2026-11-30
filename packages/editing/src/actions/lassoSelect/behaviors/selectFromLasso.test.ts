import { describe, expect, it, vi } from 'vitest';
import { selectFromLasso } from './selectFromLasso';
import type {
  GestureContext,
  LassoSelectPose,
} from '@weasel-js/core/engine';
import type { LassoSelectAdapter, LassoHitMode } from '@weasel-js/core/engine';

function ctx(opts: {
  vertices: { x: number; y: number }[];
  shiftHeld?: boolean;
  selection?: string[];
  hitTestLasso?: (poly: ReadonlyArray<{ x: number; y: number }>, mode: LassoHitMode) => string[];
}): GestureContext<LassoSelectPose> {
  const adapter: LassoSelectAdapter = {
    getSelection: () => opts.selection ?? [],
    setSelection: () => {},
    applyOps: () => {},
    hitTestLasso: opts.hitTestLasso ?? (() => []),
  };
  const startPose: LassoSelectPose = { worldX: 0, worldY: 0, shiftHeld: opts.shiftHeld ?? false };
  return {
    draggedIds: ['gesture'],
    origin: new Map([['gesture', startPose]]),
    current: new Map([['gesture', { ...startPose, worldX: 1, worldY: 1 }]]),
    snap: null,
    modifiers: { alt: false, shift: !!opts.shiftHeld, meta: false, ctrl: false },
    pointer: { worldX: 1, worldY: 1, clientX: 0, clientY: 0 },
    view: null,
    adapter: adapter as unknown as GestureContext<LassoSelectPose>['adapter'],
    scratch: { 'lassoSelect.vertices': opts.vertices },
  };
}

describe('selectFromLasso', () => {
  it("asks hitTestArea for the polygon's bounds when the adapter has no hitTestLasso", () => {
    const beh = selectFromLasso();
    const c = ctx({ vertices: [{ x: 0, y: 2 }, { x: 5, y: 0 }, { x: 4, y: 7 }], selection: ['old'] });
    const adapter = c.adapter as unknown as LassoSelectAdapter;
    adapter.hitTestLasso = undefined;
    const hitTestArea = vi.fn(() => ['a']);
    adapter.hitTestArea = hitTestArea;
    const ops = beh.onEnd!(c, { answered: false })!;
    expect(hitTestArea).toHaveBeenCalledWith({ x: 0, y: 0, width: 5, height: 7 });
    let setTo: string[] = [];
    ops[0].apply({ setSelection: (ids: string[]) => { setTo = ids; } });
    expect(setTo).toEqual(['a']);
  });

  it('still clears on a tiny lasso, and falls through on a real one, with no hit test at all', () => {
    const beh = selectFromLasso();
    const tiny = ctx({ vertices: [{ x: 0, y: 0 }], selection: ['old'] });
    (tiny.adapter as unknown as LassoSelectAdapter).hitTestLasso = undefined;
    let setTo: string[] = ['unset'];
    beh.onEnd!(tiny, { answered: false })![0].apply({ setSelection: (ids: string[]) => { setTo = ids; } });
    expect(setTo).toEqual([]);
    const real = ctx({ vertices: [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 5 }] });
    (real.adapter as unknown as LassoSelectAdapter).hitTestLasso = undefined;
    expect(beh.onEnd!(real, { answered: false })).toBeUndefined();
  });

  it('falls through to the next behavior when the adapter has no getSelection', () => {
    const c = ctx({ vertices: [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 5 }] });
    (c.adapter as unknown as LassoSelectAdapter).getSelection = undefined;
    expect(selectFromLasso().onEnd!(c, { answered: false })).toBeUndefined();
  });

  it('replaces selection with hits in non-shift mode', () => {
    const beh = selectFromLasso();
    const c = ctx({
      vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }],
      selection: ['old'],
      hitTestLasso: () => ['a', 'b'],
    });
    const ops = beh.onEnd!(c, { answered: false })!;
    expect(ops).toHaveLength(1);
    let setTo: string[] = [];
    ops[0].apply({ setSelection: (ids: string[]) => { setTo = ids; } });
    expect(setTo).toEqual(['a', 'b']);
  });

  it('extends selection with hits when shift held', () => {
    const beh = selectFromLasso();
    const c = ctx({
      vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }],
      selection: ['old'],
      shiftHeld: true,
      hitTestLasso: () => ['a', 'old'],
    });
    const ops = beh.onEnd!(c, { answered: false })!;
    let setTo: string[] = [];
    ops[0].apply({ setSelection: (ids: string[]) => { setTo = ids; } });
    expect(setTo).toEqual(['old', 'a']);
  });

  it('forwards mode option to hitTestLasso', () => {
    const fn = vi.fn(() => []);
    const beh = selectFromLasso({ mode: 'enclosed' });
    const c = ctx({
      vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }],
      hitTestLasso: fn,
    });
    beh.onEnd!(c, { answered: false });
    expect(fn).toHaveBeenCalledWith(expect.anything(), 'enclosed');
  });

  it('default mode is intersect', () => {
    const fn = vi.fn(() => []);
    const beh = selectFromLasso();
    const c = ctx({
      vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }],
      hitTestLasso: fn,
    });
    beh.onEnd!(c, { answered: false });
    expect(fn).toHaveBeenCalledWith(expect.anything(), 'intersect');
  });

  it('a lasso of only the press clears selection', () => {
    const beh = selectFromLasso();
    const c = ctx({
      vertices: [{ x: 0, y: 0 }],
      selection: ['old'],
    });
    const ops = beh.onEnd!(c, { answered: false })!;
    let setTo: string[] = ['sentinel'];
    ops[0].apply({ setSelection: (ids: string[]) => { setTo = ids; } });
    expect(setTo).toEqual([]);
  });

  it('tiny lasso with shift held preserves selection', () => {
    const beh = selectFromLasso();
    const c = ctx({
      vertices: [{ x: 0, y: 0 }],
      selection: ['old'],
      shiftHeld: true,
    });
    const ops = beh.onEnd!(c, { answered: false })!;
    let setTo: string[] = [];
    ops[0].apply({ setSelection: (ids: string[]) => { setTo = ids; } });
    expect(setTo).toEqual(['old']);
  });

  it('a lasso of two vertices hit-tests what it crosses', () => {
    const beh = selectFromLasso();
    const c = ctx({ vertices: [{ x: 0, y: 0 }, { x: 40, y: 40 }], hitTestLasso: () => ['crossed'], selection: ['old'] });
    let setTo: string[] = ['sentinel'];
    beh.onEnd!(c, { answered: false })![0].apply({ setSelection: (ids: string[]) => { setTo = ids; } });
    expect(setTo).toEqual(['crossed']);
  });

  it('a lasso of three vertices hit-tests however small its box, as the box is in world units', () => {
    const beh = selectFromLasso();
    const c = ctx({
      vertices: [{ x: 0, y: 0 }, { x: 0.01, y: 0 }, { x: 0.01, y: 0.01 }],
      hitTestLasso: () => ['tiny'],
      selection: ['old'],
    });
    const ops = beh.onEnd!(c, { answered: false })!;
    let setTo: string[] = ['sentinel'];
    ops[0].apply({ setSelection: (ids: string[]) => { setTo = ids; } });
    expect(setTo).toEqual(['tiny']);
  });

  it('defaultTransient: true', () => {
    expect(selectFromLasso().defaultTransient).toBe(true);
  });
});
