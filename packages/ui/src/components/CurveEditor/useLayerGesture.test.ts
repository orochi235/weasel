import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createControlEdits, type Edit } from '@weasel-js/ui-input';
import type { ControlPress, ControlRelease, InvocationCtx } from '@weasel-js/routing';
import type { LayerEntry } from './layerHost';
import { NO_MODIFIERS } from './layerCtx';
import type { LayerCtx, LayerGesture } from './layerTypes';
import { useLayerGesture } from './useLayerGesture';

type Item = { v: number } | null;

/** A layer state held by a consumer that writes back every preview, and what it was told. */
function consumer(initial: Item) {
  let value: Item = initial;
  const told = { input: [] as Item[], change: [] as Item[], cancel: 0 };
  const edits = createControlEdits<Item>({
    value: () => value,
    callbacks: () => ({
      onInput: (next) => { value = next; told.input.push(next); },
      onChange: (next) => { value = next; told.change.push(next); },
      onCancel: () => { told.cancel++; },
    }),
    refuses: () => false,
    redraw: () => {},
  });
  return { value: () => value, told, edit: () => edits.begin()! };
}

const ctx = { modifiers: NO_MODIFIERS } as unknown as LayerCtx;
const press = { element: document.body, at: { x: 0, y: 0 }, event: { pointerId: 1 } as PointerEvent } as ControlPress;
const invocation = { modifiers: NO_MODIFIERS } as unknown as InvocationCtx;
const release = (x: number, moved: boolean): ControlRelease => ({ at: { x, y: 0 }, moved, ctx: invocation });
const entry = {} as LayerEntry;

/** A gesture whose state is an item left of x = 50 and none right of it. */
const dropping = (extra: Partial<LayerGesture<Item>> = {}): LayerGesture<Item> => ({
  onMove: (_s, model) => (model.x > 50 ? null : { v: model.x }),
  ...extra,
});

function runner() {
  const { result } = renderHook(() => useLayerGesture({ toModel: ({ clientX }) => ({ x: clientX, y: 0 }), ctxFor: () => ctx }));
  return result;
}

function started(gesture: LayerGesture<Item>, initial: Item = { v: 10 }) {
  const result = runner();
  const c = consumer(initial);
  const edit = c.edit();
  let run!: ReturnType<typeof result.current.start>;
  act(() => { run = result.current.start(entry, press, gesture as LayerGesture<unknown>, edit as Edit<unknown>); });
  return { result, c, edit, run };
}

describe('a layer gesture over a state that may be null', () => {
  it('previews a move to null', () => {
    const { c, run } = started(dropping());
    run.move({ x: 20, y: 0 }, invocation);
    run.move({ x: 80, y: 0 }, invocation);
    expect(c.told.input).toEqual([{ v: 20 }, null]);
    expect(c.value()).toBeNull();
  });

  it('commits null placed by the release itself', () => {
    const { c, run } = started(dropping());
    run.move({ x: 20, y: 0 }, invocation);
    act(() => run.end('commit', release(80, true), 'release'));
    expect(c.told.change).toEqual([null]);
  });

  it('commits null placed by the last move, released where it was', () => {
    const { c, run } = started(dropping());
    run.move({ x: 80, y: 0 }, invocation);
    act(() => run.end('commit', release(80, false), 'release'));
    expect(c.told.change).toEqual([null]);
  });

  it('puts back a null onCancel answers, on Escape and on the editor cancel alike', () => {
    const escape = started(dropping({ onCancel: () => null }));
    escape.run.move({ x: 20, y: 0 }, invocation);
    act(() => escape.run.end('cancel', undefined, 'escape'));
    expect(escape.c.value()).toBeNull();
    expect(escape.c.told.cancel).toBe(1);

    const menu = started(dropping({ onCancel: () => null }));
    menu.run.move({ x: 20, y: 0 }, invocation);
    act(() => menu.result.current.cancel());
    expect(menu.c.value()).toBeNull();
    expect(menu.c.told.cancel).toBe(1);
  });
});

describe('a layer gesture whose own code throws', () => {
  it('closes its edit when onCommit throws at the release, so the layer can open another', () => {
    const { result, c, edit, run } = started(dropping({ onCommit: () => { throw new Error('boom'); } }));
    run.move({ x: 20, y: 0 }, invocation);
    expect(() => act(() => run.end('commit', release(30, true), 'release'))).toThrow('boom');
    expect(edit.open).toBe(false);
    expect(c.told.cancel).toBe(1);
    expect(c.value()).toEqual({ v: 10 });
    expect(result.current.busy()).toBe(false);
  });

  it('closes its edit when the final onMove throws at the release', () => {
    const onMove = vi.fn((_s: Item, model: { x: number }) => {
      if (model.x === 30) throw new Error('boom');
      return { v: model.x };
    });
    const { edit, run } = started({ onMove });
    run.move({ x: 20, y: 0 }, invocation);
    expect(() => act(() => run.end('commit', release(30, true), 'release'))).toThrow('boom');
    expect(edit.open).toBe(false);
  });

  it('cancels when the last move threw and the pointer is released where it was', () => {
    const { c, edit, run } = started({ onMove: (_s, model) => {
      if (model.x === 30) throw new Error('boom');
      return { v: model.x };
    } });
    run.move({ x: 20, y: 0 }, invocation);
    expect(() => run.move({ x: 30, y: 0 }, invocation)).toThrow('boom');
    expect(() => act(() => run.end('commit', release(30, false), 'release'))).toThrow('boom');
    expect(edit.open).toBe(false);
    expect(c.told.change).toEqual([]);
    expect(c.value()).toEqual({ v: 10 });
  });

  it('cancels to where the edit began when onCancel throws, on Escape and on the editor cancel', () => {
    const throwing = dropping({ onCancel: () => { throw new Error('boom'); } });
    const escape = started(throwing);
    escape.run.move({ x: 20, y: 0 }, invocation);
    expect(() => act(() => escape.run.end('cancel', undefined, 'escape'))).toThrow('boom');
    expect(escape.edit.open).toBe(false);
    expect(escape.c.value()).toEqual({ v: 10 });

    const menu = started(throwing);
    menu.run.move({ x: 20, y: 0 }, invocation);
    expect(() => act(() => menu.result.current.cancel())).toThrow('boom');
    expect(menu.edit.open).toBe(false);
    expect(menu.c.value()).toEqual({ v: 10 });
  });
});
