import type { DrawCommand } from '@weasel-js/renderer';
import {
  adoptBitmapSrc, registerTexture, releaseImage, resolvePaintPattern, unregisterTexture,
} from '@weasel-js/renderer';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { latin1 } from './latin1';
import { checkPdf } from './pdfCheck.fixture';
import { type Dict, isDict } from './pdfReader.fixture';
import { NO_FONTS } from './testing/noFonts';
import { type RasterPixels, type WritePdfOptions, writePdf } from './writePdf';

const fakeImage = (width: number, height: number) => ({ width, height }) as unknown as ImageBitmap;

function pixels(width: number, height: number, alpha = 255): RasterPixels {
  const data = new Uint8ClampedArray(new ArrayBuffer(width * height * 4));
  for (let i = 0; i < width * height; i++) data.set([10 * i, 20, 30, alpha], i * 4);
  return { width, height, data };
}

async function render(commands: DrawCommand[], alpha = 255, readPixels?: WritePdfOptions['readPixels']) {
  const { bytes, skipped } = await writePdf([{ width: 200, height: 100, commands }], {
    fonts: NO_FONTS,
    compress: false,
    readPixels: readPixels ?? ((img) => pixels(img.width, img.height, alpha)),
  });
  const s = latin1(bytes);
  const content = s.slice(s.indexOf('stream\n') + 7, s.indexOf('\nendstream'));
  return { s, content, skipped };
}

const image = (img: ImageBitmap, extra: Partial<Extract<DrawCommand, { kind: 'image' }>> = {}): DrawCommand => ({
  kind: 'image',
  image: img,
  x: 10,
  y: 20,
  width: 30,
  height: 40,
  ...extra,
});

describe('images', () => {
  it('embeds an image once however many times it is drawn', async () => {
    const img = fakeImage(2, 1);
    const { s, content } = await render([image(img), image(img, { x: 50 })]);
    expect(s.match(/\/Subtype \/Image/g)).toHaveLength(1);
    expect(content.match(/\/Im1 Do/g)).toHaveLength(2);
  });

  it('writes RGB and an SMask from the alpha channel', async () => {
    const img = fakeImage(2, 1);
    const opaque = await render([image(img)]);
    expect(opaque.s).toContain('/ColorSpace /DeviceRGB /BitsPerComponent 8');
    expect(opaque.s).not.toContain('/SMask');
    const clear = await render([image(img)], 100);
    expect(clear.s).toContain('/SMask');
    expect(clear.s).toContain('/ColorSpace /DeviceGray');
    expect(clear.s.match(/\/Subtype \/Image/g)).toHaveLength(2);
  });

  it('places the image over its rect, flipped back upright', async () => {
    const { content } = await render([image(fakeImage(2, 1))]);
    expect(content).toContain('30 0 0 -40 10 60 cm\n/Im1 Do');
  });

  it('draws a source sub-rect clipped to the destination', async () => {
    const { content } = await render([image(fakeImage(10, 10), { source: { x: 5, y: 0, width: 5, height: 10 } })]);
    expect(content).toContain('10 20 30 40 re');
    expect(content).toContain('W\nn');
    // 5 source pixels fill 30 points: the whole 10 pixel image is 60 wide, starting 30 left of x.
    expect(content).toContain('60 0 0 -40 -20 60 cm');
  });

  it('fills the part of a source past the bitmap with its edge texels, as the renderer clamps', async () => {
    const { content } = await render([image(fakeImage(2, 2), { x: 0, y: 0, width: 20, height: 20, source: { x: -1, y: 0, width: 2, height: 2 } })]);
    expect(content.match(/\/Im1 Do/g)).toHaveLength(2);
    // The left half wears column 0's outer half: half a pixel stretched over 10 points.
    expect(content).toContain('0 0 10 20 re');
    expect(content).toContain('40 0 0 -20 0 20 cm');
    // The right half draws column 0 itself.
    expect(content).toContain('10 0 10 20 re');
    expect(content).toContain('20 0 0 -20 10 20 cm');
  });

  it('honors flipX and flipY and nearest sampling', async () => {
    const flipped = await render([image(fakeImage(2, 1), { flipX: true, flipY: true, sampling: 'nearest' })]);
    expect(flipped.content).toContain('-30 0 0 40 40 20 cm');
    expect(flipped.s).toContain('/Interpolate false');
    const smooth = await render([image(fakeImage(2, 1), { sampling: 'linear' })]);
    expect(smooth.s).toContain('/Interpolate true');
  });

  it('draws every sprite of a sprites command', async () => {
    const img = fakeImage(4, 4);
    const sprites = new Float32Array([0, 0, 10, 10, 0, 0, 2, 2, 0.5, 20, 0, 10, 10, 2, 2, -2, 2, 1]);
    const { s, content } = await render([{ kind: 'sprites', image: img, sprites }]);
    expect(content.match(/\/Im1 Do/g)).toHaveLength(2);
    expect(s).toContain('/ca 0.5');
    expect(s.match(/\/Subtype \/Image/g)).toHaveLength(1);
    // sw < 0 mirrors x: source columns 0..2 land in the dest rect right to left
    expect(content).toContain('-20 0 0 -20 30 10 cm');
  });

  it('skips an image whose pixels cannot be read instead of failing the document', async () => {
    const { content, skipped } = await render([image(fakeImage(2, 1))], 255, () => {
      throw new Error('no canvas');
    });
    expect(skipped).toEqual([{ kind: 'command', detail: 'image could not be read' }]);
    expect(content).not.toContain('Do');
  });

  it('folds opacity and group alpha into one constant alpha', async () => {
    const { s } = await render([{ kind: 'group', alpha: 0.5, children: [image(fakeImage(1, 1), { opacity: 0.5 })] }]);
    expect(s).toContain('/ca 0.25');
  });

  it('applies an image\'s opacity after a color matrix, as the renderer\'s a_post does', async () => {
    // Doubling alpha takes the 0.6 texel to 1, then the opacity halves it; halving first would leave 0.6.
    const doubleAlpha = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 2, 0];
    const sprites = new Float32Array([0, 0, 10, 10, 0, 0, 1, 1, 0.5]);
    for (const cmd of [image(fakeImage(1, 1), { opacity: 0.5 }), { kind: 'sprites', image: fakeImage(1, 1), sprites } as const]) {
      const { s } = await render([{ kind: 'group', colorMatrix: doubleAlpha, children: [cmd] }], 153);
      expect(s).not.toContain('/SMask');
      expect(s).toContain('/ca 0.5');
    }
  });
});

