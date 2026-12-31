import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { noteTileDrawnAt } from '../draw/patternBatch';
import type { DrawContext } from '../draw/drawContext';
import { ownTextureIds, registerTextureAs, unregisterTexture } from '../textures/registerTexture';
import { PATH_M as M, PATH_L as L, PATH_Z as Z, type PolygonPath } from '@weasel-js/geom';
import type { ImagePatternPaint } from '@weasel-js/paint';
import { createGLRecorder } from '../testing/glRecorder';
import { glUniformLocation } from '../gpu/webgl/GlProgram';
import { rendererParts } from '../rendererParts';
import { WeaselRenderer } from '../WeaselRenderer';
import type { DrawCommand } from '../DrawCommand';
import { _resetTextureRegistryForTests, getTexture, textureRegistry } from '../textures/registerTexture';
import {
  __setImageLoaderForTests, _resetImageCacheForTests, adoptBitmapSrc, bitmapSrc, getImageBitmap, imageStatus, releaseImage,
  setImageCacheBudget, subscribeImageReady,
} from '../images/imageCache';
import { trackedImagePatterns } from './imagePatternId';
import { resolvePaintPattern } from './resolveSpec';
import { stencilledEvenOdd } from '../testing/stencilledEvenOdd';

const SRC = 'data:image/png;base64,AAAA';

function fakeBitmap(width: number, height: number): ImageBitmap {
  return { width, height, close: vi.fn() } as unknown as ImageBitmap;
}

const settle = () => new Promise((r) => setTimeout(r, 0));

describe('an image pattern paint', () => {
  let bitmaps: ImageBitmap[];

  beforeEach(() => {
    _resetImageCacheForTests();
    _resetTextureRegistryForTests();
    bitmaps = [];
    __setImageLoaderForTests(async () => {
      const b = fakeBitmap(8, 4);
      bitmaps.push(b);
      return b;
    });
  });
  afterEach(() => {
    _resetImageCacheForTests();
    _resetTextureRegistryForTests();
  });

  it('resolves to a texture paint at once, keeping its extent and placement', () => {
    const paint: ImagePatternPaint = {
      kind: 'image', src: SRC, width: 30, height: 15, units: 'world', origin: { x: 2, y: 3 }, opacity: 0.5,
    };
    expect(resolvePaintPattern(paint)).toEqual({
      kind: 'texture', texture: { id: `image:${SRC}` }, width: 30, height: 15,
      units: 'world', origin: { x: 2, y: 3 }, opacity: 0.5,
    });
  });

  it('gives two paints of one picture one texture id', () => {
    const a = resolvePaintPattern({ kind: 'image', src: SRC });
    const b = resolvePaintPattern({ kind: 'image', src: SRC, width: 4 });
    expect((a as { texture: { id: string } }).texture.id).toBe((b as { texture: { id: string } }).texture.id);
  });

  it('has no texture until the picture decodes, then the decoded bitmap', async () => {
    const id = `image:${SRC}`;
    expect(getTexture(id)).toBeNull();
    await settle();
    expect(getTexture(id)?.source).toBe(bitmaps[0]);
  });

  it('publishes the pattern texture before an earlier image-ready subscriber redraws', async () => {
    const id = `image:${SRC}`;
    const seen = vi.fn(() => textureRegistry.get(id)?.source);
    const stop = subscribeImageReady(seen);
    try {
      expect(getTexture(id)).toBeNull();
      await settle();
      expect(seen.mock.results.map((result) => result.value)).toEqual([bitmaps[0]]);
    } finally {
      stop();
    }
  });

  it('registers the decoded bitmap once it lands, with no lookup since, moving the registry version', async () => {
    const id = `image:${SRC}`;
    // A retained surface drawn now keeps its pixels and skips every later lookup.
    expect(getTexture(id)).toBeNull();
    const version = textureRegistry.getVersion();
    await settle();
    expect(textureRegistry.get(id)?.source).toBe(bitmaps[0]);
    expect(textureRegistry.getVersion()).not.toBe(version);
  });

  it('follows the natural size when one bitmap is adopted under a picture that declared another', async () => {
    const src = 'weasel-bitmap:elsewhere.1';
    const bitmap = fakeBitmap(128, 128);
    __setImageLoaderForTests(async () => ({ bitmap, natural: { width: 64, height: 64 } }));
    const { texture } = resolvePaintPattern({ kind: 'image', src }) as { texture: { id: string } };
    getTexture(texture.id);
    await settle();
    expect(getTexture(texture.id)?.size).toEqual({ width: 64, height: 64 });
    adoptBitmapSrc(src, bitmap);
    expect(getTexture(texture.id)).toEqual({ source: bitmap, size: { width: 128, height: 128 } });
  });

  it('forgets a released pending pattern and invalidates retained draws', () => {
    const id = `image:${SRC}`;
    expect(getTexture(id)).toBeNull();
    expect(trackedImagePatterns.has(id)).toBe(true);
    const version = textureRegistry.getVersion();
    releaseImage(SRC);
    expect(trackedImagePatterns.has(id)).toBe(false);
    expect(textureRegistry.getVersion()).not.toBe(version);
  });

  it('follows the image cache when it drops the bitmap and loads it again', async () => {
    const id = `image:${SRC}`;
    getTexture(id);
    await settle();
    expect(getTexture(id)?.source).toBe(bitmaps[0]);
    releaseImage(SRC);
    // The cache closed that bitmap; the registry must not hand it out again.
    expect(getTexture(id)).toBeNull();
    await settle();
    expect(getTexture(id)?.source).toBe(bitmaps[1]);
  });
});

