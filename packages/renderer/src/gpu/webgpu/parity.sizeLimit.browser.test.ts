/** A canvas past the largest render target a device takes, on both backends: the whole picture, its ids, and its pixels. */
import { afterAll, afterEach, beforeEach, expect, it } from 'vitest';
import type { DrawCommand } from '../../DrawCommand';
import { closeBackends, openBackends, parityDevice, releaseDevice, renderEach, requireGpu } from '@weasel-js/renderer/testing/parityHarness';

const LIMIT = 1024;
/** 3000 × 600 device pixels as asked, 1024 × 205 as drawn. */
const SIZE = { width: 1500, height: 300, dpr: 2 };

const rect = (pickId: number, x: number, y: number, color: string): DrawCommand => ({
  kind: 'group', pickId,
  children: [{ kind: 'path', path: { kind: 'rect', x, y, width: 300, height: 150 }, fill: { paint: { color } } }],
});
/** One in each far corner, so a picture cropped rather than scaled loses three of them. */
const SCENE = [rect(1, 0, 0, '#ff0000'), rect(2, 1200, 0, '#00ff00'), rect(3, 0, 150, '#0000ff'), rect(4, 1200, 150, '#ffff00')];
const CENTERS = [
  { x: 150, y: 75, id: 1, rgba: [255, 0, 0, 255] }, { x: 1350, y: 75, id: 2, rgba: [0, 255, 0, 255] },
  { x: 150, y: 225, id: 3, rgba: [0, 0, 255, 255] }, { x: 1350, y: 225, id: 4, rgba: [255, 255, 0, 255] },
  { x: 750, y: 150, id: 0, rgba: [0, 0, 0, 0] },
];

beforeEach(requireGpu);
afterEach(() => closeBackends());
afterAll(() => releaseDevice());

it('draws, picks, and reads back the whole picture at the density that fits', async () => {
  const device = await parityDevice();
  const { maxBufferSize, minUniformBufferOffsetAlignment } = device.limits;
  Object.defineProperty(device, 'limits', {
    configurable: true, value: { maxBufferSize, minUniformBufferOffsetAlignment, maxTextureDimension2D: LIMIT },
  });
  const b = await openBackends({ width: 10, height: 10, dpr: 1 });
  const gl = b.glContext;
  const real = gl.getParameter.bind(gl);
  gl.getParameter = (name: number): unknown => (name === gl.MAX_TEXTURE_SIZE || name === gl.MAX_RENDERBUFFER_SIZE ? LIMIT : real(name));

  for (const r of [b.gl, b.gpu]) r.resize(SIZE);
  expect([b.width, b.height]).toEqual([1024, 205]);
  expect([b.canvas.width, b.canvas.height]).toEqual([1024, 205]);

  const shown = await renderEach(b, SCENE);
  for (const [name, r, px] of [['webgl', b.gl, shown.gl], ['webgpu', b.gpu, shown.gpu]] as const) {
    for (const { x, y, id, rgba } of CENTERS) {
      const at = { x: Math.floor(x * r.dpr), y: Math.floor(y * r.dpr) };
      const i = (at.y * 1024 + at.x) * 4;
      expect([...px.subarray(i, i + 4)], `${name} canvas at ${x},${y}`).toEqual(rgba);
      expect([...await r.readPixels({ ...at, width: 1, height: 1 })], `${name} readPixels at ${x},${y}`).toEqual(rgba);
      const ids = await r.renderIdsAsync(SCENE, undefined, { rect: { x, y, width: 0, height: 0 } });
      expect([...ids.data], `${name} ids at ${x},${y}`).toEqual([id]);
    }
  }
});
