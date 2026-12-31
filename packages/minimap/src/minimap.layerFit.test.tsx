/** An embedded minimap frames what it paints: a scene layer its `layers` filter drops is left out of its fit. */
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { render, act, cleanup } from '@testing-library/react';
import { SceneCanvas, createScene, type RenderLayer } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { createMinimapContribution } from './createMinimapContribution';

type P = { x: number; y: number; width: number; height: number };
const ROOT: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const RECT = { x: 0, y: 0, width: 100, height: 80 };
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

/** The world x the minimap's center shows: a press there centers the main camera on it. */
function framedCenterX(layers?: (surface: readonly RenderLayer<unknown>[]) => readonly RenderLayer<unknown>[]): number {
  cleanup();
  const scene = createScene<object, 'main' | 'notes', P>({ systemLayers: [{ id: 'main' }, { id: 'notes' }] });
  scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: {} });
  scene.add({ kind: 'mark', layer: 'notes', pose: { x: 9900, y: 0, width: 100, height: 100 }, data: {} });
  const minimap = createMinimapContribution({ rect: RECT, ...(layers ? { layers } : {}) });
  const onViewChange = vi.fn();
  const r = render(
    <SceneCanvas scene={scene} layers={{}} width={400} height={300} view={ROOT} onViewChange={onViewChange} ambient={[minimap]} />,
  );
  const canvas = r.container.querySelector('canvas')!;
  act(() => {
    canvas.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, pointerId: 1, clientX: RECT.width / 2, clientY: RECT.height / 2, button: 0, buttons: 1,
    }));
  });
  const v = onViewChange.mock.calls.at(-1)![0] as View;
  return v.x + 200 / v.scale.x;
}

describe('an embedded minimap with a layers filter', () => {
  it('frames every layer it paints', () => {
    expect(framedCenterX()).toBeCloseTo(5000, 6);
  });

  it('leaves a scene layer it drops out of its fit', () => {
    expect(framedCenterX((surface) => surface.filter((l) => l.id !== 'scene:notes'))).toBeCloseTo(50, 6);
  });
});
