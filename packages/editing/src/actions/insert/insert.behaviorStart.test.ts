import { describe, expect, it } from 'vitest';
import type { InvocationCtx } from '@weasel-js/routing';
import type { InsertBehavior, InsertDep, InsertExtras, InsertLive, InsertPoint, SnapDep } from '@weasel-js/core/engine';
import { createScene, insertPreviewExtent, OUTPUT_GRID_KEY, type InsertPreviewLike } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import type { InsertLiveGesture } from './live';
import { insertAction } from './action';
import { insertRepositionAction } from './repositionAction';
import { insertRotateAction } from './rotateAction';

type Bounds = { x: number; y: number; width: number; height: number };

function scope() {
  const committed: Array<{ bounds: Bounds; extras: InsertExtras }> = [];
  const insert: InsertDep = { commit: (bounds, extras) => { committed.push({ bounds: { ...bounds }, extras }); return 'n' as NodeId; } };
  const insertLive: InsertLive = { gesture: null };
  const ctx = (x: number, y: number, shift = false): InvocationCtx => ({
    world: { x, y }, screen: { x, y },
    modifiers: { alt: false, ctrl: false, meta: false, shift },
    deps: { insert, insertLive },
  });
  return { committed, ctx };
}

function start(s: ReturnType<typeof scope>, kind: string, behavior: InsertBehavior<unknown>, x: number, y: number) {
  if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  return insertAction.invoker.start(s.ctx(x, y), { params: { kind }, behaviors: [behavior] });
}

