/** Two minimaps on one surface share the zoom actions, and each keeps its own zoom limits, in either order. */
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { render, act, cleanup } from '@testing-library/react';
import { SceneCanvas, createScene } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { createMinimapContribution } from './createMinimapContribution';

type P = { x: number; y: number; width: number; height: number };
const ROOT: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const held = (['clientWidth', 'clientHeight'] as const).map((k) => [k, Object.getOwnPropertyDescriptor(HTMLElement.prototype, k)] as const);

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 400 });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 300 });
});
afterAll(() => {
  for (const [k, d] of held) {
    if (d) Object.defineProperty(HTMLElement.prototype, k, d);
    else Reflect.deleteProperty(HTMLElement.prototype, k);
  }
});

/** Minimap `a` at canvas x 0–100 with a zoom limit of 2, minimap `b` at x 200–300 with one of 8. */
function mount(bFirst: boolean) {
  cleanup();
  const scene = createScene<object, 'main', P>({ systemLayers: [{ id: 'main' }] });
  scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1000, height: 800 }, data: {} });
  const a = createMinimapContribution({ id: 'a', rect: { x: 0, y: 0, width: 100, height: 80 }, zoom: { max: 2 } });
  const b = createMinimapContribution({ id: 'b', rect: { x: 200, y: 0, width: 100, height: 80 }, zoom: { max: 8 } });
  const onViewChange = vi.fn();
  const r = render(
    <SceneCanvas scene={scene} layers={{}} width={400} height={300} view={ROOT} onViewChange={onViewChange}
      ambient={bFirst ? [b, a] : [a, b]} />,
  );
  return { onViewChange, canvas: r.container.querySelector('canvas')! };
}

const lastScale = (fn: ReturnType<typeof vi.fn>): number => (fn.mock.calls.at(-1)![0] as View).scale.x;

describe.each([false, true])('two minimaps on one surface (b registered first: %s)', (bFirst) => {
  it.each([['a', 50, 2], ['b', 250, 8]] as const)('clamps a wheel in %s to its own limit', (_id, x, max) => {
    const h = mount(bFirst);
    act(() => { h.canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: x, clientY: 40, deltaY: -5000 })); });
    expect(lastScale(h.onViewChange)).toBe(max);
  });

  it.each([['a', 50, 2], ['b', 250, 8]] as const)('clamps a touch pinch in %s to its own limit', (_id, x, max) => {
    const h = mount(bFirst);
    const touch = (type: string, pointerId: number, at: number) => act(() => {
      h.canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId, pointerType: 'touch', clientX: at, clientY: 40, button: 0, buttons: 1,
      }));
    });
    // Spread 10 → 90 in one sample, a factor of 9: past either limit.
    touch('pointerdown', 1, x - 5);
    touch('pointerdown', 2, x + 5);
    touch('pointermove', 2, x + 85);
    expect(lastScale(h.onViewChange)).toBe(max);
  });
});
