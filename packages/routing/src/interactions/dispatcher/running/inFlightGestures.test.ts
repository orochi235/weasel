import { describe, expect, it, vi } from 'vitest';
import type { Action } from '../../actions/action';
import { createInFlightGestures, isEmptyOngoingHandle } from './inFlightGestures';

const action = { id: 'a', label: 'a', activeCursor: 'grabbing' } as unknown as Action;

describe('the in-flight cursor', () => {
  it("is the handle's own cursor, read each time it is asked", () => {
    const g = createInFlightGestures();
    let spec = 'move';
    g.open('g1', { cursor: () => spec }, null, { action });
    expect(g.cursor()).toBe('move');
    spec = 'crosshair';
    expect(g.cursor()).toBe('crosshair');
  });

  it("falls back to the action's when the handle has none to give", () => {
    const g = createInFlightGestures();
    g.open('g1', { cursor: () => undefined }, null, { action });
    expect(g.cursor()).toBe('grabbing');
  });
});

describe('isEmptyOngoingHandle', () => {
  it('is true only for a handle with nothing the dispatcher or canvas reads', () => {
    expect(isEmptyOngoingHandle({})).toBe(true);
    expect(isEmptyOngoingHandle({ autoPan: true })).toBe(true);
  });

  it.each([
    ['onWheel', { onWheel: () => true }],
    ['cursor', { cursor: () => 'ew-resize' }],
    ['subscribe', { subscribe: () => () => {} }],
    ['previewData', { previewData: () => ({ base: undefined, value: null }) }],
    ['previewRemoves', { previewRemoves: () => ['node'] }],
    ['previewOpaqueIds', { previewOpaqueIds: () => null }],
    ['kind', { kind: 'scrub' }],
  ])('counts a handle with only %s as engaged', (_name, handle) => {
    expect(isEmptyOngoingHandle(handle)).toBe(false);
  });
});

describe('taking every gesture out of flight', () => {
  it('goes on past a handle whose unsubscribe throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const g = createInFlightGestures();
    const second = vi.fn();
    g.open('g1', { subscribe: () => () => { throw new Error('unsubscribe failed'); } }, null);
    g.open('g2', { subscribe: () => second }, null);
    expect(g.takeAll().map(([id]) => id)).toEqual(['g1', 'g2']);
    expect(second).toHaveBeenCalledOnce();
    expect(g.handles.size).toBe(0);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('"g1" threw on unsubscribe'), expect.any(Error));
    error.mockRestore();
  });

  it('hands each handle out once when an unsubscribe takes every gesture again', () => {
    const g = createInFlightGestures();
    let nested: string[] = [];
    g.open('g1', { subscribe: () => () => { nested = g.takeAll().map(([id]) => id); } }, null);
    g.open('g2', { subscribe: () => () => {} }, null);
    const outer = g.takeAll().map(([id]) => id);
    expect([...outer, ...nested].sort()).toEqual(['g1', 'g2']);
    expect(g.handles.size).toBe(0);
  });
});

describe('opening a handle whose subscription is told at once', () => {
  it('leaves nothing behind when a listener takes it out of flight meanwhile', () => {
    const g: ReturnType<typeof createInFlightGestures> = createInFlightGestures(() => { g.takeAll(); });
    const off = vi.fn();
    const opened = g.open('g1', { subscribe: (changed) => { changed(); return off; } }, 'owner');
    expect(opened).toBe(false);
    expect(off).toHaveBeenCalledOnce();
    expect(g.handles.size).toBe(0);
    expect(g.engagedOwners().size).toBe(0);
  });

  it('takes it out of flight again when its subscription throws', () => {
    const g = createInFlightGestures();
    expect(() => g.open('g1', { subscribe: () => { throw new Error('subscribe failed'); } }, 'owner')).toThrow();
    expect(g.handles.size).toBe(0);
    expect(g.engagedOwners().size).toBe(0);
  });
});
