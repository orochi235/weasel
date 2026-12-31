import { describe, expect, it } from 'vitest';
import type { InvocationCtx, NodeId } from '@weasel-js/routing';
import type { InsertBehavior, InsertDep } from '@weasel-js/core/engine';
import { createScene, defaultCommitAdapter } from '@weasel-js/core/engine';
import * as ops from '@weasel-js/core/ops';
import type { Op } from '@weasel-js/history';
import { insertAction } from './action';

describe('insert: a behavior that answers with a selection', () => {
  it('leaves its selection standing, and undo puts back the one the press cleared', () => {
    const scene = createScene({ systemLayers: [{ id: 'main' }] });
    let sel: string[] = ['a'];
    const operands = { get: () => sel, clear: () => { sel = []; }, set: (next: readonly string[]) => { sel = [...next]; } };
    const insert: InsertDep = { commit: () => 'n' as NodeId };
    const ctx = (x: number, y: number): InvocationCtx => ({
      world: { x, y }, screen: { x, y }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { insert, scene, operands },
    } as unknown as InvocationCtx);
    const selects: InsertBehavior<unknown> = { onEnd: () => [ops.setSelection({ from: [], to: ['x'] })] };
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const h = insertAction.invoker.start(ctx(0, 0), { params: { kind: 'rect' }, behaviors: [selects] });
    h.onMove?.(ctx(20, 20));
    h.onEnd?.(ctx(20, 20), 'commit');
    expect(sel).toEqual(['x']);
    scene.undo();
    expect(sel).toEqual(['a']);
  });
});

describe("insert: a behavior's labeled ops", () => {
  it('name the entry the same with and without a prior selection to clear', () => {
    for (const prior of [[], ['a']]) {
      const scene = createScene({ systemLayers: [{ id: 'main' }] });
      let sel: string[] = [...prior];
      const operands = { get: () => sel, clear: () => { sel = []; }, set: (next: readonly string[]) => { sel = [...next]; } };
      const insert: InsertDep = { commit: () => 'n' as NodeId };
      const ctx = (x: number, y: number): InvocationCtx => ({
        world: { x, y }, screen: { x, y }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
        deps: { insert, scene, operands },
      } as unknown as InvocationCtx);
      const badge = { id: 'badge', kind: 'mark', parent: null, layer: 'main', pose: { x: 0, y: 0, width: 4, height: 4 }, data: {} };
      const creates: InsertBehavior<unknown> = { onEnd: () => [ops.insert({ node: badge as never, label: 'Create badge' })] };
      if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
      const h = insertAction.invoker.start(ctx(0, 0), { params: { kind: 'rect' }, behaviors: [creates] });
      h.onMove?.(ctx(20, 20));
      h.onEnd?.(ctx(20, 20), 'commit');
      expect(scene.historyEntries().at(-1)?.label).toBe('Create badge');
    }
  });
});

describe('insert: a behavior batch the scene refuses through applyOps', () => {
  it('settles as not committed and puts the cleared selection back', () => {
    const scene = createScene({ systemLayers: [{ id: 'main' }] });
    scene.add({ kind: 'group', id: 'box' as NodeId, layer: 'main', pose: { x: 0, y: 0, width: 50, height: 50 }, data: null } as never);
    scene.setArrivalHandler(() => null);
    let sel: string[] = ['a'];
    const operands = { get: () => sel, clear: () => { sel = []; }, set: (next: readonly string[]) => { sel = [...next]; } };
    const adapter = defaultCommitAdapter(scene as never);
    const applyOps = (o: Op[], label: string) => scene.applyBatch(o, label, adapter);
    const ctx = (x: number, y: number): InvocationCtx => ({
      world: { x, y }, screen: { x, y }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { insert: { commit: () => 'n' as NodeId }, scene, operands, applyOps },
    } as unknown as InvocationCtx);
    const child = { id: 'c', kind: 'mark', parent: 'box', layer: 'main', pose: { x: 0, y: 0, width: 4, height: 4 }, data: {} };
    const settled: boolean[] = [];
    const into: InsertBehavior<unknown> = {
      onEnd: () => [ops.insert({ node: child as never })],
      onSettled: (_ctx, committed) => { settled.push(committed); },
    };
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const h = insertAction.invoker.start(ctx(0, 0), { params: { kind: 'rect' }, behaviors: [into] });
    h.onMove?.(ctx(20, 20));
    h.onEnd?.(ctx(20, 20), 'commit');
    expect(scene.get('c' as NodeId)).toBeUndefined();
    expect(settled).toEqual([false]);
    expect(sel).toEqual(['a']);
  });
});