describe('an image under a color matrix that clips between its texels', () => {
  const texture = registerTexture(fakeImage(2, 1));
  afterAll(() => unregisterTexture(texture));
  const double = [2, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 1, 0];
  const half = [0.5, 0, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0, 1, 0];
  const img = fakeImage(2, 1);
  const tiled = (width: number): DrawCommand => ({
    kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 50, height: 50 },
    fill: { paint: { kind: 'texture', texture, units: 'local', width, height: width / 2 } },
  });
  const sprites = (size: number): DrawCommand => ({ kind: 'sprites', image: img, sprites: new Float32Array([0, 0, size, size, 0, 0, 2, 1, 1]) });

  /** A black texel and a white one: doubling takes white past 1, where it clamps. */
  const blackWhite = (): RasterPixels => ({ width: 2, height: 1, data: Uint8ClampedArray.from([0, 0, 0, 255, 255, 255, 255, 255]) });

  const draw = async (cmd: DrawCommand, colorMatrix: number[], hooked = true, texels = blackWhite) => {
    const rasterize = vi.fn(async () => pixels(1, 1));
    const { bytes, skipped } = await writePdf([{ width: 200, height: 100, commands: [{ kind: 'group', colorMatrix, children: [cmd] }] }], {
      fonts: NO_FONTS, compress: false, readPixels: texels, ...(hooked ? { rasterize } : {}),
    });
    return { s: latin1(bytes), skipped: skipped.map((k) => k.detail), rasters: rasterize.mock.calls.length };
  };

  it('is drawn by the renderer where a texel is larger than a raster pixel', async () => {
    for (const cmd of [image(img), sprites(30), tiled(20)]) {
      expect(await draw(cmd, double)).toMatchObject({ rasters: 1, skipped: [] });
      const plain = await draw(cmd, double, false);
      expect(plain.skipped).toEqual(['image color matrix applied before its pixels are blended']);
      expect(plain.s).toContain('/Interpolate true');
    }
  });

  it('keeps its own pixels where they are finer, not smoothed, or the matrix clips nothing', async () => {
    const own = { rasters: 0, skipped: [] };
    for (const cmd of [image(img, { width: 0.5, height: 0.25 }), sprites(0.4), tiled(0.5), image(img, { sampling: 'nearest' })]) {
      expect(await draw(cmd, double)).toMatchObject(own);
    }
    for (const cmd of [image(img), sprites(30), tiled(20)]) expect(await draw(cmd, half)).toMatchObject(own);
  });

  it('keeps its own pixels where the matrix could clip but none of its texels reaches a clamp', async () => {
    // Every channel of these texels is at most 60/255, so doubling them stays inside 0..1.
    const dark = () => pixels(2, 1);
    for (const cmd of [image(img), sprites(30), tiled(20)]) {
      const { s, ...seen } = await draw(cmd, double, true, dark);
      expect(seen).toEqual({ rasters: 0, skipped: [] });
      expect(s).toContain('/Interpolate true');
    }
  });
});

