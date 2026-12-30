/** What a retained surface reads beyond its commands: each of these changes with the commands left alone, and the
 *  next frame draws what a direct draw would. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommandPaint } from '@weasel-js/paint';
import type { DrawCommand } from '../DrawCommand';
import { registerEffect } from '../effects/types';
import { _resetImageCacheForTests, bitmapSrc } from '../images/imageCache';
import { registerPaintDrawKindLoader } from '../paintKinds';
import {
  _resetPatternSpecCacheForTests, PATTERN_TILE_CACHE_LIMIT, resolvePaintPattern, resolvePatternSpec,
} from '../patterns/resolveSpec';
import { installFakeOffscreenCanvas, uninstallFakeOffscreenCanvas } from '../patterns/test-utils/fakeOffscreenCanvas';
import { createGLRecorder } from '../testing/glRecorder';
import { registerTexture, textureRegistry, unregisterTexture, type TextureHandle } from '../textures/registerTexture';
import { WeaselRenderer } from '../WeaselRenderer';

const SAMPLER_2D = 0x8b5e;

const retainedRect = (paint: CommandPaint): DrawCommand => ({
  kind: 'group', retain: 'g', children: [
    { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 6, height: 6 }, fill: { paint } },
  ],
});

function renderer() {
  const r = new WeaselRenderer({ gl: createGLRecorder({ activeUniforms: [{ name: 'u_map', type: SAMPLER_2D, size: 1 }] }).gl, width: 10, height: 10, dpr: 1 });
  const redrawn = (group: DrawCommand) => {
    r.render([group]);
    return r.lastFrameStats().retained.redrawn;
  };
  return { r, redrawn };
}

describe('a retained group drawn before what it needs', () => {
  it('starts the load of a paint kind whose loader is declared later', () => {
    const { r, redrawn } = renderer();
    const group = retainedRect({ kind: 'late-kind' } as unknown as CommandPaint);
    redrawn(group);
    const load = vi.fn(() => new Promise<never>(() => {}));
    const dispose = registerPaintDrawKindLoader('late-kind', load);
    redrawn(group);
    expect(load).toHaveBeenCalledTimes(1);
    dispose();
    r.dispose();
  });

  describe('holding a tile that could not rasterize', () => {
    beforeEach(() => {
      installFakeOffscreenCanvas();
      _resetPatternSpecCacheForTests();
    });
    afterEach(() => {
      uninstallFakeOffscreenCanvas();
      vi.restoreAllMocks();
    });

    it('draws it in the first frame past the backoff once a canvas can be had, and is kept until then', () => {
      const { r, redrawn } = renderer();
      const texture = resolvePatternSpec({ kind: 'hatch', color: '#123456' })!;
      _resetPatternSpecCacheForTests();
      const now = vi.spyOn(performance, 'now').mockReturnValue(0);
      const refused = vi.spyOn(OffscreenCanvas.prototype, 'getContext').mockReturnValue(null);
      const group = retainedRect({ kind: 'texture', texture });
      expect(redrawn(group)).toBe(1);
      now.mockReturnValue(150);
      expect(redrawn(group)).toBe(0);
      refused.mockRestore();
      expect(redrawn(group)).toBe(0);
      now.mockReturnValue(3000);
      expect(redrawn(group)).toBe(1);
      expect(redrawn(group)).toBe(0);
      r.dispose();
    });

    it.each([
      ['can never rasterize', 0],
      ['are refused for now too', 8],
    ])('still draws it after more other tiles than the limit that %s', (_, size) => {
      const { r, redrawn } = renderer();
      const now = vi.spyOn(performance, 'now').mockReturnValue(0);
      const refused = vi.spyOn(OffscreenCanvas.prototype, 'getContext').mockReturnValue(null);
      const texture = resolvePatternSpec({ kind: 'hatch', color: '#123456' })!;
      const group = retainedRect({ kind: 'texture', texture });
      expect(redrawn(group)).toBe(1);
      for (let i = 0; i <= PATTERN_TILE_CACHE_LIMIT; i++) resolvePatternSpec({ kind: 'dots', color: `#${i}`, size });
      refused.mockRestore();
      now.mockReturnValue(3000);
      expect(redrawn(group)).toBe(1);
      expect(textureRegistry.has(texture.id)).toBe(true);
      r.dispose();
    });
  });
});

describe('a retained group whose images changed', () => {
  afterEach(() => vi.unstubAllGlobals());

  const FRAG = 'uniform sampler2D u_map;\nvoid main() { outColor = texture(u_map, v_uv); }';
  const throughPattern = (texture: TextureHandle) => retainedRect({ kind: 'texture', texture });
  const throughEffect = (texture: TextureHandle): DrawCommand => ({
    ...retainedRect({ color: '#f00' }) as DrawCommand & { kind: 'group' },
    effects: [{ program: registerEffect('stale-map', { glsl: FRAG }), uniforms: { u_map: texture } }],
  });

  it.each([['pattern', throughPattern], ['effect', throughEffect]])(
    "draws a registered element's new picture in its %s once it has loaded, before its load event", (_, groupWith) => {
      const { r, redrawn } = renderer();
      const image = document.createElement('img');
      const shows = { currentSrc: 'a.png', complete: true, naturalWidth: 8, naturalHeight: 8 };
      for (const k of Object.keys(shows) as (keyof typeof shows)[]) Object.defineProperty(image, k, { get: () => shows[k] });
      const texture = registerTexture(image);
      const group = groupWith(texture);
      redrawn(group);
      expect(redrawn(group)).toBe(0);
      shows.complete = false;
      expect(redrawn(group)).toBe(0);
      Object.assign(shows, { currentSrc: 'b.png', complete: true });
      // A direct draw earlier in the frame refreshes the texture both share.
      r.render([{ ...group, retain: undefined } as DrawCommand, group]);
      expect(r.lastFrameStats().retained.redrawn).toBe(1);
      expect(redrawn(group)).toBe(0);
      unregisterTexture(texture);
      r.dispose();
    });

  it.each([false, true])('reuses the picture uploaded by a tile bake after loading starts again (had pixels: %s)', (hadPixels) => {
    const { r, redrawn } = renderer();
    const image = document.createElement('img');
    let src = 'a.png', complete = true;
    Object.defineProperties(image, {
      currentSrc: { get: () => src },
      complete: { get: () => complete },
      naturalWidth: { get: () => complete ? 8 : 0 },
      naturalHeight: { get: () => complete ? 8 : 0 },
    });
    const texture = registerTexture(image);
    try {
      const group = throughPattern(texture);
      complete = hadPixels;
      expect(redrawn(group)).toBe(1);
      expect(redrawn(group)).toBe(0);
      src = 'b.png';
      complete = true;
      if (group.kind !== 'group') throw new Error('expected pattern group');
      const baked = r.tiles.bake(group.children, 8)!;
      complete = false;
      expect(redrawn(group)).toBe(1);
      expect(redrawn(group)).toBe(0);
      r.tiles.release(baked);
    } finally {
      unregisterTexture(texture);
      r.dispose();
    }
  });

  it('drops a runtime bitmap pattern once the bitmap is collected, without keeping it alive', () => {
    _resetImageCacheForTests();
    let collected: unknown;
    vi.stubGlobal('WeakRef', class {
      constructor(private readonly target: object) {}
      deref() { return this.target === collected ? undefined : this.target; }
    });
    const { r, redrawn } = renderer();
    const bitmap = { width: 8, height: 8, close: () => {} } as ImageBitmap;
    const group = retainedRect(resolvePaintPattern({ kind: 'image', src: bitmapSrc(bitmap) }) as CommandPaint);
    redrawn(group);
    expect(redrawn(group)).toBe(0);
    collected = bitmap;
    expect(redrawn(group)).toBe(1);
    expect(redrawn(group)).toBe(0);
    r.dispose();
    _resetImageCacheForTests();
  });
});
