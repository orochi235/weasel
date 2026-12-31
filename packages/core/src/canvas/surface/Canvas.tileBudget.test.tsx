/**
 * `<Canvas tileBudget>` (and `<SceneCanvas tileBudget>`, which passes it through) reaches the tile host its tiled
 * layers bake through. Real `WeaselRenderer` against the recording context: it shows which draws were bakes.
 */

import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import type { DrawCommand } from '@weasel-js/renderer';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { Canvas } from '@weasel-js/core/testing/BareCanvas';
import type { RenderLayer } from '../../core/layers/render';
import type { TileBudgetOptions } from '../../core/layers/tiles';

beforeAll(() => {
  const recorder = createGLRecorder();
  const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
  proto.getContext = vi.fn((kind: unknown) => (kind === 'webgl2' ? recorder.gl : null));
});

afterEach(() => { vi.restoreAllMocks(); });

const waitForFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const RECT: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 50, height: 50 }, fill: { paint: { color: 'red' } } };

function tiled(bakes: { count: number }): RenderLayer<unknown> {
  return {
    id: 'tiled', label: 'Tiled', tiles: { tilePx: 64, fadeMs: 0, bounds: () => [0, 0, 200, 200] },
    draw: (_h, _v, dims) => {
      if (dims.bake) bakes.count++;
      return [RECT];
    },
  };
}

describe('Canvas tileBudget prop', () => {
  const el = (layer: RenderLayer<unknown>, budget: TileBudgetOptions | undefined) => (
    <Canvas width={100} height={100} dpr={1} tileBudget={budget} layers={{ grid: null, tiled: { layer } }} />
  );

  it('bakes under the default budget, and nothing under one of no tiles', async () => {
    const baked = { count: 0 };
    render(el(tiled(baked), undefined));
    await waitForFrame();
    expect(baked.count).toBeGreaterThan(0);

    const paused = { count: 0 };
    render(el(tiled(paused), { tiles: 0 }));
    await waitForFrame();
    await waitForFrame();
    expect(paused.count).toBe(0);
  });

  it('hands the tile host a changed budget', async () => {
    const bakes = { count: 0 };
    const layer = tiled(bakes);
    const { rerender } = render(el(layer, { tiles: 0 }));
    await waitForFrame();
    expect(bakes.count).toBe(0);
    rerender(el(layer, { tiles: 4 }));
    await waitForFrame();
    await waitForFrame();
    expect(bakes.count).toBeGreaterThan(0);
  });
});