describe('non-finite opacity', () => {
  it('drops and reports an image or sprites with a NaN opacity, as it does a path', async () => {
    const img = fakeImage(4, 4);
    const sprites: DrawCommand = { kind: 'sprites', image: img, sprites: Float32Array.from([0, 0, 4, 4, 0, 0, 4, 4, NaN]) } as DrawCommand;
    const { content, skipped } = await render([image(img, { opacity: NaN }), sprites]);
    expect(content).not.toContain(' Do');
    expect(skipped.map((s) => s.detail)).toEqual(['image has a non-finite coordinate', 'sprites has a non-finite coordinate']);
  });
});

describe('texture paint', () => {
  const handles: ReturnType<typeof registerTexture>[] = [];
  afterEach(() => {
    for (const h of handles.splice(0)) unregisterTexture(h);
  });

  it('tiles a texture paint with a PDF tiling pattern', async () => {
    const texture = registerTexture(fakeImage(4, 2));
    handles.push(texture);
    const { s, content, skipped } = await render([
      {
        kind: 'path',
        path: { kind: 'rect', x: 0, y: 0, width: 50, height: 50 },
        fill: { paint: { kind: 'texture', texture, units: 'local', origin: { x: 3, y: 5 }, transform: [2, 0, 0, 2] } },
      },
    ]);
    expect(skipped).toEqual([]);
    expect(s).toContain('/PatternType 1');
    expect(s).toContain('/BBox [0 0 1 1] /XStep 1 /YStep 1');
    // page flip, then the unit tile spanned over 4 by 2, placed at its origin and scaled by its transform
    expect(s).toContain('/Matrix [8 0 0 -4 3 95]');
    expect(content).toContain('/Pattern cs');
    expect(content).toContain('/P1 scn');
    expect(s).toContain('/Subtype /Image');
  });

  const texturePath = (paint: object): DrawCommand => ({
    kind: 'path',
    path: { kind: 'rect', x: 0, y: 0, width: 50, height: 50 },
    fill: { paint: { kind: 'texture', texture: handles[0], ...paint } as never },
  });

  it('carries a group transform into the pattern matrix for local units', async () => {
    handles.push(registerTexture(fakeImage(4, 2)));
    const group: DrawCommand = {
      kind: 'group',
      transform: Float64Array.from([2, 0, 0, 0, 3, 0, 5, 6, 1]),
      children: [texturePath({ units: 'local', origin: { x: 3, y: 5 }, transform: [2, 0, 0, 2] })],
    };
    const { s } = await render([group]);
    expect(s).toContain('/Matrix [16 0 0 -12 11 79]');
  });

  it('ignores the group transform for page units', async () => {
    handles.push(registerTexture(fakeImage(4, 2)));
    const group: DrawCommand = {
      kind: 'group',
      transform: Float64Array.from([2, 0, 0, 0, 3, 0, 5, 6, 1]),
      children: [texturePath({ origin: { x: 3, y: 5 }, transform: [2, 0, 0, 2] })],
    };
    const { s } = await render([group]);
    expect(s).toContain('/Matrix [8 0 0 -4 3 95]');
  });

  it('spans a tile over the width and height the paint gives, not the texture\'s pixels', async () => {
    handles.push(registerTexture(fakeImage(4, 2)));
    const { s } = await render([texturePath({ width: 20, height: 10 })]);
    expect(s).toContain('/Matrix [20 0 0 -10 0 100]');
    // The bitmap wears a texel of its opposite edge on every side, so its own 4 by 2 fill the unit tile.
    expect(s).toContain('1.5 0 0 -2 -0.25 1.5 cm');
  });

  it('writes a pattern per tile extent for one texture', async () => {
    handles.push(registerTexture(fakeImage(4, 2)));
    const { s } = await render([texturePath({ width: 20, height: 10 }), texturePath({ width: 8, height: 4 })]);
    expect(s).toContain('/Matrix [20 0 0 -10 0 100]');
    expect(s).toContain('/Matrix [8 0 0 -4 0 100]');
  });

  it('tiles an image paint the renderer has not drawn yet', async () => {
    const src = 'weasel-bitmap:pdf-pattern.1';
    adoptBitmapSrc(src, Object.assign(fakeImage(4, 2), { close() {} }));
    try {
      const fill = resolvePaintPattern({ kind: 'image', src });
      const { s, skipped } = await render([
        { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 50, height: 50 }, fill: { paint: fill as never } },
      ]);
      expect(skipped).toEqual([]);
      expect(s).toContain('/Matrix [4 0 0 -2 0 100]');
    } finally {
      releaseImage(src);
    }
  });

  it('draws a texture with the image it holds when drawn, after its image is swapped mid-export', async () => {
    const src = 'weasel-bitmap:pdf-pattern.swap';
    const first = Object.assign(fakeImage(4, 2), { close() {} });
    const second = Object.assign(fakeImage(4, 2), { close() {} });
    adoptBitmapSrc(src, first);
    try {
      const fill = resolvePaintPattern({ kind: 'image', src });
      const page = { width: 200, height: 100, commands: [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 50, height: 50 }, fill: { paint: fill } } as DrawCommand] };
      const read: ImageBitmap[] = [];
      await writePdf([page, page], {
        fonts: NO_FONTS,
        compress: false,
        readPixels: (img) => {
          read.push(img as ImageBitmap);
          if (img === first) adoptBitmapSrc(src, second);
          return pixels(img.width, img.height);
        },
      });
      expect(read).toEqual([first, second]);
    } finally {
      releaseImage(src);
    }
  });

  it('embeds a tile with the texels its repeat puts around it, apart from a plain draw of the same bitmap', async () => {
    const wide = fakeImage(2, 1);
    const narrow = fakeImage(1, 1);
    handles.push(registerTexture(wide), registerTexture(narrow));
    const reds = async (texture: (typeof handles)[number], img: ImageBitmap) => {
      const { bytes } = await writePdf(
        [{ width: 200, height: 100, commands: [texturePath({ texture }), image(img)] }],
        { fonts: NO_FONTS, compress: false, readPixels: (i) => pixels(i.width, i.height) },
      );
      return [...checkPdf(bytes).pdf.objects.values()]
        .filter((o) => isDict(o.value) && o.value.Width !== undefined)
        .map((o) => ({ width: (o.value as Dict).Width, reds: [...o.stream!.data].filter((_, i) => i % 3 === 0) }));
    };
    const row = [10, 0, 10, 0];
    expect(await reds(handles[0]!, wide)).toEqual([{ width: 4, reds: [...row, ...row, ...row] }, { width: 2, reds: [0, 10] }]);
    expect(await reds(handles[1]!, narrow)).toEqual([{ width: 3, reds: new Array(9).fill(0) }, { width: 1, reds: [0] }]);
  });

  it('skips a texture that is not registered', async () => {
    const { skipped } = await render([
      {
        kind: 'path',
        path: { kind: 'rect', x: 0, y: 0, width: 5, height: 5 },
        fill: { paint: { kind: 'texture', texture: { id: 'tex_missing' } } },
      },
    ]);
    expect(skipped).toHaveLength(1);
  });
});
