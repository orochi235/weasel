import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { TilePatternSpec } from '@weasel-js/paint';
import { createGLRecorder } from './testing/glRecorder';
import { WeaselRenderer } from './WeaselRenderer';
import type { DrawCommand } from './DrawCommand';
import { _resetTextureRegistryForTests, textureRegistry } from './textures/registerTexture';
import {
  resolvePatternSpec, _resetPatternSpecCacheForTests, PATTERN_TILE_CACHE_LIMIT, subscribeTileReady,
} from './patterns/resolveSpec';
import {
  installFakeOffscreenCanvas, uninstallFakeOffscreenCanvas,
} from './patterns/test-utils/fakeOffscreenCanvas';

const shade = (i: number): TilePatternSpec => ({ kind: 'hatch', color: `#${i.toString(16).padStart(6, '0')}` });

describe('a pattern tile evicted while a draw command still holds its handle', () => {
  beforeEach(() => {
    installFakeOffscreenCanvas();
    _resetPatternSpecCacheForTests();
    _resetTextureRegistryForTests();
  });
  afterEach(() => {
    uninstallFakeOffscreenCanvas();
    vi.restoreAllMocks();
  });

  function setup() {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    const handle = resolvePatternSpec({ kind: 'dots', color: '#fff' })!;
    // A memoized painter's output: built once, drawn on every later frame.
    const commands: DrawCommand[] = [{
      kind: 'path',
      path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 },
      fill: { paint: { kind: 'texture', texture: handle } },
    }];
    // A solid draw first, so the device's transparent texel for unused slots is made before the count.
    r.render([{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { paint: { color: '#f00' } } }]);
    rec.reset();
    r.render(commands);
    const made = rec.calls.filter((c) => c.name === 'createTexture').map((c) => c.result);
    const source = textureRegistry.get(handle.id)!.source;
    const firstUpload = rec.calls.find((c) => c.name === 'texImage2D' && c.args.at(-1) === source);
    return { rec, r, handle, commands, made, firstUpload };
  }

  const evict = () => {
    for (let i = 0; i < PATTERN_TILE_CACHE_LIMIT; i++) resolvePatternSpec(shade(i));
  };

  it.each([PATTERN_TILE_CACHE_LIMIT - 1, PATTERN_TILE_CACHE_LIMIT + 1])(
    'rebuilds only overflow with %i tiles in stable draw order', (count) => {
      const rec = createGLRecorder();
      const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
      const build = vi.spyOn(OffscreenCanvas.prototype, 'transferToImageBitmap');
      const commands: DrawCommand[] = Array.from({ length: count }, (_, i) => ({
        kind: 'path',
        path: { kind: 'rect', x: i % 90, y: 0, width: 10, height: 10 },
        fill: { paint: { kind: 'texture', texture: resolvePatternSpec(shade(i))! } },
      }));
      try {
        r.render(commands);
        r.render(commands);
        build.mockClear();
        for (let frame = 0; frame < 5; frame++) {
          rec.reset();
          r.render(commands);
        }
        expect(build.mock.calls.length).toBe(5 * Math.max(0, count - PATTERN_TILE_CACHE_LIMIT));
        expect(textureRegistry.entries().length).toBe(Math.min(count, PATTERN_TILE_CACHE_LIMIT));
      } finally {
        r.dispose();
      }
    },
  );

  it('finishes span statistics before asking a tile-ready subscriber to redraw', async () => {
    const { r, commands } = setup();
    const refused = vi.spyOn(OffscreenCanvas.prototype, 'getContext').mockReturnValue(null);
    resolvePatternSpec(shade(1));
    refused.mockRestore();
    installFakeOffscreenCanvas();
    const redraw = vi.fn(() => r.render(commands));
    const stop = subscribeTileReady(redraw);
    try {
      r.render(commands, undefined, { spans: [{ id: 'tile', start: 0, end: 1 }] });
      expect(redraw).not.toHaveBeenCalled();
      expect(r.lastFrameStats().spans).toEqual([expect.objectContaining({ id: 'tile', drawCalls: 1 })]);
      await Promise.resolve();
      expect(redraw).toHaveBeenCalledOnce();
    } finally {
      stop();
      uninstallFakeOffscreenCanvas();
      r.dispose();
    }
  });

  it('uploads once and draws from that texture while the tile stays registered', () => {
    const { rec, r, commands, made, firstUpload } = setup();
    expect(made.length).toBe(1);
    expect(firstUpload).toBeDefined();
    rec.reset();
    r.render(commands);
    expect(rec.calls.some((c) => c.name === 'texImage2D' || c.name === 'deleteTexture')).toBe(false);
    expect(rec.calls.some((c) => c.name === 'bindTexture' && c.args[1] === made[0])).toBe(true);
  });

  it('frees the GL texture, then rebuilds and draws the tile, with no warning', () => {
    const { rec, r, handle, commands, made } = setup();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    evict();
    expect(textureRegistry.has(handle.id)).toBe(false);

    rec.reset();
    r.render(commands);

    const names = rec.calls.map((c) => c.name);
    const deleted = rec.calls.filter((c) => c.name === 'deleteTexture');
    expect(deleted.map((c) => c.args[0])).toEqual([made[0]]);
    // Before anything in the frame draws.
    expect(names.indexOf('deleteTexture')).toBeLessThan(names.indexOf('drawElements'));

    const revived = textureRegistry.get(handle.id)?.source;
    expect(revived).toBeDefined();
    const uploads = rec.calls.filter((c) => c.name === 'texImage2D' && c.args.at(-1) === revived);
    expect(uploads.length).toBe(1);
    const remade = rec.calls.filter((c) => c.name === 'createTexture').map((c) => c.result);
    expect(remade.length).toBe(1);
    expect(rec.calls.some((c) => c.name === 'bindTexture' && c.args[1] === remade[0])).toBe(true);
    expect(rec.calls.some((c) => c.name === 'drawElements' || c.name === 'drawArrays')).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });

  it('leaves the GL texture of a tile nobody draws to the next frame, then frees it', () => {
    const { rec, r, made } = setup();
    evict();
    rec.reset();
    r.render([]);
    expect(rec.calls.filter((c) => c.name === 'deleteTexture').map((c) => c.args[0])).toEqual([made[0]]);
  });
});
