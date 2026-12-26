/**
 * Where a nested `<svg>`'s `clip-path` falls, as the browser draws it: in the space its content is drawn in, after its
 * `x` and `y`, or in the space it sits in. SVG 2 can be read either way, and the reader follows the browser.
 */
import { describe, expect, it } from 'vitest';
import { parseSvg, serializeSvg } from '../index';

const SIZE = 100;
const VIEW = { x: 0, y: 0, width: SIZE, height: SIZE };

/** Each pixel's alpha, 0–255, as the browser draws `svg`. */
async function alphas(svg: string): Promise<Uint8ClampedArray> {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const el = document.createElement('canvas');
  el.width = SIZE;
  el.height = SIZE;
  const ctx = el.getContext('2d')!;
  ctx.drawImage(img, 0, 0, SIZE, SIZE);
  return ctx.getImageData(0, 0, SIZE, SIZE).data.filter((_, i) => i % 4 === 3);
}

/** The box of the pixels drawn, `[left, top, right, bottom]`, or null for a blank image. */
function inkBox(a: Uint8ClampedArray): number[] | null {
  const xs: number[] = [];
  const ys: number[] = [];
  a.forEach((v, i) => {
    if (v <= 128) return;
    xs.push(i % SIZE);
    ys.push(Math.floor(i / SIZE));
  });
  return xs.length === 0 ? null : [Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1];
}

/** A drawing clipped to a 20 × 10 rect at 5 5 by what `nested` puts around a square that fills it. */
const drawing = (nested: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}">`
  + `<clipPath id="k"><rect x="5" y="5" width="20" height="10"/></clipPath>${nested}</svg>`;
const FILL = '<rect width="100" height="100" fill="blue"/>';

describe('a nested svg with a clip-path, in a browser', () => {
  it.each([
    ['at the origin', `<svg width="60" height="60" clip-path="url(#k)">${FILL}</svg>`],
    ['moved by its x and y', `<svg x="30" y="40" width="60" height="60" clip-path="url(#k)">${FILL}</svg>`],
    ['in a moved group', `<g transform="translate(10 20)"><svg x="30" y="5" width="60" height="60" clip-path="url(#k)">${FILL}</svg></g>`],
  ])('is clipped where the reader clips it: %s', async (_name, nested) => {
    const svg = drawing(nested);
    const drawn = inkBox(await alphas(svg));
    const read = inkBox(await alphas(serializeSvg(parseSvg(svg).nodes, { viewBox: VIEW, width: SIZE, height: SIZE })));
    expect(drawn).not.toBeNull();
    expect(read).toEqual(drawn);
  });
});
