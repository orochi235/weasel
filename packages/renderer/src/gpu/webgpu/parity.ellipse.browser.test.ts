/**
 * A radial and a conic gradient under a `transform`, drawn by both backends through each of the three programs that
 * draw one: the batch's, the path program's, and the glyphs'. Each pixel is read against the ramp position worked out here.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { invert, PATH_L as L, PATH_M as M, PATH_Z as Z, transformPoint } from '@weasel-js/geom';
import { registerFont } from '@weasel-js/font';
import { colorSampler, type Paint, type PatternTransform } from '@weasel-js/paint';
import { stencilledEvenOdd } from '@weasel-js/renderer/testing/stencilledEvenOdd';
import { closeBackends, openBackends, parityDevice, releaseDevice, renderBoth, renderEach, report, requireGpu } from '@weasel-js/renderer/testing/parityHarness';
import type { DrawCommand } from '../../DrawCommand';
import metricsUrl from '../../../../../assets/fonts/inter/inter.json?url';
import atlasUrl from '../../../../../assets/fonts/inter/inter.png?url';

const W = 64, H = 48;
const FAMILY = 'parity-ellipse-inter';
const SKEW: PatternTransform = [1.6, 0.3, 0.9, 0.7];
const center = { x: 30, y: 22 };
const stops = [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }];
const radial: Extract<Paint, { kind: 'radial-gradient' }> = { kind: 'radial-gradient', center, radius: 16, transform: SKEW, stops, units: 'local' };
const conic: Extract<Paint, { kind: 'conic-gradient' }> = { kind: 'conic-gradient', center, angle: 0.7, transform: SKEW, stops, units: 'local' };
const BOX = { kind: 'rect' as const, x: 0, y: 0, width: W, height: H };

function offsetAt(fill: typeof radial | typeof conic, x: number, y: number): number {
  const [u, v] = transformPoint(invert([...SKEW, 0, 0])!, x - center.x, y - center.y);
  if (fill.kind === 'radial-gradient') return Math.min(1, Math.hypot(u, v) / fill.radius);
  const turns = (Math.atan2(v, u) - fill.angle) / (2 * Math.PI);
  return turns - Math.floor(turns);
}

beforeAll(async () => {
  await parityDevice();
  await registerFont(FAMILY, { weight: 400, style: 'normal' }, metricsUrl, atlasUrl);
});
beforeEach(requireGpu);
afterEach(() => closeBackends());
afterAll(() => releaseDevice());

const covering = stencilledEvenOdd({
  kind: 'polygon', fillRule: 'nonzero', commands: new Uint8Array([M, L, L, L, Z]), coords: new Float32Array([0, 0, W, 0, W, H, 0, H]),
});
const glyphs = (fill: Paint): DrawCommand => ({
  kind: 'text', x: 2, y: 2,
  runs: [{
    text: 'HH', fontFamily: FAMILY, fontSize: 40, fontWeight: 400, fontStyle: 'normal', fill: { paint: fill },
    letterSpacing: 0, underline: false, strikethrough: false, overline: false, baselineShift: 0,
  }],
  style: {},
} as unknown as DrawCommand);

describe.each([['radial', radial], ['conic', conic]] as const)('a %s gradient under a skew', (_name, fill) => {
  it.each([
    ['in a batch', { kind: 'path', path: BOX, fill: { paint: fill } } as DrawCommand, W * H * 0.9],
    ['through the path program', { kind: 'path', path: covering, fill: { paint: fill } } as DrawCommand, W * H * 0.9],
    ['on text', glyphs(fill), 80],
  ] as const)('is the ellipse its transform makes, %s, on both backends', async (name, command, least) => {
    const b = await openBackends({ width: W, height: H, dpr: 1 });
    const both = await renderBoth(b, [command]);
    expect(both.over, report(`${_name} under a skew ${name}`, both)).toBe(0);
    const read = colorSampler(fill);
    for (const pixels of Object.values(await renderEach(b, [command]))) {
      let compared = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const t = offsetAt(fill, x + 0.5, y + 0.5);
        // The wrap of a conic sweep, where a pixel straddles both ends, and the edges of glyphs.
        if (pixels[i + 3]! < 255 || (fill.kind === 'conic-gradient' && (t < 0.03 || t > 0.97))) continue;
        compared++;
        const want = read(t);
        for (let c = 0; c < 3; c++) expect(Math.abs(pixels[i + c]! - want[c]! * 255), `${x}, ${y}`).toBeLessThanOrEqual(4);
      }
      expect(compared).toBeGreaterThan(least);
    }
  });
});

it('draws nothing for a transform with no inverse', async () => {
  const b = await openBackends({ width: W, height: H, dpr: 1 });
  const flat = { ...radial, transform: [1, 0, 2, 0] as const };
  const commands: DrawCommand[] = [{ kind: 'path', path: BOX, fill: { paint: flat } }, glyphs(flat)] as DrawCommand[];
  for (const pixels of Object.values(await renderEach(b, commands))) expect(Math.max(...pixels)).toBe(0);
});
