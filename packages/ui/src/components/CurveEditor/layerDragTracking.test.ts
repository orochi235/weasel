import { describe, expect, it, vi } from 'vitest';
import { createFunctionLayer, functionLayerState, type FunctionLayerState } from './createFunctionLayer';
import { createKeyframeLayer, keyframeLayerState, type KeyframeLayerState } from './createKeyframeLayer';
import { NO_MODIFIERS } from './layerCtx';
import type { LayerCtx, LayerGesture, ModelPoint } from './layerTypes';

// A 100 px square plot over the unit square, y running up.
const ctx: LayerCtx = {
  modelRange: { xMin: 0, xMax: 1, yMin: 0, yMax: 1 },
  plotSize: { width: 100, height: 100 },
  toPlot: (p) => ({ x: p.x * 100, y: 100 - p.y * 100 }),
  toModel: (p) => ({ x: p.x / 100, y: (100 - p.y) / 100 }),
  modifiers: NO_MODIFIERS,
};
const press = { button: 0, pointerType: 'mouse' } as PointerEvent;
const moveEvent = { altKey: false } as PointerEvent;

/** Press `hit` on `layer` at `model`, returning the gesture and the state the press committed. */
function pressOn<S>(
  layer: ReturnType<typeof createFunctionLayer> | ReturnType<typeof createKeyframeLayer>,
  state: S, hit: { kind: string; payload: unknown }, model: ModelPoint,
): { gesture: LayerGesture<S>; pressed: S } {
  const commit = vi.fn();
  const down = layer.onPointerDown as unknown as (...args: unknown[]) => LayerGesture<S>;
  const gesture = down(state, hit, press, ctx, { plot: ctx.toPlot(model), model, commit });
  return { gesture, pressed: commit.mock.calls[0][0] as S };
}

describe('a function anchor drag the consumer edits the points under', () => {
  const start = functionLayerState([{ x: 0.1, y: 0.1 }, { x: 0.5, y: 0.5 }, { x: 0.9, y: 0.9 }]);

  it('keeps moving the dragged anchor after an earlier one is removed', () => {
    const { gesture, pressed } = pressOn<FunctionLayerState>(createFunctionLayer(), start, { kind: 'anchor', payload: { index: 1 } }, { x: 0.5, y: 0.5 });
    const removed = { ...pressed, points: pressed.points.slice(1) };
    const next = gesture.onMove(removed, { x: 0.6, y: 0.4 }, moveEvent, ctx);
    expect(next.points.map((p) => [p.x, p.y])).toEqual([[0.6, 0.4], [0.9, 0.9]]);
  });

  it('edits nothing once the dragged anchor is removed', () => {
    const { gesture, pressed } = pressOn<FunctionLayerState>(createFunctionLayer(), start, { kind: 'anchor', payload: { index: 1 } }, { x: 0.5, y: 0.5 });
    const removed = { ...pressed, points: [pressed.points[0], pressed.points[2]] };
    const next = gesture.onMove(removed, { x: 0.6, y: 0.4 }, moveEvent, ctx);
    expect(next.points).toBe(removed.points);
    expect(next.activeIndex).toBeNull();
    expect(gesture.onCommit!(next, ctx).points).toBe(removed.points);
  });
});

describe('a key drag the consumer edits the keys under', () => {
  const start = keyframeLayerState([{ t: 0.1, value: 0.1 }, { t: 0.5, value: 0.5 }, { t: 0.9, value: 0.9 }]);

  it('keeps moving the dragged key after an earlier one is removed', () => {
    const { gesture, pressed } = pressOn<KeyframeLayerState>(createKeyframeLayer(), start, { kind: 'key', payload: { index: 1 } }, { x: 0.5, y: 0.5 });
    const removed = { ...pressed, keys: pressed.keys.slice(1) };
    const moved = gesture.onMove(removed, { x: 0.6, y: 0.4 }, moveEvent, ctx);
    const next = gesture.onCommit!(moved, ctx);
    expect(next.keys.map((k) => [k.t, k.value])).toEqual([[0.6, 0.4], [0.9, 0.9]]);
  });

  it('edits nothing once the dragged key is removed, even the last', () => {
    const { gesture, pressed } = pressOn<KeyframeLayerState>(createKeyframeLayer(), start, { kind: 'key', payload: { index: 2 } }, { x: 0.9, y: 0.9 });
    const removed = { ...pressed, keys: pressed.keys.slice(0, 2) };
    const moved = gesture.onMove(removed, { x: 0.7, y: 0.4 }, moveEvent, ctx);
    expect(moved.drag).toBeNull();
    expect(gesture.onCommit!(moved, ctx).keys).toBe(removed.keys);
  });
});

