import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createScene, loadScene } from './scene';
import { POSE, type Data, type Layer } from './testing/makeScene';
import type { Op } from '@weasel-js/history';

describe('coalescing (coalesceWindowMs)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  function timedScene() {
    return createScene<Data, Layer>({
      systemLayers: [
        { id: 'background' },
        { id: 'structures' },
        { id: 'plantings' },
      ],
      coalesceWindowMs: 500,
    });
  }

  it('rapid setPose on one node merges into a single entry', () => {
    const s = timedScene();
    const id = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
    const before = s.historyEntries().length; // the add
    s.setPose(id, { x: 1, y: 0, width: 10, height: 10 });
    vi.advanceTimersByTime(100);
    s.setPose(id, { x: 2, y: 0, width: 10, height: 10 });
    vi.advanceTimersByTime(100);
    s.setPose(id, { x: 3, y: 0, width: 10, height: 10 });
    expect(s.historyEntries().length).toBe(before + 1);
    expect(s.get(id)?.pose).toEqual({ x: 3, y: 0, width: 10, height: 10 });
  });

  it('a drag with a stationary frame in the middle lands as one undo entry', () => {
    const s = timedScene();
    const id = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
    const before = s.historyEntries().length;
    s.setPose(id, { x: 1, y: 0, width: 10, height: 10 });
    vi.advanceTimersByTime(100);
    s.setPose(id, { x: 1, y: 0, width: 10, height: 10 }); // the pointer held still
    vi.advanceTimersByTime(100);
    s.setPose(id, { x: 2, y: 0, width: 10, height: 10 });
    expect(s.historyEntries().length).toBe(before + 1);
    s.undo();
    expect(s.get(id)?.pose).toEqual(POSE);
  });

  it('undo of a coalesced entry returns to the pre-burst state; redo to the final', () => {
    const s = timedScene();
    const id = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
    s.setPose(id, { x: 1, y: 0, width: 10, height: 10 });
    vi.advanceTimersByTime(100);
    s.setPose(id, { x: 5, y: 0, width: 10, height: 10 });
    s.undo();
    expect(s.get(id)?.pose).toEqual(POSE);
    s.redo();
    expect(s.get(id)?.pose).toEqual({ x: 5, y: 0, width: 10, height: 10 });
  });

  it('a gap larger than the window starts a new entry', () => {
    const s = timedScene();
    const id = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
    const before = s.historyEntries().length;
    s.setPose(id, { x: 1, y: 0, width: 10, height: 10 });
    vi.advanceTimersByTime(600); // outside the 500ms window
    s.setPose(id, { x: 2, y: 0, width: 10, height: 10 });
    expect(s.historyEntries().length).toBe(before + 2);
    s.undo();
    expect(s.get(id)?.pose).toEqual({ x: 1, y: 0, width: 10, height: 10 });
  });

  it('mutations on different nodes never merge', () => {
    const s = timedScene();
    const a = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
    const b = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'b' } });
    const before = s.historyEntries().length;
    s.setPose(a, { x: 1, y: 0, width: 10, height: 10 });
    s.setPose(b, { x: 1, y: 0, width: 10, height: 10 });
    expect(s.historyEntries().length).toBe(before + 2);
  });

  it('scene.batch entries are always discrete (recordEntry never coalesces)', () => {
    const s = timedScene();
    const id = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
    const before = s.historyEntries().length;
    s.batch('drag', () => { s.setPose(id, { x: 1, y: 0, width: 10, height: 10 }); });
    vi.advanceTimersByTime(100);
    s.batch('drag', () => { s.setPose(id, { x: 2, y: 0, width: 10, height: 10 }); });
    expect(s.historyEntries().length).toBe(before + 2);
  });

  it('a consumer op kind coalesces only through the key it declares', () => {
    const s = timedScene();
    const cell = { x: 0, y: 0 };
    s.registerOp<{ id: string; dx: number }>('nudge', {
      apply: (p) => { cell.x += p.dx; },
      revert: (p) => { cell.x -= p.dx; },
    });
    s.registerOp<{ id: string; from: number; to: number }>('setY', {
      apply: (p) => { cell.y = p.to; },
      revert: (p) => { cell.y = p.from; },
      coalesceKey: (p) => p.id,
    });

    s.recordOp({ kind: 'nudge', payload: { id: 'n', dx: 1 } });
    vi.advanceTimersByTime(100);
    s.recordOp({ kind: 'nudge', payload: { id: 'n', dx: 1 } });
    expect(s.historyEntries()).toHaveLength(2);
    s.undo();
    s.undo();
    expect(cell.x).toBe(0);

    s.recordOp({ kind: 'setY', payload: { id: 'n', from: 0, to: 1 } });
    vi.advanceTimersByTime(100);
    s.recordOp({ kind: 'setY', payload: { id: 'n', from: 1, to: 2 } });
    vi.advanceTimersByTime(100);
    s.recordOp({ kind: 'setY', payload: { id: 'm', from: 2, to: 3 } });
    expect(s.historyEntries()).toHaveLength(2);
    s.undo();
    s.undo();
    expect(cell.y).toBe(0);
  });

  it('a registered op runs with its handler as `this` when recorded alone and through undo and redo', () => {
    const s = timedScene();
    const handler = {
      value: 0,
      apply(p: { to: number }) { this.value = p.to; },
      revert(_p: { to: number }) { this.value = 0; },
    };
    s.registerOp('setValue', handler);
    s.recordOp({ kind: 'setValue', payload: { to: 3 } });
    expect(handler.value).toBe(3);
    s.undo();
    expect(handler.value).toBe(0);
    s.redo();
    expect(handler.value).toBe(3);
  });

  it('two op kinds whose kind and key run together still coalesce apart', () => {
    const s = timedScene();
    const cell = { shape: 0, border: 0 };
    s.registerOp<{ from: number; to: number }>('app:style', {
      apply: (p) => { cell.shape = p.to; },
      revert: (p) => { cell.shape = p.from; },
      coalesceKey: () => 'border:box1',
    });
    s.registerOp<{ from: number; to: number }>('app:style:border', {
      apply: (p) => { cell.border = p.to; },
      revert: (p) => { cell.border = p.from; },
      coalesceKey: () => 'box1',
    });
    s.recordOp({ kind: 'app:style', payload: { from: 0, to: 1 } });
    vi.advanceTimersByTime(100);
    s.recordOp({ kind: 'app:style:border', payload: { from: 0, to: 2 } });
    expect(s.historyEntries()).toHaveLength(2);
    s.undo();
    expect(cell).toEqual({ shape: 1, border: 0 });
  });

  it('loadScene forwards coalesceWindowMs', () => {
    const src = createScene<Data, Layer>({
      systemLayers: [
        { id: 'background' },
        { id: 'structures' },
        { id: 'plantings' },
      ],
    });
    const restored = loadScene(src.toJSON(), { coalesceWindowMs: 500 });
    const id = restored.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
    const before = restored.historyEntries().length;
    restored.setPose(id, { x: 1, y: 0, width: 10, height: 10 });
    vi.advanceTimersByTime(100);
    restored.setPose(id, { x: 2, y: 0, width: 10, height: 10 });
    expect(restored.historyEntries().length).toBe(before + 1);
  });
});

