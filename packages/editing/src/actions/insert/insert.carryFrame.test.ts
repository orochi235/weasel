/** An insert's moves as transactions, and Space carrying the last accepted frame. */
import { describe, expect, it } from 'vitest';
import type { InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import type { InsertBehavior, InsertDep, InsertEnds, InsertExtras, InsertLive, SnapDep } from '@weasel-js/core/engine';
import { createScene } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import { gridSnapSourceForTests as gridSource, snapSessionDepForTests as sessionDep } from '@weasel-js/core/test-seams';
import { insertAction } from './action';
import { insertRepositionAction } from './repositionAction';

type Bounds = { x: number; y: number; width: number; height: number };
type Keys = { alt?: boolean; shift?: boolean };

/** A target on the vertical x = 43, which holds an end it takes and lands it on a port. */
const port: SnapDep = {
  begin: () => ({
    at: (p) => (Math.abs(p.x - 43) < 3 ? { point: { x: 43, y: p.y }, held: true, marks: [], landing: { port: 'p' } } : { point: p, held: false, marks: [] }),
    angle: (theta) => ({ theta, marks: [] }),
    end: () => {},
  }),
};

function rig(snap?: SnapDep) {
  const committed: Array<{ bounds: Bounds; extras: InsertExtras; ends: InsertEnds | undefined }> = [];
  const insert: InsertDep = {
    commit: (bounds, extras, ends) => { committed.push({ bounds: { ...bounds }, extras, ends }); return 'n' as NodeId; },
  };
  const insertLive: InsertLive = { gesture: null };
  const at = (x: number, y: number, keys: Keys = {}): InvocationCtx => ({
    world: { x, y }, screen: { x, y },
    modifiers: { alt: keys.alt ?? false, ctrl: false, meta: false, shift: keys.shift ?? false },
    deps: { insert, insertLive, ...(snap ? { snap } : {}) },
    // A release reads its drag to decide whether to shape the frame again.
    drag: { start: { x, y }, current: { x, y }, delta: { x: 0, y: 0 } },
  });
  const draw = (x: number, y: number, params: Record<string, unknown>, behaviors: InsertBehavior<unknown>[] = []): OngoingHandle => {
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    return insertAction.invoker.start(at(x, y), { params, ...(behaviors.length ? { behaviors } : {}) });
  };
  const space = (): OngoingHandle => {
    if (insertRepositionAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    return insertRepositionAction.invoker.start(at(0, 0), undefined);
  };
  return { committed, at, draw, space };
}

describe('insert: a move that is dropped or throws', () => {
  it('aborts a release at the point of a final move that threw, when it throws again', () => {
    const r = rig();
    let poison = false;
    const b: InsertBehavior<unknown> = { onMove: () => { if (poison) throw new Error('boom'); return undefined; } };
    const h = r.draw(10, 10, { kind: 'rect' }, [b]);
    h.onMove?.(r.at(60, 40));
    poison = true;
    expect(() => h.onMove?.(r.at(80, 50))).toThrow('boom');
    expect(() => h.onEnd?.(r.at(80, 50), 'commit')).toThrow('boom');
    expect(r.committed).toEqual([]);
  });

  it("keeps the last accepted end's landing when a later move is dropped", () => {
    const r = rig(port);
    let poison = false;
    const b: InsertBehavior<unknown> = { onMove: () => (poison ? { current: { x: NaN, y: NaN } } : undefined) };
    const h = r.draw(0, 20, { kind: 'line' }, [b]);
    h.onMove?.(r.at(44, 20));
    poison = true;
    h.onMove?.(r.at(80, 20));
    h.onEnd?.(r.at(80, 20), 'commit');
    expect(r.committed[0]?.ends?.landings).toEqual({ end: { port: 'p' } });
    expect(r.committed[0]?.extras).toMatchObject({ b: { x: 43, y: 20 } });
  });

  it('leaves the site where the last accepted frame put it when a carry frame is refused', () => {
    const r = rig();
    let poison = false;
    const b: InsertBehavior<unknown> = { onMove: () => (poison ? { start: { x: NaN, y: NaN } } : undefined) };
    const h = r.draw(10, 10, { kind: 'rect' }, [b]);
    h.onMove?.(r.at(60, 40));
    const s = r.space();
    poison = true;
    h.onMove?.(r.at(90, 70));
    poison = false;
    s.onEnd?.(r.at(90, 70), 'commit');
    h.onEnd?.(r.at(90, 70), 'commit');
    expect(r.committed[0]?.bounds).toEqual({ x: 10, y: 10, width: 50, height: 30 });
    expect(r.committed[0]?.ends?.site).toEqual({ x: 10, y: 10 });
  });

  it.each(['refused', 'thrown'] as const)('carries the whole distance from the last accepted frame after a %s carry frame', (how) => {
    const r = rig();
    let poison = false;
    const b: InsertBehavior<unknown> = {
      onMove: () => {
        if (!poison) return undefined;
        if (how === 'thrown') throw new Error('boom');
        return { start: { x: NaN, y: NaN } };
      },
    };
    const h = r.draw(10, 10, { kind: 'rect' }, [b]);
    h.onMove?.(r.at(60, 40));
    const s = r.space();
    poison = true;
    if (how === 'thrown') expect(() => h.onMove?.(r.at(90, 70))).toThrow('boom');
    else h.onMove?.(r.at(90, 70));
    poison = false;
    h.onMove?.(r.at(100, 80));
    s.onEnd?.(r.at(100, 80), 'commit');
    h.onEnd?.(r.at(100, 80), 'commit');
    expect(r.committed[0]?.bounds).toEqual({ x: 50, y: 50, width: 50, height: 30 });
    expect(r.committed[0]?.ends?.site).toEqual({ x: 50, y: 50 });
  });
});

describe('insert: Space carries the last accepted frame', () => {
  it('keeps the size of a shape whose end a target held', () => {
    const r = rig(port);
    const rounds: InsertBehavior<unknown> = { onMove: (_g, p) => ({ current: { x: Math.round(p.current.x / 10) * 10, y: p.current.y } }) };
    const h = r.draw(0, 0, { kind: 'rect' }, [rounds]);
    h.onMove?.(r.at(44, 20));
    r.space();
    h.onMove?.(r.at(46, 22));
    h.onEnd?.(r.at(46, 22), 'commit');
    expect(r.committed[0]?.bounds).toEqual({ x: 2, y: 2, width: 43, height: 20 });
  });

  it('keeps the extent a behavior gave the shape', () => {
    const r = rig();
    const guide: InsertBehavior<unknown> = { onMove: () => ({ current: { x: 60, y: 40 } }) };
    const h = r.draw(10, 10, { kind: 'rect' }, [guide]);
    h.onMove?.(r.at(58, 40));
    r.space();
    h.onMove?.(r.at(68, 40));
    h.onEnd?.(r.at(68, 40), 'commit');
    expect(r.committed[0]?.bounds).toEqual({ x: 20, y: 10, width: 50, height: 30 });
  });

  it('keeps the size when Alt goes down partway through', () => {
    const r = rig();
    const h = r.draw(0, 0, { kind: 'rect' });
    h.onMove?.(r.at(50, 30));
    r.space();
    h.onMove?.(r.at(60, 30, { alt: true }));
    h.onEnd?.(r.at(60, 30, { alt: true }), 'commit');
    expect(r.committed[0]?.bounds).toEqual({ x: 10, y: 0, width: 50, height: 30 });
  });

  it("keeps the end's landing across a carry that does not move the shape", () => {
    const r = rig(port);
    const h = r.draw(0, 20, { kind: 'line' });
    h.onMove?.(r.at(44, 20, { shift: true }));
    r.space();
    // Shift let go at the release: a carry of no distance.
    h.onEnd?.(r.at(44, 20), 'commit');
    expect(r.committed[0]?.ends?.landings).toEqual({ end: { port: 'p' } });
  });

  it("drops the end's landing once the carry moves the shape", () => {
    const r = rig(port);
    const h = r.draw(0, 20, { kind: 'line' });
    h.onMove?.(r.at(44, 20));
    r.space();
    h.onMove?.(r.at(54, 20));
    h.onEnd?.(r.at(54, 20), 'commit');
    expect(r.committed[0]?.ends?.landings).toBeUndefined();
    expect(r.committed[0]?.extras).toMatchObject({ a: { x: 10, y: 20 }, b: { x: 53, y: 20 } });
  });

  it('resumes resizing from the carried end, on a grid', () => {
    const r = rig(sessionDep(createScene({ systemLayers: [{ id: 'main' }] }) as never, [gridSource(10)]));
    const h = r.draw(0, 0, { kind: 'rect' });
    h.onMove?.(r.at(34, 20));
    const s = r.space();
    h.onMove?.(r.at(47, 30));
    s.onEnd?.(r.at(47, 30), 'commit');
    h.onMove?.(r.at(48, 30));
    expect(r.committed).toEqual([]);
    h.onEnd?.(r.at(48, 30), 'commit');
    expect(r.committed[0]?.bounds).toEqual({ x: 10, y: 10, width: 30, height: 20 });
  });

  it('changes nothing on a resume with no pointer motion', () => {
    const r = rig();
    const h = r.draw(0, 0, { kind: 'rect' });
    h.onMove?.(r.at(50, 30));
    const s = r.space();
    h.onMove?.(r.at(70, 40));
    s.onEnd?.(r.at(70, 40), 'commit');
    h.onMove?.(r.at(70, 40));
    h.onEnd?.(r.at(70, 40), 'commit');
    expect(r.committed[0]?.bounds).toEqual({ x: 20, y: 10, width: 50, height: 30 });
  });

  it("moves a behavior's start answer with the whole shape, and ignores its end answer", () => {
    const r = rig();
    let carrying = false;
    const b: InsertBehavior<unknown> = {
      onMove: (_g, p) => (carrying ? { start: { x: p.start.x, y: p.start.y + 5 }, current: { x: 0, y: 0 } } : undefined),
    };
    const h = r.draw(0, 0, { kind: 'rect' }, [b]);
    h.onMove?.(r.at(50, 30));
    r.space();
    carrying = true;
    h.onMove?.(r.at(60, 30));
    h.onEnd?.(r.at(60, 30), 'commit');
    expect(r.committed[0]?.bounds).toEqual({ x: 10, y: 5, width: 50, height: 30 });
  });

  it('carries an explicit polygon center with the shape', () => {
    const r = rig();
    const h = r.draw(0, 0, { kind: 'polygon', sides: 6, center: { x: 100, y: 100 }, radius: 20 });
    h.onMove?.(r.at(30, 30));
    r.space();
    h.onMove?.(r.at(70, 30));
    h.onEnd?.(r.at(70, 30), 'commit');
    expect(r.committed[0]?.extras).toMatchObject({ center: { x: 140, y: 100 } });
  });
});
