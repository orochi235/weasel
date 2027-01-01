import { describe, expect, it, vi } from 'vitest';
import { createPaintedCursorState, type PaintedCursor } from './paintedCursorState';

const ring: PaintedCursor = { kind: 'painted', glyph: 'brush', angle: 0, worldRadius: 10 };

describe('createPaintedCursorState', () => {
  it('paints the base, and an override over it', () => {
    const state = createPaintedCursorState();
    state.setBase(ring);
    state.setPointer(4, 5);
    expect(state.current()).toEqual({ cursor: ring, at: { x: 4, y: 5 } });
    const turned = { ...ring, angle: 1 };
    state.setOverride(turned);
    expect(state.current()?.cursor).toEqual(turned);
    state.setOverride(null);
    expect(state.current()?.cursor).toEqual(ring);
  });

  it("keeps each writer's override apart: the last one written shows, and clearing one withdraws only its own", () => {
    const state = createPaintedCursorState();
    state.setBase(ring);
    state.setPointer(4, 5);
    const [a, b] = [{}, {}];
    const turned = { ...ring, angle: 1 };
    state.setOverride(turned);
    state.setOverride('none', a);
    state.setOverride({ ...ring, angle: 2 }, b);
    expect(state.getOverride()).toEqual({ ...ring, angle: 2 });
    expect(state.getOverride(a)).toBe('none');
    state.setOverride(null, b);
    expect(state.getOverride()).toBe('none');
    state.setOverride(null);
    expect(state.getOverride()).toBe('none');
    state.setOverride(null, a);
    expect(state.current()?.cursor).toEqual(ring);
    state.setOverride(turned, a);
    state.setOverride('none');
    state.setOverride(turned, a);
    expect(state.getOverride()).toEqual(turned);
    const changed = vi.fn();
    state.subscribe(changed);
    state.clearOverrides();
    expect([state.getOverride(), state.getOverride(a)]).toEqual([null, null]);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it("paints nothing under a 'none' override, the base included", () => {
    const state = createPaintedCursorState();
    state.setBase(ring);
    state.setPointer(4, 5);
    const changed = vi.fn();
    state.subscribe(changed);
    state.setOverride('none');
    expect(changed).toHaveBeenCalledTimes(1);
    expect(state.current()).toBeNull();
    expect(state.active()).toBe(false);
    state.setPointer(6, 7);
    expect(changed).toHaveBeenCalledTimes(1);
    state.setOverride(null);
    expect(state.current()).toEqual({ cursor: ring, at: { x: 6, y: 7 } });
  });

  it('draws a cursor shown again under a resting pointer at once, where the pointer is', () => {
    const state = createPaintedCursorState();
    state.setBase(ring);
    state.setPointer(4, 5);
    state.setOverride('none');
    let at: { x: number; y: number } | null = { x: 6, y: 7 };
    const read = vi.fn(() => at);
    state.setPointerFrom(read);
    expect(state.current()).toBeNull();
    expect(read).not.toHaveBeenCalled();
    at = { x: 8, y: 9 };
    state.setOverride(null);
    expect(state.current()).toEqual({ cursor: ring, at: { x: 8, y: 9 } });
    at = null;
    expect(state.current()).toBeNull();
    at = { x: 8, y: 9 };
    state.clearPointer();
    expect(state.current()).toBeNull();
  });

  it('redraws when the reader it already holds is handed in again, as the point it reads may have moved', () => {
    const state = createPaintedCursorState();
    state.setBase(ring);
    let at = { x: 1, y: 2 };
    const read = () => at;
    state.setPointerFrom(read);
    const changed = vi.fn();
    state.subscribe(changed);
    at = { x: 3, y: 4 };
    state.setPointerFrom(read);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(state.current()).toEqual({ cursor: ring, at: { x: 3, y: 4 } });
  });

  describe('changes made inside a pointer reader', () => {
    const measured = { x: 4, y: 5 };
    const moved = { x: 6, y: 7 };
    const turned = { ...ring, angle: 1 };
    type State = ReturnType<typeof createPaintedCursorState>;

    it.each([
      ['hide the cursor', (state: State) => state.setOverride('none'), null],
      ['replace the cursor', (state: State) => state.setOverride(turned), { cursor: turned, at: measured }],
      ['clear the pointer', (state: State) => state.clearPointer(), null],
      ['replace the pointer', (state: State) => state.setPointer(moved.x, moved.y), { cursor: ring, at: moved }],
    ] as const)('uses the new state when the reader can %s', (_, update, frame) => {
      const state = createPaintedCursorState();
      state.setBase(ring);
      state.setPointerFrom(() => {
        update(state);
        return measured;
      });
      expect(state.current()).toEqual(frame);
    });
  });

  it('stores a cursor that differs only in its fallback, without a redraw', () => {
    const state = createPaintedCursorState();
    state.setBase({ ...ring, fallback: 'crosshair' });
    state.setPointer(4, 5);
    const changed = vi.fn();
    state.subscribe(changed);
    state.setBase({ ...ring, fallback: 'default' });
    expect(state.current()?.cursor.fallback).toBe('default');
    state.setOverride({ ...ring, fallback: 'crosshair' });
    state.setOverride({ ...ring, fallback: 'pointer' });
    expect(state.getOverride()).toMatchObject({ fallback: 'pointer' });
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it.each(['setBase', 'setOverride'] as const)('shows a cursor edited in place once %s hands it in again', (set) => {
    const state = createPaintedCursorState();
    const brush = { kind: 'painted' as const, glyph: 'brush' as const, angle: 0, worldRadius: 10 };
    state.setPointer(4, 5);
    state[set](brush);
    const changed = vi.fn();
    state.subscribe(changed);
    brush.worldRadius = 20;
    expect(state.current()?.cursor.worldRadius).toBe(10);
    state[set](brush);
    expect(state.current()?.cursor.worldRadius).toBe(20);
    expect(changed).toHaveBeenCalledTimes(1);
    state[set]({ ...brush });
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('runs every subscriber past one that throws, and does not throw into the setter', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const state = createPaintedCursorState();
    const after = vi.fn();
    state.subscribe(() => { throw new Error('boom'); });
    state.subscribe(after);
    expect(() => state.setBase(ring)).not.toThrow();
    expect(after).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});

it('draws a replacement pointer only after the measuring frame returns', () => {
  vi.useFakeTimers();
  try {
    const state = createPaintedCursorState();
    state.setBase(ring);
    const next = vi.fn(() => ({ x: 6, y: 7 }));
    state.setPointerFrom(() => {
      state.setPointerFrom(next);
      state.setBase({ ...ring, angle: 1 });
      return { x: 4, y: 5 };
    });
    const draw = vi.fn(() => state.current());
    state.subscribe(draw);
    expect(state.current()?.at).toEqual({ x: 4, y: 5 });
    expect(draw).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
    vi.runOnlyPendingTimers();
    expect(draw).toHaveBeenCalledTimes(1);
    expect(draw.mock.results[0]?.value?.at).toEqual({ x: 6, y: 7 });
  } finally {
    vi.useRealTimers();
  }
});