describe('coalescing bare registered ops while an edit pass listens', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  function colorScene(coalesceWindowMs: number) {
    const s = createScene<Data, Layer>({ systemLayers: [{ id: 'background' }, { id: 'structures' }, { id: 'plantings' }], coalesceWindowMs });
    const color = { value: 'white' };
    s.registerOp<{ from: string; to: string }>('app:color', {
      apply: ({ to }) => { color.value = to; },
      revert: ({ from }) => { color.value = from; },
      coalesceKey: () => 'color',
    });
    const paint = (from: string, to: string) => s.recordOp({ kind: 'app:color', payload: { from, to } });
    return { s, color, paint };
  }

  it('merges two inside the window under an idle pass, as without one', () => {
    const { s, color, paint } = colorScene(500);
    s.addEditPass(() => null);
    paint('white', 'red');
    vi.advanceTimersByTime(100);
    paint('red', 'blue');
    expect(s.history.undoDepth()).toBe(1);
    s.undo();
    expect(color.value).toBe('white');
  });

  it('keeps them apart with the window at 0', () => {
    const { s, paint } = colorScene(0);
    s.addEditPass(() => null);
    paint('white', 'red');
    paint('red', 'blue');
    expect(s.history.undoDepth()).toBe(2);
  });

  it('keeps them apart when the pass adds an unkeyed op', () => {
    const { s, paint } = colorScene(500);
    const cell = { n: 0 };
    const bump = (by: number): Op => ({ apply: () => { cell.n += by; }, invert: () => bump(-by) });
    s.addEditPass(() => [bump(1)]);
    paint('white', 'red');
    vi.advanceTimersByTime(100);
    paint('red', 'blue');
    expect(s.history.undoDepth()).toBe(2);
    expect(cell.n).toBe(2);
  });
});
