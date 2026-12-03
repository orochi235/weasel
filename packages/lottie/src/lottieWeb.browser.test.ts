/**
 * Each reference animation drawn by lottie-web's SVG renderer and by weasel from `readLottie`, at
 * several frames, compared pixel for pixel after both are averaged over 4 × 4 blocks, so edge
 * antialiasing, which the two rasterizers do differently, does not count against them.
 */
import { describe, expect, it } from 'vitest';
import lottie from 'lottie-web/build/player/lottie_svg';
import { defaultDrawOne, renderSceneToPixels } from '@weasel-js/core';
import layers from './__fixtures__/layers.json';
import paths from './__fixtures__/paths.json';
import precomp from './__fixtures__/precomp.json';
import shapes from './__fixtures__/shapes.json';
import { playLottie } from './play.fixture';

const FIXTURES = { shapes, layers, precomp, paths } as const;
const FRAMES = [0, 8, 17, 25, 33, 42, 50, 58];
const BLOCK = 4;
/** A block differs where a channel's average is this far apart, of 255. */
const TOLERANCE = 40;
/** The share of blocks that may differ in one frame. `shapes` fades a fill and its stroke as one layer, which
 *  the import fades path by path (warned), and differs by about 1% where they overlap late in its fade. */
const ALLOWED = 0.015;

type Rgba = { width: number; height: number; data: ArrayLike<number> };

async function lottieFrame(json: unknown, frame: number, w: number, h: number): Promise<Rgba> {
  const host = document.createElement('div');
  document.body.append(host);
  const anim = lottie.loadAnimation({
    container: host, renderer: 'svg', loop: false, autoplay: false, animationData: structuredClone(json),
  });
  try {
    if (!anim.isLoaded) await new Promise<void>((resolve) => anim.addEventListener('DOMLoaded', () => resolve()));
    anim.goToAndStop(frame, true);
    const svg = host.querySelector('svg')!.cloneNode(true) as SVGSVGElement;
    svg.setAttribute('width', String(w));
    svg.setAttribute('height', String(h));
    svg.removeAttribute('style');
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.drawImage(img, 0, 0, w, h);
    return g.getImageData(0, 0, w, h);
  } finally {
    anim.destroy();
    host.remove();
  }
}

/** The share of pixels that are not the white background: a check that a frame drew anything. */
function ink(img: Rgba): number {
  let n = 0;
  for (let i = 0; i < img.data.length; i += 4) if (img.data[i] + img.data[i + 1] + img.data[i + 2] < 3 * 250) n++;
  return n / (img.width * img.height);
}

/** The share of `BLOCK`-pixel blocks whose average color differs by more than `TOLERANCE`. */
function mismatch(a: Rgba, b: Rgba): number {
  let differ = 0;
  let blocks = 0;
  for (let by = 0; by + BLOCK <= a.height; by += BLOCK) {
    for (let bx = 0; bx + BLOCK <= a.width; bx += BLOCK) {
      const sum = [0, 0, 0, 0, 0, 0];
      for (let y = by; y < by + BLOCK; y++) {
        for (let x = bx; x < bx + BLOCK; x++) {
          const i = (y * a.width + x) * 4;
          for (let c = 0; c < 3; c++) {
            sum[c] += a.data[i + c];
            sum[c + 3] += b.data[i + c];
          }
        }
      }
      const n = BLOCK * BLOCK;
      if ([0, 1, 2].some((c) => Math.abs(sum[c] - sum[c + 3]) / n > TOLERANCE)) differ++;
      blocks++;
    }
  }
  return differ / blocks;
}

describe('readLottie against lottie-web', () => {
  for (const [name, json] of Object.entries(FIXTURES)) {
    it(`draws ${name} as lottie-web does at every frame checked`, async () => {
      const { w, h, fr } = json;
      const played = playLottie(json);
      const rows: string[] = [];
      const inks: number[] = [];
      try {
        for (const frame of FRAMES) {
          const expected = await lottieFrame(json, frame, w, h);
          played.at((frame / fr) * 1000);
          const trims = played.trims;
          const actual = renderSceneToPixels({
            scene: played.scene, sourceRect: { x: 0, y: 0, width: w, height: h }, scale: { x: 1, y: 1 }, background: '#ffffff',
            drawOne: (node, pose, view, ctx) => {
              const trim = trims.resolve(node.id);
              return defaultDrawOne(node, pose, view, trim ? { ...ctx, trim: (base) => ({ ...base, ...trim }) } : ctx);
            },
          });
          const inked = `ink ${(ink(expected) * 100).toFixed(1).padStart(5)}% / ${(ink(actual) * 100).toFixed(1).padStart(5)}%`;
          rows.push(`frame ${String(frame).padStart(2)}: ${(mismatch(expected, actual) * 100).toFixed(2).padStart(6)}% of blocks differ, ${inked}`);
          inks.push(ink(expected));
        }
      } finally {
        played.dispose();
      }
      const report = `${name}\n${rows.join('\n')}\nwarnings: ${JSON.stringify(played.warnings)}`;
      const worst = Math.max(...rows.map((r) => Number(/([\d.]+)%/.exec(r)![1]) / 100));
      expect(Math.min(...inks), `lottie-web drew nothing in some frame\n${report}`).toBeGreaterThan(0.005);
      expect(worst, report).toBeLessThanOrEqual(ALLOWED);
    });
  }
});