describe('insert: a start a behavior shaped', () => {
  it('cancels and settles the behaviors if reading the initial frame fails', () => {
    const s = scope();
    let armed = false;
    const endings: string[] = [];
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const invoker = insertAction.invoker;
    expect(() => invoker.start(s.ctx(0, 0), {
      params: () => {
        if (armed) throw new Error('params unavailable');
        return { kind: 'rect' };
      },
      behaviors: [{
        onStart: () => { armed = true; },
        onCancel: () => { endings.push('cancel'); },
        onSettled: () => { endings.push('settled'); },
      }],
    })).toThrow('params unavailable');
    expect(endings).toEqual(['cancel', 'settled']);
  });

  it('is the point a Shift-held line turns about', () => {
    const s = scope();
    const shifted: InsertBehavior<unknown> = {
      onMove: (gctx) => {
        const o = gctx.start;
        return { start: { x: o.x + 10, y: o.y } };
      },
    };
    const h = start(s, 'line', shifted, 0, 0);
    h.onMove?.(s.ctx(57, 23, true));
    h.onEnd?.(s.ctx(57, 23, true), 'commit');
    const { a, b } = s.committed[0]!.extras as unknown as { a: InsertPoint; b: InsertPoint };
    expect(a).toEqual({ x: 10, y: 0 });
    const step = Math.PI / 12;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    expect(Math.abs(angle / step - Math.round(angle / step))).toBeLessThan(1e-9);
  });

  it('is not the point the end behaviors are handed was snapped about', () => {
    const s = scope();
    let shift = 10;
    const proposed: Array<{ start: InsertPoint; current: InsertPoint }> = [];
    const shifted: InsertBehavior<unknown> = {
      onMove: (_g, p) => {
        proposed.push({ start: p.start, current: p.current });
        return shift === 0 ? undefined : { start: { x: p.start.x, y: p.start.y + shift } };
      },
    };
    const h = start(s, 'line', shifted, 0, 0);
    h.onMove?.(s.ctx(100, 5, true));
    h.onMove?.(s.ctx(101, 5, true));
    shift = 0;
    h.onMove?.(s.ctx(102, 5, true));
    expect(proposed.map((p) => p.start)).toEqual([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]);
    for (const p of proposed) expect(p.current.y).toBeCloseTo(0, 9);
  });

  it('leaves no stale angle in an end a later behavior claims as it was handed it', () => {
    const s = scope();
    let shift = 10;
    const shifted: InsertBehavior<unknown> = {
      onMove: (_g, p) => (shift === 0 ? undefined : { start: { x: p.start.x, y: p.start.y + shift } }),
    };
    const claims: InsertBehavior<unknown> = { onMove: (_g, p) => ({ current: p.current }) };
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const h = insertAction.invoker.start(s.ctx(0, 0), { params: { kind: 'line' }, behaviors: [shifted, claims] });
    h.onMove?.(s.ctx(100, 5, true));
    shift = 0;
    h.onMove?.(s.ctx(102, 5, true));
    h.onEnd?.(s.ctx(102, 5, true), 'commit');
    const { a, b } = s.committed[0]!.extras as unknown as { a: InsertPoint; b: InsertPoint };
    expect(a).toEqual({ x: 0, y: 0 });
    expect(b.y).toBeCloseTo(0, 9);
  });

  it('keeps its shaping when Space carries it', () => {
    const s = scope();
    const nudged: InsertBehavior<unknown> = {
      onStart: (gctx) => {
        gctx.start = { x: gctx.start.x + 5, y: gctx.start.y };
      },
    };
    const h = start(s, 'rect', nudged, 10, 10);
    h.onMove?.(s.ctx(60, 40));
    if (insertRepositionAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const space = insertRepositionAction.invoker.start(s.ctx(0, 0), undefined);
    h.onMove?.(s.ctx(90, 70));
    space.onEnd?.(s.ctx(90, 70), 'commit');
    h.onMove?.(s.ctx(100, 90));
    h.onEnd?.(s.ctx(100, 90), 'commit');
    expect(s.committed[0]?.bounds).toEqual({ x: 45, y: 40, width: 55, height: 50 });
  });
});

describe('insert: the bounds a behavior is handed', () => {
  it('is the box the shape is drawn in, its minimum size included', () => {
    const s = scope();
    const seen: Bounds[] = [];
    const watch: InsertBehavior<unknown> = { onMove: (_g, p) => { seen.push({ ...p.bounds }); return undefined; } };
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const h = insertAction.invoker.start(s.ctx(10, 10), { params: { kind: 'rect', minSize: { width: 20, height: 20 } }, behaviors: [watch] });
    h.onMove?.(s.ctx(12, 12));
    h.onEnd?.(s.ctx(12, 12), 'commit');
    expect(seen.at(-1)).toEqual(s.committed[0]?.bounds);
    expect(seen.at(-1)).toEqual({ x: 10, y: 10, width: 20, height: 20 });
  });
});

describe('insert: the bounds a behavior is handed for a radial shape', () => {
  it('is the extent of the shape as turned, which a flat from-center drag box is not', () => {
    const s = scope();
    const seen: Bounds[] = [];
    const watch: InsertBehavior<unknown> = { onMove: (_g, p) => { seen.push({ ...p.bounds }); return undefined; } };
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const h = insertAction.invoker.start(s.ctx(0, 0), { params: { kind: 'polygon', sides: 6, originMode: 'center' }, behaviors: [watch] });
    h.onMove?.(s.ctx(40, 0));
    expect(seen.at(-1)!.height).toBeCloseTo(40 * Math.sqrt(3), 4);
    const live = s.ctx(0, 0).deps.insertLive!.gesture as InsertLiveGesture;
    live.userRotation = 0.3;
    h.onMove?.(s.ctx(41, 0));
    const preview = h.overlay!() as InsertPreviewLike;
    expect(seen.at(-1)).toEqual(insertPreviewExtent(preview).bounds);
    h.onEnd?.(s.ctx(41, 0), 'commit');
    const { bounds, extras } = s.committed[0]!;
    expect(seen.at(-1)).toEqual(insertPreviewExtent({ shape: 'polygon', bounds, extras }).bounds);
  });
});

describe('insert: a behavior whose onStart throws', () => {
  it('cancels and settles the behaviors that had started, and rethrows', () => {
    const s = scope();
    const calls: string[] = [];
    const first: InsertBehavior<unknown> = {
      onStart: () => { calls.push('start'); },
      onCancel: () => { calls.push('cancel'); },
      onSettled: (_g, committed) => { calls.push(`settled ${committed}`); },
    };
    const second: InsertBehavior<unknown> = { onStart: () => { throw new Error('boom'); } };
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const invoker = insertAction.invoker;
    expect(() => invoker.start(s.ctx(0, 0), { params: { kind: 'rect' }, behaviors: [first, second] })).toThrow('boom');
    expect(calls).toEqual(['start', 'cancel', 'settled false']);
  });
});

describe('insert: an end snapped again about a start a behavior moved', () => {
  it('is handed to the next behavior turned about the new start', () => {
    const s = scope();
    const lifts: InsertBehavior<unknown> = { onMove: (_g, p) => ({ start: { x: p.start.x, y: 10 } }) };
    const seen: Array<{ start: InsertPoint; current: InsertPoint }> = [];
    const watch: InsertBehavior<unknown> = { onMove: (_g, p) => { seen.push({ start: p.start, current: p.current }); return undefined; } };
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const h = insertAction.invoker.start(s.ctx(0, 0), { params: { kind: 'line' }, behaviors: [lifts, watch] });
    h.onMove?.(s.ctx(100, 3, true));
    h.onEnd?.(s.ctx(100, 3, true), 'commit');
    const handed = seen.at(-1)!;
    expect(handed.start).toEqual({ x: 0, y: 10 });
    // The end the watcher saw is the one committed: horizontal through the moved start.
    expect(handed.current.y).toBeCloseTo(10, 9);
    const { b } = s.committed[0]!.extras as unknown as { b: InsertPoint };
    expect(b.x).toBeCloseTo(handed.current.x, 9);
    expect(b.y).toBeCloseTo(handed.current.y, 9);
  });

  it.each([true, false])('keeps the end and its exact landing together when a behavior moves the start (%s)', (held) => {
    const commits: unknown[] = [];
    const proposals: unknown[] = [];
    const insert: InsertDep = {
      commit: (_b, _e, ends) => { commits.push(ends); return 'n' as NodeId; },
      peek: (_b, _e, ends) => { proposals.push(ends?.landings); return null; },
    };
    const scene = createScene({
      systemLayers: [{ id: 'main' }],
      doc: { [OUTPUT_GRID_KEY]: { pitch: 10, origin: { x: 0, y: 0 } } },
      quantize: { stored: () => ({}) },
    });
    const snap: SnapDep = {
      begin: ({ origin }) => ({
        at: (p) => !origin ? { point: p, held: false, marks: [] } : {
          point: { x: p.x, y: p.y + origin.y },
          held: held && origin.y !== 0,
          landing: origin.y === 0 ? 'original' : 'shifted',
          marks: [],
        },
        angle: (theta) => ({ theta, marks: [] }),
        end: () => {},
      }),
    };
    const s = scope();
    const at = (x: number, y: number) => {
      const event = s.ctx(x, y);
      return { ...event, deps: { ...event.deps, insert, snap, scene } };
    };
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const h = insertAction.invoker.start(at(0, 0), {
      params: { kind: 'line' },
      behaviors: [
        { onMove: () => ({ start: { x: 0, y: 10 } }) },
        { onMove: () => held ? { current: { x: 42, y: 42 } } : { start: { x: 0, y: 0 } } },
      ],
    });
    h.onMove?.(at(30, 20));
    h.onEnd?.(at(30, 20), 'commit');
    expect(proposals).toContainEqual({ end: 'original' });
    expect(proposals).toContainEqual({ end: 'shifted' });
    expect(commits).toMatchObject([{
      end: { x: 30, y: held ? 30 : 20 },
      landings: { end: held ? 'shifted' : 'original' },
    }]);
  });

  it('keeps the carried extent on a stationary release near an end snap', () => {
    const s = scope();
    const snap: SnapDep = {
      begin: () => ({
        at: (p) => p.x >= 95 ? { point: { x: 100, y: p.y }, held: true, marks: [] } : { point: p, held: false, marks: [] },
        angle: (theta) => ({ theta, marks: [] }),
        end: () => {},
      }),
    };
    const at = (x: number, y: number) => {
      const event = s.ctx(x, y);
      return { ...event, deps: { ...event.deps, snap } };
    };
    if (insertAction.invoker?.timing !== 'ongoing' || insertRepositionAction.invoker?.timing !== 'ongoing') {
      throw new Error('expected ongoing invokers');
    }
    const h = insertAction.invoker.start(at(0, 0), { params: { kind: 'rect' } });
    h.onMove?.(at(50, 20));
    const space = insertRepositionAction.invoker.start(at(50, 20), undefined);
    h.onMove?.(at(98, 20));
    space.onEnd?.(at(98, 20), 'commit');
    h.onEnd?.(at(98, 20), 'commit');
    expect(s.committed[0]?.bounds).toEqual({ x: 48, y: 0, width: 50, height: 20 });
  });

  it('leaves an end a target holds where the target put it', () => {
    const committed: Array<{ extras: InsertExtras }> = [];
    const insert: InsertDep = { commit: (_b, extras) => { committed.push({ extras }); return 'n' as NodeId; } };
    // A target at x = 100, met on the horizontal through the point the end turns about.
    const snap: SnapDep = {
      begin: (req) => ({
        at: (p) => (p.x > 95 && req.origin ? { point: { x: 100, y: req.origin.y }, held: true, marks: [] } : { point: p, held: false, marks: [] }),
        angle: (theta) => ({ theta, marks: [] }),
        end: () => {},
      }),
    };
    const ctx = (x: number, y: number): InvocationCtx => ({
      world: { x, y }, screen: { x, y }, modifiers: { alt: false, ctrl: false, meta: false, shift: true },
      deps: { insert, insertLive: { gesture: null }, snap },
    });
    const lifts: InsertBehavior<unknown> = { onMove: (_g, p) => ({ start: { x: p.start.x, y: 10 } }) };
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const h = insertAction.invoker.start(ctx(0, 0), { params: { kind: 'line' }, behaviors: [lifts] });
    h.onMove?.(ctx(98, 1));
    h.onEnd?.(ctx(98, 1), 'commit');
    const { a, b } = committed[0]!.extras as unknown as { a: InsertPoint; b: InsertPoint };
    expect(a).toEqual({ x: 0, y: 10 });
    expect(b).toEqual({ x: 100, y: 0 });
  });
});

describe('insert: a frame whose inputs change with the pointer still', () => {
  function polygon(s: ReturnType<typeof scope>, params: Record<string, unknown> | (() => Record<string, unknown>)) {
    const seen: Bounds[] = [];
    const watch: InsertBehavior<unknown> = { onMove: (_g, p) => { seen.push({ ...p.bounds }); return undefined; } };
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const h = insertAction.invoker.start(s.ctx(0, 0), { params: params as never, behaviors: [watch] });
    h.onMove?.(s.ctx(40, 0));
    return { h, seen };
  }

  it('carries an explicit center by the displacement the behaviors accepted', () => {
    const s = scope();
    if (insertAction.invoker?.timing !== 'ongoing' || insertRepositionAction.invoker?.timing !== 'ongoing') {
      throw new Error('expected ongoing invokers');
    }
    let shift = 5;
    const offset: InsertBehavior<unknown> = {
      onMove: (_ctx, proposal) => ({ start: { x: proposal.start.x + shift, y: proposal.start.y } }),
    };
    const h = insertAction.invoker.start(s.ctx(0, 0), {
      params: { kind: 'polygon', sides: 4, center: { x: 10, y: 10 } },
      behaviors: [offset],
    });
    h.onMove?.(s.ctx(40, 40));
    const space = insertRepositionAction.invoker.start(s.ctx(40, 40), undefined);
    shift = 8;
    h.onMove?.(s.ctx(60, 40));
    const center = () => (h.overlay!() as InsertPreviewLike & { extras: { center: InsertPoint } }).extras.center;
    expect(center()).toEqual({ x: 33, y: 10 });
    shift = 0;
    h.onMove?.(s.ctx(70, 40));
    expect(center()).toEqual({ x: 35, y: 10 });
    space.onEnd?.(s.ctx(70, 40), 'commit');
    h.onEnd?.(s.ctx(70, 40), 'cancel');
  });

  it('is shaped again when Shift+wheel turns the shape, so the behaviors see the turn before the release', () => {
    const s = scope();
    const { h, seen } = polygon(s, { kind: 'polygon', originMode: 'center', sides: 6 });
    const before = seen.length;
    if (insertRotateAction.invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
    insertRotateAction.invoker.run({ insertLive: s.ctx(0, 0).deps.insertLive } as never, { deltaY: 100 } as never);
    expect(seen.length).toBe(before + 1);
    expect(seen.at(-1)).toEqual(insertPreviewExtent(h.overlay!() as InsertPreviewLike).bounds);
  });

  it('is shaped again at a release after the turn or the params changed', () => {
    const s = scope();
    let sides = 6;
    const { h, seen } = polygon(s, () => ({ kind: 'polygon', originMode: 'center', sides }));
    (s.ctx(0, 0).deps.insertLive!.gesture as InsertLiveGesture).userRotation = 0.3;
    sides = 5;
    h.onEnd?.(s.ctx(40, 0), 'commit');
    const { bounds, extras } = s.committed[0]!;
    expect(seen.at(-1)).toEqual(insertPreviewExtent({ shape: 'polygon', bounds, extras }).bounds);
  });
});
