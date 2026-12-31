import { describe, expect, it, vi } from 'vitest';
import { mat3 } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { commandRasterizer } from './commandRasterizer';
import type { RasterSession } from './renderSceneToPixels';

const rect: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 4, height: 4 }, fill: { paint: { color: '#000' } } };

function fakeSession() {
  const render = vi.fn((_commands: unknown, _size: unknown, _options: unknown) => ({ width: 1, height: 1, data: new Uint8ClampedArray(4) }));
  return { session: { renderCommands: render } as unknown as RasterSession, render };
}

describe('commandRasterizer', () => {
  it('measures screen-unit paint in page units, at the default tolerance, unless told otherwise', async () => {
    const { session, render } = fakeSession();
    await commandRasterizer(session)([rect], { x: 0, y: 0, width: 10, height: 10 }, 2, undefined);
    const args = render.mock.calls[0]![2] as { screen: Float64Array; flattenTolerancePx?: number };
    expect(Array.from(args.screen)).toEqual(Array.from(mat3.identity()));
    expect(args.flattenTolerancePx).toBeUndefined();
  });

  it('carries a screen space and a tolerance through to the session', async () => {
    const { session, render } = fakeSession();
    const screen = mat3.scaled(mat3.identity(), 3, 3);
    await commandRasterizer(session, { screen, flattenTolerancePx: 0.05 })([rect], { x: 0, y: 0, width: 10, height: 10 }, 2, undefined);
    const args = render.mock.calls[0]![2] as { screen: Float64Array; flattenTolerancePx?: number };
    expect(Array.from(args.screen)).toEqual(Array.from(screen));
    expect(args.flattenTolerancePx).toBe(0.05);
  });

  it('draws world-unit paint through the whole page view, flipped or rotated, at the rect\'s pixel size', async () => {
    const pageViews = [
      mat3.scaled(mat3.identity(), 1, -1),
      Float64Array.from([0, 1, 0, -1, 0, 0, 5, 7, 1]),
    ];
    for (const view of pageViews) {
      const { session, render } = fakeSession();
      await commandRasterizer(session)([rect], { x: 1, y: 2, width: 10, height: 5 }, 2, view);
      const [, size, options] = render.mock.calls[0]! as [unknown, unknown, { view: Float64Array; window: unknown }];
      expect(size).toEqual({ width: 20, height: 10 });
      const toRect = mat3.translated(mat3.identity(), -1, -2);
      expect(Array.from(options.view)).toEqual(Array.from(mat3.multiply(Float64Array.from(toRect), view)));
      expect(options.window).toEqual({ x: 0, y: 0, dims: { width: 10, height: 5, dpr: 2 } });
    }
  });
});
