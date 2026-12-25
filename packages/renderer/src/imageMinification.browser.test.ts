/**
 * What `imageMinification` does to an image drawn at an eighth of its size,
 * against real WebGL2. Each destination pixel covers eight texels, white at
 * both ends and black between: a bilinear tap at the middle reads black, and
 * a mipmap reads their average.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { WeaselRenderer } from '@weasel-js/renderer';
import type { ImageMinification } from './cache/GLImageCache';

const SOURCE = 64;
const DRAWN = 8;

let renderer: WeaselRenderer | undefined;
afterEach(() => {
  renderer?.dispose();
  renderer = undefined;
});

async function edgedBitmap(): Promise<ImageBitmap> {
  const data = new Uint8ClampedArray(SOURCE * SOURCE * 4);
  for (let y = 0; y < SOURCE; y++) {
    for (let x = 0; x < SOURCE; x++) {
      const edge = x % 8 === 0 || x % 8 === 7 || y % 8 === 0 || y % 8 === 7;
      const i = (y * SOURCE + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = edge ? 255 : 0;
      data[i + 3] = 255;
    }
  }
  return createImageBitmap(new ImageData(data, SOURCE, SOURCE));
}

async function redAtCenter(imageMinification: ImageMinification): Promise<number> {
  const canvas = document.createElement('canvas');
  canvas.width = DRAWN;
  canvas.height = DRAWN;
  const gl = canvas.getContext('webgl2', { stencil: true })!;
  renderer = new WeaselRenderer({ gl, width: DRAWN, height: DRAWN, dpr: 1, imageMinification });
  renderer.render([{ kind: 'image', image: await edgedBitmap(), x: 0, y: 0, width: DRAWN, height: DRAWN }]);
  const px = new Uint8Array(4);
  gl.readPixels(4, 4, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return px[0];
}

describe('an image drawn at an eighth of its size', () => {
  it("reads one tap under 'linear', missing the white edges", async () => {
    expect(await redAtCenter('linear')).toBeLessThan(16);
  });

  it("reads the average under 'auto'", async () => {
    // 28 of each 64 texels are white.
    const red = await redAtCenter('auto');
    expect(red).toBeGreaterThan(90);
    expect(red).toBeLessThan(135);
  });

  it("reads the same average under 'mipmap'", async () => {
    const red = await redAtCenter('mipmap');
    expect(red).toBeGreaterThan(90);
    expect(red).toBeLessThan(135);
  });
});

/** A sheet of a red cell 30 texels wide and a blue one beside it, with no
 *  gutter: the case a mipmap would bleed across. 30 is off the grid of every
 *  mip level, so each level has a texel holding both colors. */
const CELL = 30;

async function twoCellSheet(): Promise<ImageBitmap> {
  const w = 64, h = 32;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      data[i] = x < CELL ? 255 : 0;
      data[i + 2] = x < CELL ? 0 : 255;
      data[i + 3] = 255;
    }
  }
  return createImageBitmap(new ImageData(data, w, h));
}

describe('a sheet cell drawn at about an eighth of its size', () => {
  it.each(['auto', 'mipmap'] as const)("takes none of its neighbor's color under '%s'", async (mode) => {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 4;
    const gl = canvas.getContext('webgl2', { stencil: true })!;
    renderer = new WeaselRenderer({ gl, width: 4, height: 4, dpr: 1, imageMinification: mode });
    const sheet = await twoCellSheet();
    // The whole sheet first, so its mipmaps exist before the cell is drawn.
    renderer.render([
      { kind: 'image', image: sheet, x: 0, y: 0, width: 2, height: 1 },
      { kind: 'image', image: sheet, x: 0, y: 0, width: 4, height: 4, source: { x: 0, y: 0, width: CELL, height: CELL } },
    ]);
    const px = new Uint8Array(4);
    gl.readPixels(3, 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    expect(px[0]).toBeGreaterThan(240);
    expect(px[2]).toBeLessThan(16);
  });
});

describe('a retained group holding an image drawn at 1.5x', () => {
  it("matches the same group drawn in place after another draw builds the image's mipmaps", async () => {
    // 96 texels to 64 pixels, beside a draw of the same bitmap at an eighth that builds its mipmaps under 'auto'.
    const side = 96, w = 80, h = 64;
    const data = new Uint8ClampedArray(side * side * 4);
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        const i = (y * side + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = (x + y) % 3 === 0 ? 255 : 0;
        data[i + 3] = 255;
      }
    }
    const img = await createImageBitmap(new ImageData(data, side, side));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const gl = canvas.getContext('webgl2', { stencil: true })!;
    const r = renderer = new WeaselRenderer({ gl, width: w, height: h, dpr: 1, imageMinification: 'auto' });
    const children = [{ kind: 'image' as const, image: img, x: 0, y: 0, width: 64, height: 64 }];
    const small = { kind: 'image' as const, image: img, x: 68, y: 0, width: 12, height: 12 };
    const read = (): Uint8Array => {
      const px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    };

    r.render([{ kind: 'group', retain: 'layer', children }]);
    r.render([{ kind: 'group', retain: 'layer', children }, small]);
    r.render([{ kind: 'group', retain: 'layer', children }, small]);
    expect(r.lastFrameStats().retained).toMatchObject({ redrawn: 0, composited: 1 });
    const kept = read();
    r.render([{ kind: 'group', children }, small]);
    const direct = read();

    let worst = 0;
    for (let i = 0; i < kept.length; i++) worst = Math.max(worst, Math.abs(kept[i] - direct[i]));
    expect(worst).toBeLessThanOrEqual(2);
  });
});
