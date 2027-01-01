/** Effect targets freed in the middle of the frame that used them, on both backends: the picture is the one a pool
 *  that frees nothing draws, and nothing is used after it is gone. */
import { afterAll, afterEach, beforeEach, expect, it } from 'vitest';
import type { DrawCommand } from '../../DrawCommand';
import { blur } from '../../effects/builtins';
import type { WeaselRenderer } from '../../WeaselRenderer';
import { closeBackends, openBackends, releaseDevice, renderEach, requireGpu, takeErrors } from '@weasel-js/renderer/testing/parityHarness';

const SIZE = { width: 400, height: 300, dpr: 1 };

const rect = (x: number, y: number, width: number, height: number, color: string): DrawCommand => ({
  kind: 'path', path: { kind: 'rect', x, y, width, height }, fill: { paint: { color } },
});
const group = (children: DrawCommand[], over: object = {}): DrawCommand => ({ kind: 'group', isolate: true, alpha: 0.6, children, ...over });

/** Groups of differing sizes side by side, each holding another of its own size, some blurred. */
const SCENE: DrawCommand[] = Array.from({ length: 12 }, (_, i) => {
  const x = (i % 4) * 90, y = Math.floor(i / 4) * 80, w = 60 + 20 * i, h = 50 + 15 * i;
  return group([
    rect(x, y, w, h, `hsl(${i * 40}, 70%, 50%)`),
    group([rect(x + 10, y + 10, w / 2, h / 3, '#203040')], i % 3 === 0 ? { effects: blur({ radius: 4 }) } : {}),
    rect(x + 20, y + 5, 15, 70, '#f0e060'),
  ], i % 4 === 1 ? { effects: blur({ radius: 6 }) } : {});
});

const poolOf = (r: WeaselRenderer) => (r as unknown as { effectTargets: { maxBytes: number; all: unknown[]; releaseAll(): void } }).effectTargets;

/** The most target stencils alive at once on `device` since the last `reset`: one for each effect target. */
function watchStencils(device: GPUDevice): { reset(): void; peak(): number; stop(): void } {
  let live = 0, peak = 0;
  const create = device.createTexture.bind(device);
  device.createTexture = (desc) => {
    const texture = create(desc);
    if (desc.label !== 'target stencil') return texture;
    peak = Math.max(peak, ++live);
    const destroy = texture.destroy.bind(texture);
    texture.destroy = () => { live--; destroy(); };
    return texture;
  };
  return { reset: () => { peak = live; }, peak: () => peak, stop: () => { device.createTexture = create; } };
}

beforeEach(requireGpu);
afterEach(() => closeBackends());
afterAll(() => releaseDevice());

it('draws and picks the same with every released target freed at the next one made', async () => {
  const b = await openBackends(SIZE);
  const stencils = watchStencils(b.device);
  const at = { rect: { x: 0, y: 0, width: 400, height: 300 } };
  const draw = async () => ({
    ...await renderEach(b, SCENE),
    glIds: [...(await b.gl.renderIdsAsync(SCENE, undefined, at)).data],
    gpuIds: [...(await b.gpu.renderIdsAsync(SCENE, undefined, at)).data],
  });
  const pools = [poolOf(b.gl), poolOf(b.gpu)];
  for (const p of pools) p.maxBytes = Infinity;
  const kept = await draw();
  expect(pools.every((p) => p.all.length > 12)).toBe(true);
  expect(stencils.peak()).toBeGreaterThan(12);
  // Emptied, since a pool already holding every size makes nothing and so frees nothing.
  for (const p of pools) {
    p.releaseAll();
    p.maxBytes = 0;
  }
  stencils.reset();
  for (let i = 0; i < 2; i++) {
    const freed = await draw();
    for (const key of ['gl', 'gpu', 'glIds', 'gpuIds'] as const) expect(freed[key], key).toEqual(kept[key]);
  }
  expect(pools.every((p) => p.all.length < 12)).toBe(true);
  // WebGPU destroys a freed target within the frame, not at its end: at most the few on loan, and those the open pass
  // may still sample.
  expect(stencils.peak()).toBeLessThan(8);
  stencils.stop();
  expect(b.glContext.getError()).toBe(b.glContext.NO_ERROR);
  expect(takeErrors()).toEqual([]);
});