/** Draws for itself, so the pattern program's uniforms are there to read. */
const SQUARE: PolygonPath = stencilledEvenOdd({
  kind: 'polygon',
  commands: new Uint8Array([M, L, L, L, Z]),
  coords: new Float32Array([0, 0, 40, 0, 40, 40, 0, 40]),
});

function draw(paint: unknown) {
  const rec = createGLRecorder();
  const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
  rec.reset();
  r.render([{ kind: 'path', path: SQUARE, fill: { paint } } as DrawCommand]);
  return { rec, r };
}

it('reports the device-space lengths of axis-aligned and rotated pattern tiles', () => {
  const drawnAt = vi.fn();
  const release = ownTextureIds('raster-size-test:', { revive: () => {}, drawnAt });
  const ctx = { widthCss: 100, heightCss: 100, deviceWidth: 200, deviceHeight: 300 } as DrawContext;
  try {
    noteTileDrawnAt(ctx, 'raster-size-test:tile', new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), 4, 5);
    expect(drawnAt).toHaveBeenLastCalledWith('raster-size-test:tile', { width: 8, height: 15 });
    noteTileDrawnAt(ctx, 'raster-size-test:tile', new Float64Array([0, 1, 0, -1, 0, 0, 0, 0, 1]), 4, 5);
    expect(drawnAt).toHaveBeenLastCalledWith('raster-size-test:tile', { width: 12, height: 10 });
  } finally {
    release();
  }
});

