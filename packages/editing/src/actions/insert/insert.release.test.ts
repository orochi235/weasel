/** How an insert's release ends the gesture, whatever throws on the way. */
import { describe, expect, it } from 'vitest';
import type { InvocationCtx, ModifierState } from '@weasel-js/routing';
import type { NodeId } from '@weasel-js/core';
import type { InsertBehavior, InsertDep, InsertExtras, InsertLive, SnapDep } from '@weasel-js/core/engine';
import { insertAction } from './action';
import { insertRepositionAction } from './repositionAction';

type Bounds = { x: number; y: number; width: number; height: number };

function rig(kind: string, behaviors: InsertBehavior<unknown>[] = [], snap?: SnapDep) {
  let selected: string[] = ['a'];
  const operands = { get: () => selected, clear: () => { selected = []; }, set: (next: readonly string[]) => { selected = [...next]; } };
  const committed: Array<{ bounds: Bounds; extras: InsertExtras }> = [];
  const insert: InsertDep = { commit: (bounds, extras) => { committed.push({ bounds: { ...bounds }, extras }); return 'n' as NodeId; } };
  const insertLive: InsertLive = { gesture: null };
  const at = (x: number, y: number, mods: Partial<ModifierState> = {}): InvocationCtx => ({
    world: { x, y }, screen: { x, y },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false, ...mods },
    drag: { start: { x: 0, y: 0 }, current: { x, y }, delta: { x, y } },
    deps: { insert, insertLive, operands, ...(snap ? { snap } : {}) },
  } as unknown as InvocationCtx);
  if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const handle = insertAction.invoker.start(at(0, 0), { params: { kind }, behaviors });
  return { at, handle, committed, selected: () => selected };
}

describe('insert: the frame a release gets of its own', () => {
  it('commits the last drawn geometry on a release the page never saw, not the point the pointer came back at', () => {
    const box = rig('rect');
    box.handle.onMove!(box.at(40, 30));
    box.handle.onMove!({ ...box.at(300, 200), unseenRelease: true });
    box.handle.onEnd!({ ...box.at(300, 200), unseenRelease: true }, 'commit');
    expect(box.committed[0]?.bounds).toEqual({ x: 0, y: 0, width: 40, height: 30 });
  });

  it('takes the release\'s modifiers when the pointer stood still', () => {
    const box = rig('rect');
    box.handle.onMove!(box.at(40, 30));
    box.handle.onEnd!(box.at(40, 30, { alt: true }), 'commit');
    expect(box.committed[0]!.bounds).toEqual({ x: -40, y: -30, width: 80, height: 60 });

    const line = rig('line');
    line.handle.onMove!(line.at(100, 5));
    line.handle.onEnd!(line.at(100, 5, { shift: true }), 'commit');
    expect((line.committed[0]!.extras as unknown as { b: { y: number } }).b.y).toBeCloseTo(0, 9);
  });

  it('puts the selection back and cancels the behaviors when a behavior throws in it', () => {
    const calls: string[] = [];
    const behavior: InsertBehavior<unknown> = {
      onMove: (ctx) => { if (ctx.pointer.worldX > 50) throw new Error('boom'); },
      onEnd: () => { calls.push('end'); },
      onCancel: () => { calls.push('cancel'); },
      onSettled: (_ctx, committed) => { calls.push(`settled ${committed}`); },
    };
    const r = rig('rect', [behavior]);
    r.handle.onMove!(r.at(40, 30));
    expect(() => r.handle.onEnd!(r.at(60, 30), 'commit')).toThrow('boom');
    expect(r.selected()).toEqual(['a']);
    expect(calls).toEqual(['cancel', 'settled false']);
  });
});

describe('insert: a snap session whose end throws', () => {
  const snap: SnapDep = {
    begin: (req) => ({
      at: (p) => ({ point: p, held: false, marks: [] }),
      angle: (theta) => ({ theta, marks: [] }),
      // The start's own session ends as the drag moves; only the end's is left at the release.
      end: () => { if (req.origin) throw new Error('snap'); },
    }),
  };

  it.each([['commit', true], ['cancel', false]] as const)('still settles the behaviors on %s', (reason, committed) => {
    const settled: boolean[] = [];
    const r = rig('rect', [{ onSettled: (_ctx, c) => { settled.push(c); } }], snap);
    r.handle.onMove!(r.at(40, 30));
    expect(() => r.handle.onEnd!(r.at(40, 30), reason)).toThrow('snap');
    expect(settled).toEqual([committed]);
  });
});

describe('insert: a refused move', () => {
  it('leaves the release behaviors the last accepted input', () => {
    let poison = false;
    let seen: unknown;
    const r = rig('rect', [{
      onMove: () => (poison ? { current: { x: NaN, y: NaN } } : undefined),
      onEnd: (ctx) => { seen = { current: ctx.current, pointer: ctx.pointer.worldX, shift: ctx.modifiers.shift }; return undefined; },
    }]);
    r.handle.onMove!(r.at(40, 30));
    poison = true;
    r.handle.onMove!(r.at(60, 50, { shift: true }));
    r.handle.onEnd!(r.at(60, 50, { shift: true }), 'commit');
    expect(seen).toEqual({ current: { x: 40, y: 30 }, pointer: 40, shift: false });
    expect(r.committed[0]!.bounds).toEqual({ x: 0, y: 0, width: 40, height: 30 });
  });

  it.each(['resize', 'carry'])('shows the accepted snap query again after a %s throws', (mode) => {
    let guide = '';
    const snap: SnapDep = {
      begin: ({ origin }) => ({
        at: (point) => {
          guide = `${origin ? 'end' : 'start'}:${point.x}`;
          return { point, held: false, marks: [] };
        },
        angle: (theta) => ({ theta, marks: [] }),
        end: () => {},
      }),
    };
    const r = rig('line', [{
      onMove: (ctx) => { if (ctx.pointer.worldX > 50) throw new Error('rejected'); },
    }], snap);
    r.handle.onMove!(r.at(40, 30));
    expect(guide).toBe('end:40');
    if (mode === 'carry' && insertRepositionAction.invoker?.timing === 'ongoing') {
      insertRepositionAction.invoker.start(r.at(40, 30), undefined);
    }
    expect(() => r.handle.onMove!(r.at(60, 50))).toThrow('rejected');
    expect(guide).toBe('end:40');
    r.handle.onEnd!(r.at(40, 30), 'cancel');
  });

});
