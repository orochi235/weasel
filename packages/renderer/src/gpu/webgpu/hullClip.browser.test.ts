/**
 * The hull clip against the stencil on WebGPU, whose rasterizer breaks ties on a horizontal edge the other way
 * from WebGL's (`hullClip.browser.test.ts` is the WebGL side). Only a real rasterizer says which pixel centers on an
 * edge the stencil keeps.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { pathFromD, type PolygonPath } from '@weasel-js/geom';
import { stencilledEvenOdd } from '@weasel-js/renderer/testing/stencilledEvenOdd';
import type { DrawCommand } from '../../DrawCommand';
import { closeBackends, openBackends, parityDevice, releaseDevice, renderEach, requireGpu } from '@weasel-js/renderer/testing/parityHarness';

const W = 64;
const H = 48;

afterAll(() => releaseDevice());
beforeAll(async () => { await parityDevice(); });
beforeEach(requireGpu);
afterEach(() => closeBackends());

const FULL = { kind: 'rect' as const, x: 0, y: 0, width: W, height: H };

/** Its top and bottom edges run through the pixel centers of rows 10 and 40, where only the tie rule decides. */
const TRAPEZOID = pathFromD('M 12.5 10.5 L 50.5 10.5 L 58.5 40.5 L 4.5 40.5 Z') as PolygonPath;

/** Pixels whose channels differ, as `x,y` from the top left. */
function differing(a: Uint8Array, b: Uint8Array): string[] {
  const out: string[] = [];
  for (let i = 0; i < a.length; i += 4) {
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) {
      out.push(`${(i / 4) % W},${Math.floor(i / 4 / W)}`);
    }
  }
  return out;
}

async function gpuFrame(child: DrawCommand): Promise<{ px: Uint8Array; draws: number }> {
  const b = await openBackends({ width: W, height: H, dpr: 1 });
  const { gpu } = await renderEach(b, [{ kind: 'group', clip: TRAPEZOID, children: [child] }]);
  return { px: gpu, draws: b.gpu.lastFrameStats().drawCalls };
}

describe('a convex clip decided in the batch shader on WebGPU', () => {
  it('keeps the pixel centers on its horizontal edges that the stencil keeps', async () => {
    const shader = await gpuFrame({ kind: 'path', path: FULL, fill: { paint: { color: '#ff0000' } } });
    const stencil = await gpuFrame({
      kind: 'path', path: stencilledEvenOdd(pathFromD(`M 0 0 L ${W} 0 L ${W} ${H} L 0 ${H} Z`) as PolygonPath),
      fill: { paint: { color: '#ff0000' } },
    });
    // The premise: the reference really drew for itself.
    expect(stencil.draws).toBeGreaterThan(shader.draws);
    expect(differing(shader.px, stencil.px)).toEqual([]);
  });
});