describe('drawing an image pattern', () => {
  beforeEach(() => {
    _resetImageCacheForTests();
    _resetTextureRegistryForTests();
    __setImageLoaderForTests(async () => fakeBitmap(8, 4));
  });
  afterEach(() => {
    _resetImageCacheForTests();
    _resetTextureRegistryForTests();
    vi.restoreAllMocks();
  });

  it('draws a runtime bitmap through the image cache, keeping it out of the module-level registry', () => {
    const bitmap = fakeBitmap(8, 4);
    const paint = resolvePaintPattern({ kind: 'image', src: bitmapSrc(bitmap) }) as { texture: { id: string } };
    expect(getTexture(paint.texture.id)?.source).toBe(bitmap);
    const { rec } = draw(paint);
    expect(textureRegistry.has(paint.texture.id)).toBe(false);
    expect(rec.calls.some((c) => c.name === 'texImage2D' && c.args.at(-1) === bitmap)).toBe(true);
    expect(rec.calls.some((c) => c.name === 'texParameteri' && c.args[2] === rec.gl.REPEAT)).toBe(true);
  });

  it('skips a runtime bitmap closed before its first pattern upload', () => {
    const bitmap = { width: 8, height: 4 };
    const paint = resolvePaintPattern({ kind: 'image', src: bitmapSrc(bitmap as ImageBitmap) });
    bitmap.width = bitmap.height = 0;
    const { rec, r } = draw(paint);
    expect(rec.calls.some((c) => c.name === 'texImage2D' && c.args.at(-1) === bitmap)).toBe(false);
    r.dispose();
  });

  it.each([false, true])('redraws a retained runtime pattern after close (stenciled: %s)', (stenciled) => {
    const bitmap = { width: 8, height: 4 };
    const paint = resolvePaintPattern({ kind: 'image', src: bitmapSrc(bitmap as ImageBitmap) });
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    const path = stenciled ? SQUARE : { ...SQUARE, commands: SQUARE.commands.slice(0, 5), coords: SQUARE.coords.slice(0, 8), fillRule: 'nonzero' as const };
    const cmds: DrawCommand[] = [{ kind: 'group', retain: 'pattern', children: [{ kind: 'path', path, fill: { paint: paint as import('@weasel-js/paint').CommandPaint } }] }];
    r.render(cmds);
    r.render(cmds);
    expect(r.lastFrameStats().retained.composited).toBe(1);
    bitmap.width = bitmap.height = 0;
    r.render(cmds);
    expect(r.lastFrameStats().retained.redrawn).toBe(1);
    r.dispose();
  });

  it('asks for a vector picture rastered at the device pixels one tile spans', async () => {
    const SVG = 'data:image/svg+xml,%3Csvg%3E';
    const sizes: ({ width: number; height: number } | undefined)[] = [];
    __setImageLoaderForTests(async (_src, size) => {
      sizes.push(size);
      return fakeBitmap(size?.width ?? 16, size?.height ?? 16);
    });
    const paint = resolvePaintPattern({ kind: 'image', src: SVG, width: 64, height: 64 });
    draw(paint);
    await settle();
    // An image node reading the same picture at 16 px leaves the raster small.
    getImageBitmap(SVG, { width: 16, height: 16 });
    draw(paint);
    await settle();
    expect(sizes.at(-1)).toEqual({ width: 64, height: 64 });
  });

  it('records tile size for direct, batched, and retained pattern draws', async () => {
    const paint = resolvePaintPattern({ kind: 'image', src: SRC, width: 12, height: 6 })!;
    getImageBitmap(SRC);
    await settle();
    const bitmap = getImageBitmap(SRC)!;
    const { r } = draw(paint);
    try {
      const latest = () => rendererParts(r).imageCache.latestDraw(bitmap);
      expect(latest()).toMatchObject({ width: 12, height: 6 });
      const group: DrawCommand = { kind: 'group', retain: 'small-tiles', children: [
        { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 36, height: 18 }, fill: { paint } },
      ] };
      r.render([group]);
      expect(latest()).toMatchObject({ width: 12, height: 6 });
      r.render([group]);
      expect(r.lastFrameStats().retained.composited).toBe(1);
      expect(latest()).toMatchObject({ width: 12, height: 6 });
    } finally {
      r.dispose();
    }
  });

  it('requests its tile size from the texture owner on a retained hit', () => {
    const drawnAt = vi.fn();
    const release = ownTextureIds('retained-demand:', { revive() {}, drawnAt });
    const texture = registerTextureAs('retained-demand:test', fakeBitmap(8, 4));
    const r = new WeaselRenderer({ gl: createGLRecorder().gl, width: 80, height: 40, dpr: 1 });
    const group: DrawCommand = { kind: 'group', retain: 'pattern', children: [{
      kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 36, height: 18 },
      fill: { paint: { kind: 'texture', texture, width: 12, height: 6 } },
    }] };
    try {
      r.render([group]);
      expect(drawnAt).toHaveBeenCalledWith(texture.id, { width: 12, height: 6 });
      drawnAt.mockClear();
      r.render([group]);
      expect(r.lastFrameStats().retained.composited).toBe(1);
      expect(drawnAt).toHaveBeenCalledExactlyOnceWith(texture.id, { width: 12, height: 6 });
    } finally {
      r.dispose();
      unregisterTexture(texture);
      release();
    }
  });

  it('draws nothing and says nothing while the picture loads', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const paint = resolvePaintPattern({ kind: 'image', src: SRC });
    const { rec } = draw(paint);
    expect(rec.calls.some((c) => c.name === 'texImage2D')).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });

  it('tiles at the extent the paint names, not the bitmap size', async () => {
    const paint = resolvePaintPattern({ kind: 'image', src: SRC, width: 30, height: 15 });
    draw(paint);
    await settle();
    const { rec, r } = draw(paint);
    const prog = r._patternFill();
    const loc = glUniformLocation(prog, 'u_tileSize');
    const sent = rec.calls.filter((c) => c.name === 'uniform2f' && c.args[0] === loc).at(-1);
    expect(sent?.args.slice(1)).toEqual([30, 15]);
  });

  it('tiles at the bitmap size when the paint names no extent', async () => {
    const paint = resolvePaintPattern({ kind: 'image', src: SRC });
    draw(paint);
    await settle();
    const { rec, r } = draw(paint);
    const prog = r._patternFill();
    const loc = glUniformLocation(prog, 'u_tileSize');
    const sent = rec.calls.filter((c) => c.name === 'uniform2f' && c.args[0] === loc).at(-1);
    expect(sent?.args.slice(1)).toEqual([8, 4]);
  });

  it('tiles an SVG at its natural size after an image node re-rasterizes it larger', async () => {
    const SVG = 'data:image/svg+xml,%3Csvg%3E';
    __setImageLoaderForTests(async (_src, size) => fakeBitmap(size?.width ?? 8, size?.height ?? 4));
    const paint = resolvePaintPattern({ kind: 'image', src: SVG });
    draw(paint);
    await settle();
    // What an image node drawing the same picture at 4x asks of the cache.
    getImageBitmap(SVG, { width: 32, height: 16 });
    await settle();
    expect(getImageBitmap(SVG)?.width).toBe(32);
    const { rec, r } = draw(paint);
    const loc = glUniformLocation(r._patternFill(), 'u_tileSize');
    const sent = rec.calls.filter((c) => c.name === 'uniform2f' && c.args[0] === loc).at(-1);
    expect(sent?.args.slice(1)).toEqual([8, 4]);
  });
});

