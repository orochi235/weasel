import { expect, it } from 'vitest';
import { bakeCursor } from './bake';
import type { CursorGlyph } from './types';

it.each([
  'image-set(linear-gradient(white, black) 1x), auto',
  'image-set(linear-gradient(rgb(255, 255, 255), black) 1x), auto',
])('rejects gradient cursor images in %s', (value) => {
  expect(CSS.supports('cursor', value)).toBe(false);
});

/** The alpha of every pixel of an SVG image drawn at `size` CSS px, row by row. */
async function alphas(uri: string, size: number): Promise<number[]> {
  const img = new Image();
  img.src = uri;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;
  return Array.from({ length: size * size }, (_, i) => data[i * 4 + 3]!);
}

/** The most opaque pixel within a pixel of `(x, y)`. */
const near = (a: number[], size: number, x: number, y: number): number =>
  Math.max(...[-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => a[(y + dy) * size + x + dx] ?? 0)));

it('paints a round-capped arc whose ends meet as a dot, which is why the bake leaves it out', async () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">'
    + '<path d="M 4 4 A 3 3 0 0 1 4 4" fill="none" stroke="black" stroke-width="3" stroke-linecap="round"/></svg>';
  expect(near(await alphas(`data:image/svg+xml,${encodeURIComponent(svg)}`, 24), 24, 4, 4)).toBeGreaterThan(0);
});

it('bakes no dot for an arc whose ends meet, upright or turned', async () => {
  const glyph: CursorGlyph = {
    box: 24, hotspot: [12, 12],
    paths: [{ role: 'ink', d: 'M 10 10 L 14 10 L 12 14 Z' }, { role: 'stroke', d: 'M 2 2 A 3 3 0 0 1 2 2', width: 2 }],
  };
  for (const [angle, x, y] of [[0, 2, 2], [Math.PI / 2, 22, 2]] as const) {
    const uri = /^url\("([^"]*)"\)/.exec(bakeCursor(glyph, { angle }))![1]!;
    const a = await alphas(uri, 24);
    expect(near(a, 24, x, y)).toBe(0);
    expect(a[12 * 24 + 12]).toBeGreaterThan(0);
  }
});
