/**
 * Each reference animation drawn by lottie-web's SVG renderer and by weasel from `readLottie`, at
 * several frames, compared pixel for pixel after both are averaged over 4 × 4 blocks, so edge
 * antialiasing, which the two rasterizers do differently, does not count against them.
 */
import { describe, expect, it } from 'vitest';
import lottie from 'lottie-web/build/player/lottie_svg';
import { defaultDrawOne, renderSceneToPixels } from '@weasel-js/core';
import { pathFromD } from '@weasel-js/geom';
import { serializeSvg, type SvgNode, type SvgPathNode } from '@weasel-js/svg';
import layers from './__fixtures__/layers.json';
import motion from './__fixtures__/motion.json';
import paths from './__fixtures__/paths.json';
import precomp from './__fixtures__/precomp.json';
import shapes from './__fixtures__/shapes.json';
import shared from './__fixtures__/shared.json';
import { playLottie } from './play.fixture';
import { writeLottie } from './write';

/** A path stroked under a skew and an uneven scale, which lottie-web strokes before the transform stretches it, and
 *  trimmed as it measures before the transform too. */
const skewed = writeLottie([{
  kind: 'group', transform: [1, 0, 0.8, 3, 10, 5], children: [{
    kind: 'path', id: 'a', path: pathFromD('M0 0 L60 0 L60 25'), fill: { kind: 'none' },
    stroke: { paint: { kind: 'solid', color: '#0000ff' }, width: 4 },
  }],
}], {
  version: 1, loop: true, duration: 1000,
  tracks: [{ kind: 'sampled', target: 'a.trim.end', keys: [{ t: 0, value: 0.1 }, { t: 1000, value: 1 }] }],
}, { viewBox: { x: 0, y: 0, width: 140, height: 100 } });

const FIXTURES = { shapes, layers, precomp, paths, motion, shared, skewed } as const;
const FRAMES = [0, 8, 17, 25, 33, 42, 50, 58];
const BLOCK = 4;
/** A block differs where a channel's average is this far apart, of 255. */
const TOLERANCE = 40;
/** The share of blocks that may differ in one frame. `shapes` fades a fill and its stroke as one layer, which
 *  the import fades path by path (warned), and differs by about 1% where they overlap late in its fade. */
const ALLOWED = 0.015;

type Rgba = { width: number; height: number; data: ArrayLike<number> };

/** `svg` drawn at `w` by `h` on white. */
async function svgPixels(svg: SVGSVGElement | string, w: number, h: number): Promise<Rgba> {
  const xml = typeof svg === 'string' ? svg : new XMLSerializer().serializeToString(svg);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, w, h);
  g.drawImage(img, 0, 0, w, h);
  return g.getImageData(0, 0, w, h);
}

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
    return await svgPixels(svg, w, h);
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

describe('writeLottie against the SVG it writes from', () => {
  it('trims a path under a skew and an uneven scale where SVG trims it, at every frame checked', async () => {
    const [w, h] = [140, 100];
    const box = { x: 0, y: 0, width: w, height: h };
    const line: SvgPathNode = {
      kind: 'path', id: 'a', path: pathFromD('M0 0 L60 0 L60 25'), fill: { kind: 'none' },
      stroke: { paint: { kind: 'solid', color: '#0000ff' }, width: 4 },
    };
    const under = (node: SvgPathNode): SvgNode[] => [{ kind: 'group', transform: [1, 0, 0.8, 3, 10, 5], children: [node] }];
    const json = writeLottie(under(line), {
      version: 1, loop: true, duration: 1000,
      tracks: [{ kind: 'sampled', target: 'a.trim.end', keys: [{ t: 0, value: 0.1 }, { t: 1000, value: 1 }] }],
    }, { viewBox: box });
    const rows: string[] = [];
    for (const frame of FRAMES) {
      const expected = await svgPixels(serializeSvg(under({ ...line, stroke: { ...line.stroke!, trim: { start: 0, end: 0.1 + (0.9 * frame) / 60 } } }), {
        viewBox: box, width: w, height: h,
      }), w, h);
      const actual = await lottieFrame(json, frame, w, h);
      rows.push(`frame ${String(frame).padStart(2)}: ${(mismatch(expected, actual) * 100).toFixed(2).padStart(6)}% of blocks differ`);
    }
    const worst = Math.max(...rows.map((r) => Number(/([\d.]+)%/.exec(r)![1]) / 100));
    expect(worst, rows.join('\n')).toBeLessThanOrEqual(ALLOWED);
  });

  it('draws a dot where a round cap does on a subpath of no length, open or closed', async () => {
    const [w, h] = [80, 40];
    const box = { x: 0, y: 0, width: w, height: h };
    const nodes: SvgNode[] = ['M20 20 L20 20', 'M60 20 Z'].map((d) => ({
      kind: 'path', path: pathFromD(d), fill: { kind: 'none' }, stroke: { paint: { kind: 'solid', color: '#0000ff' }, width: 20, cap: 'round' },
    }));
    const drawn = await lottieFrame(writeLottie(nodes, { version: 1, loop: true, duration: 1000, tracks: [] }, { viewBox: box }), 0, w, h);
    for (const x of [20, 60]) expect([drawn.data[(20 * w + x) * 4], drawn.data[(20 * w + x) * 4 + 2]]).toEqual([0, 255]);
  });
});