describe('a drag whose target the consumer replaces at its place, keeping the list\'s length', () => {
  it('edits nothing for a key with an id', () => {
    const start = keyframeLayerState([{ t: 0.1, value: 0.1, id: 'a' }, { t: 0.5, value: 0.5, id: 'b' }, { t: 0.9, value: 0.9, id: 'c' }]);
    const { gesture, pressed } = pressOn<KeyframeLayerState>(createKeyframeLayer(), start, { kind: 'key', payload: { index: 1 } }, { x: 0.5, y: 0.5 });
    const replaced = { ...pressed, keys: [pressed.keys[0], { t: 0.5, value: 0.2, id: 'd' }, pressed.keys[2]] };
    const moved = gesture.onMove(replaced, { x: 0.6, y: 0.4 }, moveEvent, ctx);
    expect(moved.drag).toBeNull();
    expect(gesture.onCommit!(moved, ctx).keys).toBe(replaced.keys);
  });

  it('follows a key with an id through a copied, reordered list', () => {
    const start = keyframeLayerState([{ t: 0.1, value: 0.1, id: 'a' }, { t: 0.5, value: 0.5, id: 'b' }, { t: 0.9, value: 0.9, id: 'c' }]);
    const { gesture, pressed } = pressOn<KeyframeLayerState>(createKeyframeLayer(), start, { kind: 'key', payload: { index: 1 } }, { x: 0.5, y: 0.5 });
    const copied = { ...pressed, keys: [{ t: 0.05, value: 0, id: 'z' }, ...pressed.keys.map((k) => ({ ...k }))] };
    const next = gesture.onCommit!(gesture.onMove(copied, { x: 0.6, y: 0.4 }, moveEvent, ctx), ctx);
    expect(next.keys.map((k) => k.id)).toEqual(['z', 'a', 'b', 'c']);
    expect(next.keys[2]).toMatchObject({ t: 0.6, value: 0.4 });
  });

  it('still follows a key with no id by its place, for a consumer that copies', () => {
    const start = keyframeLayerState([{ t: 0.1, value: 0.1 }, { t: 0.5, value: 0.5 }, { t: 0.9, value: 0.9 }]);
    const { gesture, pressed } = pressOn<KeyframeLayerState>(createKeyframeLayer(), start, { kind: 'key', payload: { index: 1 } }, { x: 0.5, y: 0.5 });
    const copied = { ...pressed, keys: pressed.keys.map((k) => ({ ...k })) };
    const next = gesture.onCommit!(gesture.onMove(copied, { x: 0.6, y: 0.4 }, moveEvent, ctx), ctx);
    expect(next.keys[1]).toEqual({ t: 0.6, value: 0.4 });
  });

  it('edits nothing for an anchor with an id', () => {
    const start = functionLayerState([{ x: 0.1, y: 0.1, id: 'a' }, { x: 0.5, y: 0.5, id: 'b' }, { x: 0.9, y: 0.9, id: 'c' }]);
    const { gesture, pressed } = pressOn<FunctionLayerState>(createFunctionLayer(), start, { kind: 'anchor', payload: { index: 1 } }, { x: 0.5, y: 0.5 });
    const replaced = { ...pressed, points: [pressed.points[0], { x: 0.5, y: 0.2, id: 'd' }, pressed.points[2]] };
    const next = gesture.onMove(replaced, { x: 0.6, y: 0.4 }, moveEvent, ctx);
    expect(next.points).toBe(replaced.points);
    expect(next.activeIndex).toBeNull();
  });

  it('still follows an anchor with no id by its place', () => {
    const start = functionLayerState([{ x: 0.1, y: 0.1 }, { x: 0.5, y: 0.5 }, { x: 0.9, y: 0.9 }]);
    const { gesture, pressed } = pressOn<FunctionLayerState>(createFunctionLayer(), start, { kind: 'anchor', payload: { index: 1 } }, { x: 0.5, y: 0.5 });
    const copied = { ...pressed, points: pressed.points.map((p) => ({ ...p })) };
    expect(gesture.onMove(copied, { x: 0.6, y: 0.4 }, moveEvent, ctx).points[1]).toEqual({ x: 0.6, y: 0.4 });
  });
});

describe('a drag whose pointer returns to its press', () => {
  it('puts a key pressed off its center back where it was', () => {
    const start = keyframeLayerState([{ t: 0.2, value: 0.2 }, { t: 0.5, value: 0.5 }]);
    const layer = createKeyframeLayer();
    const { gesture, pressed } = pressOn<KeyframeLayerState>(layer, start, { kind: 'key', payload: { index: 1 } }, { x: 0.55, y: 0.5 });
    const away = gesture.onMove(pressed, { x: 0.8, y: 0.7 }, moveEvent, ctx);
    const back = gesture.onMove(away, { x: 0.55, y: 0.5 }, moveEvent, ctx);
    expect(gesture.onCommit!(back, ctx).keys[1]).toEqual({ t: 0.5, value: 0.5 });
  });

  it('puts an anchor pressed off its center back where it was', () => {
    const start = functionLayerState([{ x: 0.1, y: 0.1 }, { x: 0.5, y: 0.5 }, { x: 0.9, y: 0.9 }]);
    const { gesture, pressed } = pressOn<FunctionLayerState>(createFunctionLayer(), start, { kind: 'anchor', payload: { index: 1 } }, { x: 0.55, y: 0.5 });
    const away = gesture.onMove(pressed, { x: 0.7, y: 0.7 }, moveEvent, ctx);
    const back = gesture.onMove(away, { x: 0.55, y: 0.5 }, moveEvent, ctx);
    expect(back.points[1]).toEqual({ x: 0.5, y: 0.5 });
  });
});

describe('a press on a pinned-both endpoint', () => {
  it('starts no drag', () => {
    const start = functionLayerState([{ x: 0, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 1, y: 0.5 }]);
    const commit = vi.fn();
    const layer = createFunctionLayer({ endpoints: 'pinned-both' });
    const gesture = layer.onPointerDown!(start, { kind: 'anchor', payload: { index: 0 } }, press, ctx, { plot: { x: 0, y: 50 }, model: { x: 0, y: 0.5 }, commit });
    expect(gesture).toBeUndefined();
    expect(commit).not.toHaveBeenCalled();
  });
});
