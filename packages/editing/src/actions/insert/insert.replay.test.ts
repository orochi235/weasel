import { describe, expect, it } from 'vitest';
import type { InvocationCtx, OngoingInvoker } from '@weasel-js/routing';
import type { NodeId } from '@weasel-js/core';
import type { InsertDep } from '@weasel-js/core/engine';
import { createScene } from '@weasel-js/core/engine';
import { insertAction } from './action';
import { insertParams, POLYGON_INSERT_PARAMS, STAR_INSERT_PARAMS } from './params';

function dep(): InsertDep & { extras: Record<string, unknown>[] } {
  const extras: Record<string, unknown>[] = [];
  return { extras, commit: (_bounds, e) => { extras.push(e as never); return 'n' as NodeId; } };
}

const ctx = (insert: InsertDep, x: number, y: number): InvocationCtx => ({
  world: { x, y }, screen: { x, y }, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps: { insert },
});

describe('insert as the last operation', () => {
  it('shows a polygon\'s sides and a star\'s points and inner radius, and nothing for another kind', () => {
    expect(insertParams({ kind: 'polygon' })).toBe(POLYGON_INSERT_PARAMS);
    expect(insertParams({ kind: 'star' })).toBe(STAR_INSERT_PARAMS);
    expect(insertParams({ kind: 'rect' })).toBeNull();
  });

  it('replays the drag with the params it is handed, in the same place', () => {
    const insert = dep();
    const invoker = insertAction.invoker as OngoingInvoker;
    const handle = invoker.start(ctx(insert, 0, 0), { params: { kind: 'polygon', sides: 6 } });
    handle.onMove!(ctx(insert, 40, 30));
    handle.onEnd!(ctx(insert, 40, 30), 'commit');
    handle.replay!({ kind: 'polygon', sides: 9 });
    expect(insert.extras.map((e) => e.sides)).toEqual([6, 9]);
    expect(insert.extras[1].rotation).toBe(insert.extras[0].rotation);
  });

  it('answers false from a replay its dep declines', () => {
    const insert = dep();
    const declining: InsertDep = { commit: (b, e, en, sel) => ((e as { sides?: number }).sides === 3 ? null : insert.commit(b, e, en, sel)) };
    const invoker = insertAction.invoker as OngoingInvoker;
    const handle = invoker.start(ctx(declining, 0, 0), { params: { kind: 'polygon', sides: 6 } });
    handle.onMove!(ctx(declining, 40, 30));
    handle.onEnd!(ctx(declining, 40, 30), 'commit');
    expect(handle.replay!({ kind: 'polygon', sides: 3 })).toBe(false);
    expect(handle.replay!({ kind: 'polygon', sides: 8 })).toBeUndefined();
    expect(insert.extras.map((e) => e.sides)).toEqual([6, 8]);
  });

  it('replays into the container the drag landed in, not the one insertInto names since', () => {
    const scene = createScene({ systemLayers: [{ id: 'main' }] });
    const pose = { x: 0, y: 0, width: 100, height: 100 };
    const a = scene.add({ kind: 'group', layer: 'main', pose, data: {} } as never);
    const b = scene.add({ kind: 'group', layer: 'main', pose, data: {} } as never);
    let into: string = a;
    const parents: unknown[] = [];
    const insert: InsertDep = { commit: (_b, _e, ends) => { parents.push(ends?.parent); return 'n' as NodeId; } };
    const at = (x: number, y: number): InvocationCtx => ({
      world: { x, y }, screen: { x, y }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { insert, scene, insertInto: { get: () => into } },
    } as unknown as InvocationCtx);
    const invoker = insertAction.invoker as OngoingInvoker;
    const handle = invoker.start(at(10, 10), { params: { kind: 'polygon', sides: 6 } });
    handle.onMove!(at(40, 30));
    handle.onEnd!(at(40, 30), 'commit');
    into = b;
    handle.replay!({ kind: 'polygon', sides: 9 });
    expect(parents).toEqual([undefined, a]);
  });

  it('does not replay a drag that behaviors answer', () => {
    const insert = dep();
    const invoker = insertAction.invoker as OngoingInvoker;
    const handle = invoker.start(ctx(insert, 0, 0), { params: { kind: 'polygon' }, behaviors: [{}] });
    expect(handle.replay).toBeUndefined();
  });
});