describe('insert: a press whose setup throws', () => {
  it('puts the selection back and ends the start\'s snap session', () => {
    let sel: string[] = ['a'];
    const operands = { get: () => sel, clear: () => { sel = []; }, set: (next: readonly string[]) => { sel = [...next]; } };
    let open = 0;
    const snap = {
      begin: () => {
        open++;
        return { at: (p: { x: number; y: number }) => ({ point: p, marks: [] }), angle: (theta: number) => ({ theta, marks: [] }), end: () => { open--; } };
      },
    };
    const ctx = { world: { x: 0, y: 0 }, screen: { x: 0, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { insert: { commit: () => 'n' as NodeId }, operands, snap } } as unknown as InvocationCtx;
    const throws: InsertBehavior<unknown> = { onStart: () => { throw new Error('boom'); } };
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const invoker = insertAction.invoker;
    expect(() => invoker.start(ctx, { params: { kind: 'rect' }, behaviors: [throws] })).toThrow('boom');
    expect(sel).toEqual(['a']);
    expect(open).toBe(0);
  });

  it('puts the selection back when picking the parent throws', () => {
    let sel: string[] = ['a'];
    const operands = { get: () => sel, clear: () => { sel = []; }, set: (next: readonly string[]) => { sel = [...next]; } };
    const ctx = { world: { x: 0, y: 0 }, screen: { x: 0, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { insert: { commit: () => 'n' as NodeId }, operands, scene: createScene({ systemLayers: [{ id: 'main' }] }), insertInto: { get: () => { throw new Error('boom'); } } } } as unknown as InvocationCtx;
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const invoker = insertAction.invoker;
    expect(() => invoker.start(ctx, { params: { kind: 'rect' } })).toThrow('boom');
    expect(sel).toEqual(['a']);
  });

  it('puts the selection back and ends the snap session when the snap throws', () => {
    let sel: string[] = ['a'];
    const operands = { get: () => sel, clear: () => { sel = []; }, set: (next: readonly string[]) => { sel = [...next]; } };
    let open = 0;
    const snap = {
      begin: () => {
        open++;
        return { at: () => { throw new Error('boom'); }, angle: (theta: number) => ({ theta, marks: [] }), end: () => { open--; } };
      },
    };
    const ctx = { world: { x: 0, y: 0 }, screen: { x: 0, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { insert: { commit: () => 'n' as NodeId }, operands, snap } } as unknown as InvocationCtx;
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const invoker = insertAction.invoker;
    expect(() => invoker.start(ctx, { params: { kind: 'rect' } })).toThrow('boom');
    expect(sel).toEqual(['a']);
    expect(open).toBe(0);
  });

  it('cancels and settles a behavior that started when the start snap fails to end', () => {
    const heard: string[] = [];
    const guide: InsertBehavior<unknown> = {
      onStart: (g) => { heard.push('start'); g.start = { x: g.start.x + 5, y: g.start.y }; },
      onCancel: () => { heard.push('cancel'); },
      onSettled: (_g, committed) => { heard.push(`settled ${committed}`); },
    };
    const snap = {
      begin: () => ({
        at: (p: { x: number; y: number }) => ({ point: p, held: false }),
        angle: (theta: number) => ({ theta, marks: [] }),
        end: () => { throw new Error('end boom'); },
      }),
    };
    const ctx = { world: { x: 0, y: 0 }, screen: { x: 0, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { insert: { commit: () => 'n' as NodeId }, snap } } as unknown as InvocationCtx;
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const invoker = insertAction.invoker;
    expect(() => invoker.start(ctx, { params: { kind: 'rect' }, behaviors: [guide] })).toThrow('end boom');
    expect(heard).toEqual(['start', 'cancel', 'settled false']);
  });
});

