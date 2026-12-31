import { describe, expect, it, vi } from 'vitest';
import type { InvocationCtx, NodeId } from '@weasel-js/routing';
import type { InsertBehavior, InsertDep } from '@weasel-js/core/engine';
import { createScene } from '@weasel-js/core/engine';
import * as ops from '@weasel-js/core/ops';
import type { Op } from '@weasel-js/history';
import { insertAction } from './action';

function drag(deps: Record<string, unknown>, behaviors: InsertBehavior<unknown>[], reason: 'commit' | 'cancel') {
  let sel: string[] = ['a'];
  const operands = { get: () => sel, clear: () => { sel = []; }, set: (next: readonly string[]) => { sel = [...next]; } };
  const insert: InsertDep = { commit: () => 'n' as NodeId };
  const ctx = (x: number, y: number): InvocationCtx => ({
    world: { x, y }, screen: { x, y }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: { insert, operands, ...deps },
  } as unknown as InvocationCtx);
  if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const h = insertAction.invoker.start(ctx(0, 0), { params: { kind: 'rect' }, behaviors });
  h.onMove?.(ctx(20, 20));
  let error: unknown;
  try { h.onEnd?.(ctx(20, 20), reason); } catch (err) { error = err; }
  return { sel: () => sel, error };
}

describe('insert: a chain of behaviors', () => {
  it('reads one current point in ctx.current and in what is proposed', () => {
    const seen: unknown[] = [];
    const rounds: InsertBehavior<unknown> = { onMove: () => ({ current: { x: 30, y: 10 } }) };
    const watches: InsertBehavior<unknown> = {
      onMove: (ctx, proposed) => { seen.push(ctx.current, proposed.current); },
    };
    drag({}, [rounds, watches], 'commit');
    // The move's frame, then the release's.
    expect(seen).toEqual(Array(4).fill({ x: 30, y: 10 }));
  });
});

describe('insert: ctx.start', () => {
  it('is the unshaped start on every move, and the start the shape is drawn from at the release', () => {
    const seen: unknown[] = [];
    const shifts: InsertBehavior<unknown> = {
      onMove: (ctx, { start }) => {
        seen.push(ctx.start);
        return { start: { x: start.x + 5, y: start.y } };
      },
      onEnd: (ctx) => { seen.push(ctx.start); return undefined; },
    };
    const deps = { insert: { commit: (bounds: { x: number }) => { seen.push(bounds.x); return 'n' as NodeId; } } };
    drag(deps, [shifts], 'commit');
    expect(seen).toEqual([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 5, y: 0 }, 5]);
  });
});

describe('insert: how a behavior ends the draw', () => {
  it('puts the selection back when a behavior throws on cancel', () => {
    const throws: InsertBehavior<unknown> = { onCancel: () => { throw new Error('boom'); } };
    const { sel, error } = drag({ scene: createScene({ systemLayers: [{ id: 'main' }] }) }, [throws], 'cancel');
    expect((error as Error).message).toBe('boom');
    expect(sel()).toEqual(['a']);
  });

  it('puts the selection back when a behavior claims the release with no ops', () => {
    const settled = vi.fn();
    const empty: InsertBehavior<unknown> = { onEnd: () => [], onSettled: (_ctx, committed) => settled(committed) };
    const { sel, error } = drag({ scene: createScene({ systemLayers: [{ id: 'main' }] }) }, [empty], 'commit');
    expect(error).toBeUndefined();
    expect(sel()).toEqual(['a']);
    expect(settled).toHaveBeenCalledWith(false);
  });

  it('hands a behavior\'s ops to applyOps when the canvas has no scene', () => {
    const applied: Op[][] = [];
    const applyOps = (o: Op[]) => { applied.push(o); };
    const answer = ops.setSelection({ from: [], to: ['x'] });
    const answers: InsertBehavior<unknown> = { onEnd: () => [answer] };
    const { error } = drag({ applyOps }, [answers], 'commit');
    expect(error).toBeUndefined();
    expect(applied).toHaveLength(1);
    expect(applied[0]).toContain(answer);
  });

  it('warns, and puts the selection back, when a behavior\'s ops have nowhere to go', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const answers: InsertBehavior<unknown> = { onEnd: () => [ops.setSelection({ from: [], to: ['x'] })] };
    const { sel } = drag({}, [answers], 'commit');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(sel()).toEqual(['a']);
    warn.mockRestore();
  });
});

describe('insert: ctx.adapter', () => {
  it('is absent when the insert runs with no scene, and reads the scene when there is one', () => {
    const seen: boolean[] = [];
    const reads: InsertBehavior<unknown> = {
      onStart: (ctx) => { seen.push(ctx.adapter !== undefined); },
      onEnd: (ctx) => { seen.push(ctx.adapter?.getChildren(null) !== undefined); return undefined; },
    };
    drag({}, [reads], 'commit');
    expect(seen).toEqual([false, false]);
    seen.length = 0;
    drag({ scene: createScene({ systemLayers: [{ id: 'main' }] }) }, [reads], 'commit');
    expect(seen).toEqual([true, true]);
  });
});