describe('releasing a picture an image pattern drew', () => {
  beforeEach(() => {
    _resetImageCacheForTests();
    _resetTextureRegistryForTests();
    __setImageLoaderForTests(async () => fakeBitmap(8, 4));
  });
  afterEach(() => {
    _resetImageCacheForTests();
    _resetTextureRegistryForTests();
  });

  it('drops its registry entry, and the renderer frees its texture on the next frame', async () => {
    const paint = resolvePaintPattern({ kind: 'image', src: SRC });
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    const cmd = [{ kind: 'path', path: SQUARE, fill: { paint } } as DrawCommand];
    r.render(cmd);
    await settle();
    rec.reset();
    r.render(cmd);
    const made = rec.calls.filter((c) => c.name === 'createTexture').map((c) => c.result);
    expect(made.length).toBeGreaterThan(0);

    releaseImage(SRC);
    expect(textureRegistry.has(`image:${SRC}`)).toBe(false);
    rec.reset();
    r.render([]);
    const deleted = rec.calls.filter((c) => c.name === 'deleteTexture').map((c) => c.args[0]);
    expect(made.every((t) => deleted.includes(t))).toBe(true);
  });
});

describe('an image pattern under the image cache budget', () => {
  beforeEach(() => {
    _resetImageCacheForTests();
    _resetTextureRegistryForTests();
  });
  afterEach(() => {
    _resetImageCacheForTests();
    _resetTextureRegistryForTests();
    setImageCacheBudget(Infinity);
  });

  it('keeps a picture the latest frame drew as a pattern, as it does one drawn as an image', async () => {
    // A 2x2 bitmap decodes to 16 bytes; this holds one.
    setImageCacheBudget(20);
    __setImageLoaderForTests(async () => fakeBitmap(2, 2));
    const paint = resolvePaintPattern({ kind: 'image', src: SRC });
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    const cmd = [{ kind: 'path', path: SQUARE, fill: { paint } } as DrawCommand];
    r.render(cmd);
    await settle();
    r.render(cmd);
    // Two loads land with no frame between them.
    getImageBitmap('b');
    await settle();
    getImageBitmap('c');
    await settle();
    expect(imageStatus(SRC)).toBe('ready');
    r.dispose();
  });
});
