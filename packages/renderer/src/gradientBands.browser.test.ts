/**
 * A band thinner than a screenful of ramp samples draws at its own width, on both backends and through both programs
 * a gradient draws with. Widths are counted along the middle row of a 1,000px canvas.
 */
import { afterAll, afterEach, beforeEach, expect, it } from 'vitest';
import { PATH_L as L, PATH_M as M, PATH_Z as Z, type PolygonPath } from '@weasel-js/geom';
import { closeBackends, openBackends, releaseDevice, renderEach, requireGpu } from '@weasel-js/renderer/testing/parityHarness';
import { stencilledEvenOdd } from '@weasel-js/renderer/testing/stencilledEvenOdd';
import type { DrawCommand } from './DrawCommand';

const W = 1000, H = 40;
const band = (from: number, to: number) => [
  { offset: 0, color: '#ffffff' }, { offset: from, color: '#ffffff' }, { offset: from, color: '#ff0000' },
  { offset: to, color: '#ff0000' }, { offset: to, color: '#ffffff' }, { offset: 1, color: '#ffffff' },
];
const QUAD: PolygonPath = {
  kind: 'polygon', fillRule: 'nonzero', commands: new Uint8Array([M, L, L, L, Z]), coords: new Float32Array([0, 0, W, 0, W, H, 0, H]),
};
/** The conic's center sits 159px above the middle row, where a five-hundredth of a turn is two pixels wide. */
const GRADIENTS = [
  ['linear', { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: W, y: 0 }, stops: band(0.499, 0.501) }],
  ['radial', { kind: 'radial-gradient', center: { x: 0, y: H / 2 }, radius: W, stops: band(0.499, 0.501) }],
  ['conic', { kind: 'conic-gradient', center: { x: W / 2, y: H / 2 - 159 }, angle: -Math.PI / 2, stops: band(0.499, 0.501) }],
] as const;

beforeEach(requireGpu);
afterEach(() => closeBackends());
afterAll(() => releaseDevice());

it.each(GRADIENTS.flatMap(([name, paint]) => [[name, 'batched', paint, QUAD], [name, 'standalone', paint, stencilledEvenOdd(QUAD)]] as const))(
  'draws a 0.499–0.501 red band of a %s gradient two pixels wide, %s', async (_name, _program, paint, path) => {
    const b = await openBackends({ width: W, height: H, dpr: 1 });
    const drawn = await renderEach(b, [{ kind: 'path', path, fill: { paint } } as unknown as DrawCommand]);
    for (const [backend, px] of Object.entries(drawn) as [string, Uint8Array][]) {
      const row = Array.from({ length: W }, (_, x) => [...px.subarray((H / 2 * W + x) * 4, (H / 2 * W + x) * 4 + 3)].join());
      const red = row.filter((c) => c === '255,0,0').length;
      expect(red, `${backend}: red pixels`).toBeGreaterThanOrEqual(1);
      expect(red, `${backend}: red pixels`).toBeLessThanOrEqual(3);
      expect(row.filter((c) => c === '255,255,255'), `${backend}: every other pixel white`).toHaveLength(W - red);
    }
  });
