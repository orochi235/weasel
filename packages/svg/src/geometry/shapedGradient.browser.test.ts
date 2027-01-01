/**
 * Chromium draws an exported radial gradient as the ellipse the canvas draws: on a path under a skew, on text whose pose
 * stretches it, and after a group's transform is baked. Each pixel is read against the ramp position worked out here,
 * as `parity.ellipse.browser.test.ts` reads the canvas's.
 */
import { describe, expect, it } from 'vitest';
import { poseFrameOf, type Paint } from '@weasel-js/core';
import { identity, invert, multiply, transformPoint, type Affine, type PoseLinear } from '@weasel-js/geom';
import { colorSampler } from '@weasel-js/paint';
import { svgLeafFromKit } from '../export/kitLeaf';
import { parseSvg, serializeSvg } from '../index';
import type { SvgNode } from '../types';
import { withTransformsBaked } from './bakeTransforms';

const W = 160, H = 100;
type Radial = Extract<Paint, { kind: 'radial-gradient' }>;
const stops = [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }];
const WORLD: Radial = { kind: 'radial-gradient', center: { x: 70, y: 45 }, radius: 35, stops, units: 'world' };

async function pixelsOf(nodes: SvgNode[]): Promise<Uint8ClampedArray> {
  const xml = serializeSvg(nodes, { viewBox: { x: 0, y: 0, width: W, height: H } })
    .replace('<svg ', `<svg width="${W}" height="${H}" `);
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(xml)}`;
  await img.decode();
  const ctx = new OffscreenCanvas(W, H).getContext('2d')!;
  ctx.drawImage(img, 0, 0, W, H);
  return ctx.getImageData(0, 0, W, H).data;
}

/** Hold every solid pixel to `paint` drawn through `frame`, and there to be at least `least` of them. */
async function expectDrawn(nodes: SvgNode[], frame: Affine, paint: Radial, least: number): Promise<void> {
  const [a, b, c, d] = paint.transform ?? [1, 0, 0, 1];
  const { x: cx, y: cy } = paint.center;
  const back = invert(multiply(frame, [a, b, c, d, cx, cy]))!;
  const read = colorSampler(paint);
  const pixels = await pixelsOf(nodes);
  let compared = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (pixels[i + 3]! < 255) continue;
    compared++;
    const want = read(Math.min(1, Math.hypot(...transformPoint(back, x + 0.5, y + 0.5)) / paint.radius));
    for (let k = 0; k < 3; k++) expect(Math.abs(pixels[i + k]! - want[k]! * 255), `${x}, ${y}`).toBeLessThanOrEqual(5);
  }
  expect(compared).toBeGreaterThan(least);
}

const SKEW: PoseLinear = [1, 0, 0.8, 1.4];
const POSE = { x: 30, y: 25, width: 80, height: 40, transform: SKEW };

describe('an exported radial gradient, in Chromium', () => {
  it('is the ellipse a skewed pose makes of one in its node\'s coordinates', async () => {
    const paint: Radial = { ...WORLD, units: 'local', transform: [1.5, 0, 0.3, 0.6] };
    const node = svgLeafFromKit({ shape: 'rect', fill: { paint } }, POSE)!;
    await expectDrawn([node], poseFrameOf(POSE)!, paint, 2000);
  });

  it('fills a box that is not square with an ellipse, and does again when reopened', async () => {
    const box = { x: 20, y: 30, width: 120, height: 30 };
    const paint: Radial = { ...WORLD, units: 'bounds', center: { x: 0.5, y: 0.5 }, radius: 0.5 };
    const node = svgLeafFromKit({ shape: 'rect', fill: { paint } }, box)!;
    const frame: Affine = [box.width, 0, 0, box.height, box.x, box.y];
    await expectDrawn([node], frame, paint, 3000);
    await expectDrawn(parseSvg(serializeSvg([node])).nodes, frame, paint, 3000);
  });

  it('stays a circle in the document on text its pose stretches', async () => {
    const text = { text: 'HHH', style: { fontFamily: 'sans-serif', fontSize: 40, fontWeight: 700 }, fill: { paint: WORLD } };
    const node = svgLeafFromKit({ shape: 'text', ...text }, { x: 20, y: 20, width: 100, height: 50, transform: [1.5, 0, 0.2, 1] });
    expect(node?.kind).toBe('text');
    await expectDrawn([node!], identity(), WORLD, 300);
  });

  it('stretches with a group whose transform is baked', async () => {
    const paint: Radial = { ...WORLD, center: { x: 40, y: 45 }, radius: 25 };
    const transform: Affine = [1.8, 0, 0.4, 1, -10, 0];
    const rect: SvgNode = {
      kind: 'path', path: { kind: 'rect', x: 10, y: 20, width: 60, height: 50 },
      fill: { kind: 'gradient', paint }, stroke: { paint: { kind: 'none' }, width: 0 },
    };
    const group: SvgNode = { kind: 'group', transform, children: [rect] };
    await expectDrawn([group], transform, paint, 3000);
    await expectDrawn(withTransformsBaked([group]), transform, paint, 3000);
  });
});
