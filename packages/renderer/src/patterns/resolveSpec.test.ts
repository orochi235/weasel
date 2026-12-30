import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { installFakeOffscreenCanvas, uninstallFakeOffscreenCanvas } from './test-utils/fakeOffscreenCanvas';
import {
  resolvePatternSpec, resolvePaintPattern, _resetPatternSpecCacheForTests,
  PATTERN_TILE_CACHE_LIMIT, subscribeTileReady,
} from './resolveSpec';
import { _resetTextureRegistryForTests, getTexture, textureRegistry, unregisterTexture } from '../textures/registerTexture';
import type { Paint, TexturePaint, TilePaint, TilePatternSpec } from '@weasel-js/paint';
import { commandFill } from './commandPaint';
import { textCommand } from '../textCommand';
import type { TextDrawCommand } from '../DrawCommand';

const HATCH: TilePatternSpec = { kind: 'hatch', color: '#0fb5a8' };

describe('resolvePatternSpec', () => {
  beforeEach(() => {
    installFakeOffscreenCanvas();
    _resetPatternSpecCacheForTests();
    _resetTextureRegistryForTests();
  });
  afterEach(uninstallFakeOffscreenCanvas);

  it('builds a tile once a canvas can be had, though an earlier try had none', () => {
    uninstallFakeOffscreenCanvas();
    expect(resolvePatternSpec(HATCH)).toBeNull();
    installFakeOffscreenCanvas();
    expect(resolvePatternSpec(HATCH)).not.toBeNull();
  });

  it('builds a tile that failed with no canvas, though another failed under the new one first', () => {
    uninstallFakeOffscreenCanvas();
    expect(resolvePatternSpec(HATCH)).toBeNull();
    installFakeOffscreenCanvas();
    expect(resolvePatternSpec({ kind: 'not-a-tile' } as unknown as TilePatternSpec)).toBeNull();
    expect(resolvePatternSpec(HATCH)).not.toBeNull();
  });

  it('evicts inactive tile bitmaps when their byte budget fills', () => {
    const tiles = Array.from({ length: 5 }, (_, i) => ({ ...HATCH, color: `#${i}00`, size: 2048 }));
    const first = resolvePatternSpec(tiles[0])!;
    const close = vi.spyOn(textureRegistry.get(first.id)!.source as ImageBitmap, 'close');
    for (const tile of tiles.slice(1)) resolvePatternSpec(tile);
    expect(close).toHaveBeenCalledOnce();
    expect(textureRegistry.has(first.id)).toBe(false);
    expect(textureRegistry.entries()).toHaveLength(4);
  });

  it('keeps a tile that rasterized past any number of tiles that cannot', () => {
    const kept = resolvePatternSpec(HATCH)!;
    for (let i = 0; i <= PATTERN_TILE_CACHE_LIMIT; i++) {
      expect(resolvePatternSpec({ kind: 'not-a-tile', color: `#${i}` } as unknown as TilePatternSpec)).toBeNull();
    }
    expect(textureRegistry.get(kept.id)).toBeDefined();
  });

  it('reuses the bitmap of a tile unregistered through the public API', () => {
    const handle = resolvePatternSpec(HATCH)!;
    const first = textureRegistry.get(handle.id)!.source as ImageBitmap;
    const close = vi.spyOn(first, 'close');
    unregisterTexture(handle);
    expect(getTexture(handle.id)?.source).toBe(first);
    expect(close).not.toHaveBeenCalled();
  });

  it('closes the bitmap of a tile unregistered through the public API once it is evicted', () => {
    const handle = resolvePatternSpec(HATCH)!;
    const close = vi.spyOn(textureRegistry.get(handle.id)!.source as ImageBitmap, 'close');
    unregisterTexture(handle);
    for (let i = 0; i < PATTERN_TILE_CACHE_LIMIT; i++) resolvePatternSpec({ ...HATCH, color: `#${i}` });
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('closes and unregisters every tile on a reset, rather than abandoning their bitmaps', () => {
    const handle = resolvePatternSpec(HATCH)!;
    let closed = 0;
    (textureRegistry.get(handle.id)!.source as ImageBitmap).close = () => { closed++; };
    _resetPatternSpecCacheForTests();
    expect(closed).toBe(1);
    expect(textureRegistry.has(handle.id)).toBe(false);
  });

  it('returns the same handle for an equal spec', () => {
    const a = resolvePatternSpec(HATCH);
    const b = resolvePatternSpec({ kind: 'hatch', color: '#0fb5a8' });
    expect(a).not.toBeNull();
    expect(b).toBe(a);
  });

  it('ignores key order, since a spec from JSON has no guaranteed one', () => {
    const a = resolvePatternSpec({ kind: 'dots', color: '#fff', size: 8 });
    const b = resolvePatternSpec({ size: 8, color: '#fff', kind: 'dots' });
    expect(b).toBe(a);
  });

  it('returns the same handle for specs that draw one tile, however they say so', () => {
    const size = (n: number) => resolvePatternSpec({ ...HATCH, size: n });
    expect(size(2100)).toBe(size(2048));
    expect(size(12.2)).toBe(size(12));
    expect(resolvePatternSpec({ ...HATCH, size: 5, lineWidth: 1 })).toBe(resolvePatternSpec(HATCH));
  });

  it('rasterizes a tile once though a registry subscriber resolves it as it lands', () => {
    let changes = 0;
    const stop = textureRegistry.subscribe(() => {
      changes++;
      resolvePatternSpec(HATCH);
    });
    const handle = resolvePatternSpec(HATCH);
    stop();
    expect(changes).toBe(1);
    expect(resolvePatternSpec(HATCH)).toBe(handle);
  });

  it('builds a distinct texture per differing spec', () => {
    const a = resolvePatternSpec(HATCH);
    const b = resolvePatternSpec({ ...HATCH, color: '#ff0000' });
    const c = resolvePatternSpec({ ...HATCH, size: 12 });
    expect(a?.id).not.toBe(b?.id);
    expect(a?.id).not.toBe(c?.id);
  });

  it('keys a spec on its tile fields alone, so an application field beside them neither splits nor fails it', () => {
    const a = resolvePatternSpec(HATCH);
    const proto = JSON.parse('{"kind":"hatch","color":"#0fb5a8","__proto__":{"size":3}}') as TilePatternSpec;
    expect(resolvePatternSpec(proto)).toBe(a);
    const owner: Record<string, unknown> = {};
    owner.paint = { ...HATCH, owner };
    expect(resolvePatternSpec(owner.paint as TilePatternSpec)).toBe(a);
  });

  it('keys a spec carrying its own toJSON on its fields, not on what toJSON returns', () => {
    const toJSON = () => ({ preset: 'hatch' });
    const red = resolvePatternSpec({ kind: 'hatch', color: 'red', toJSON } as TilePatternSpec)!;
    const blue = resolvePatternSpec({ kind: 'hatch', color: 'blue', toJSON } as TilePatternSpec)!;
    expect(blue.id).not.toBe(red.id);
    expect(red).toEqual(resolvePatternSpec({ kind: 'hatch', color: 'red' }));
  });
});

describe('the pattern tile cache', () => {
  beforeEach(() => {
    installFakeOffscreenCanvas();
    _resetPatternSpecCacheForTests();
    _resetTextureRegistryForTests();
  });
  afterEach(uninstallFakeOffscreenCanvas);

  const shade = (i: number): TilePatternSpec => ({ kind: 'hatch', color: `#${i.toString(16).padStart(6, '0')}` });

  it('holds no more than its limit, and unregisters what it drops', () => {
    const extra = 5;
    const handles = Array.from({ length: PATTERN_TILE_CACHE_LIMIT + extra }, (_, i) => resolvePatternSpec(shade(i))!);
    expect(textureRegistry.entries().length).toBe(PATTERN_TILE_CACHE_LIMIT);
    for (const h of handles.slice(0, extra)) expect(textureRegistry.has(h.id)).toBe(false);
    for (const h of handles.slice(extra)) expect(textureRegistry.has(h.id)).toBe(true);
  });

  it('closes the bitmap of a tile it drops', () => {
    const first = resolvePatternSpec(shade(0))!;
    const bitmap = textureRegistry.get(first.id)!.source as ImageBitmap;
    let closed = 0;
    bitmap.close = () => { closed++; };
    for (let i = 1; i <= PATTERN_TILE_CACHE_LIMIT; i++) resolvePatternSpec(shade(i));
    expect(closed).toBe(1);
  });

  it('keeps a tile that was drawn over an older one that was not', () => {
    const drawn = resolvePatternSpec(shade(0))!;
    const idle = resolvePatternSpec(shade(1))!;
    for (let i = 2; i < PATTERN_TILE_CACHE_LIMIT; i++) resolvePatternSpec(shade(i));
    // What a renderer does on every pattern draw.
    getTexture(drawn.id);
    resolvePatternSpec(shade(PATTERN_TILE_CACHE_LIMIT));
    expect(textureRegistry.has(drawn.id)).toBe(true);
    expect(textureRegistry.has(idle.id)).toBe(false);
  });

  it('rebuilds a dropped tile under the same id when a held handle is drawn again', () => {
    const held = resolvePatternSpec({ kind: 'dots', color: '#fff', size: 8, radius: 2 })!;
    for (let i = 0; i < PATTERN_TILE_CACHE_LIMIT; i++) resolvePatternSpec(shade(i));
    expect(textureRegistry.has(held.id)).toBe(false);

    const entry = getTexture(held.id);
    expect(entry).not.toBeNull();
    expect((entry!.source as ImageBitmap).width).toBe(8);
    expect(textureRegistry.entries().length).toBe(PATTERN_TILE_CACHE_LIMIT);
    expect(resolvePatternSpec({ kind: 'dots', color: '#fff', size: 8, radius: 2 })?.id).toBe(held.id);
  });

  describe('with a registry subscriber that looks handles up as it is told', () => {
    let stop = (): void => {};
    afterEach(() => { stop(); });

    it('evicts another tile in place of one the subscriber asks for again', () => {
      const wanted = resolvePatternSpec(shade(0))!;
      const next = resolvePatternSpec(shade(1))!;
      for (let i = 2; i < PATTERN_TILE_CACHE_LIMIT; i++) resolvePatternSpec(shade(i));
      stop = textureRegistry.subscribe(() => { if (!textureRegistry.has(wanted.id)) getTexture(wanted.id); });
      resolvePatternSpec(shade(PATTERN_TILE_CACHE_LIMIT));
      expect(textureRegistry.has(wanted.id)).toBe(true);
      expect(textureRegistry.has(next.id)).toBe(false);
      expect(textureRegistry.entries().length).toBe(PATTERN_TILE_CACHE_LIMIT);
    });

    it('keeps every tile of a subscriber holding more than the limit, building each again at most once', () => {
      const count = PATTERN_TILE_CACHE_LIMIT + 3;
      const handles = Array.from({ length: count }, (_, i) => resolvePatternSpec(shade(i))!);
      let built = 0;
      const Canvas = OffscreenCanvas;
      vi.stubGlobal('OffscreenCanvas', class extends Canvas {
        constructor(width: number, height: number) { super(width, height); built++; }
      });
      try {
        stop = textureRegistry.subscribe(() => {
          for (const h of handles) if (!textureRegistry.has(h.id)) getTexture(h.id);
        });
        resolvePatternSpec(shade(count));
        for (const h of handles) expect(textureRegistry.has(h.id)).toBe(true);
        expect(built).toBeLessThanOrEqual(count + 1);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('answers a lookup with the tile it revived, though the subscriber builds another', () => {
      const old = resolvePatternSpec(shade(0))!;
      for (let i = 1; i < PATTERN_TILE_CACHE_LIMIT; i++) resolvePatternSpec(shade(i));
      unregisterTexture(old);
      stop = textureRegistry.subscribe(() => {
        if (textureRegistry.has(old.id)) resolvePatternSpec(shade(PATTERN_TILE_CACHE_LIMIT));
      });
      expect(getTexture(old.id)).not.toBeNull();
      expect(textureRegistry.entries().length).toBe(PATTERN_TILE_CACHE_LIMIT);
    });
  });
});

describe('resolvePaintPattern', () => {
  beforeEach(() => {
    installFakeOffscreenCanvas();
    _resetPatternSpecCacheForTests();
    _resetTextureRegistryForTests();
  });
  afterEach(uninstallFakeOffscreenCanvas);

  it('swaps a tile paint for a texture paint', () => {
    const out = resolvePaintPattern({ ...HATCH });
    expect(out).toEqual({ kind: 'texture', texture: { id: expect.any(String) } });
  });

  it('keys the texture on the tile alone, so placement does not split it', () => {
    const plain = resolvePaintPattern({ ...HATCH }) as TexturePaint;
    const there: TilePaint = { ...HATCH, units: 'local', origin: { x: 3, y: 4 } };
    const placed = resolvePaintPattern(there) as TexturePaint;
    expect(placed.texture).toBe(plain.texture);
  });

  it('preserves the paint\'s other fields', () => {
    const placed: TilePaint = { ...HATCH, units: 'local', origin: { x: 3, y: 4 }, opacity: 0.5 };
    const out = resolvePaintPattern(placed) as TexturePaint;
    expect(out.units).toBe('local');
    expect(out.origin).toEqual({ x: 3, y: 4 });
    expect(out.opacity).toBe(0.5);
  });

  it('leaves a texture paint and non-pattern fills alone', () => {
    const handlePaint: Paint = { kind: 'texture', texture: { id: 'tex_9' } };
    expect(resolvePaintPattern(handlePaint)).toBe(handlePaint);

    const solid: Paint = { color: '#123456' };
    expect(resolvePaintPattern(solid)).toBe(solid);
  });
});

describe('resolvePatternSpec, reviving an evicted tile', () => {
  beforeEach(() => {
    _resetPatternSpecCacheForTests();
    _resetTextureRegistryForTests();
  });
  afterEach(uninstallFakeOffscreenCanvas);

  it('does not try again on every draw a tile that failed to rasterize under the same canvas', () => {
    installFakeOffscreenCanvas();
    const handle = resolvePatternSpec(HATCH)!;
    for (let i = 0; i < PATTERN_TILE_CACHE_LIMIT; i++) resolvePatternSpec({ ...HATCH, color: `#${i}` });
    let made = 0;
    let available = false;
    const Canvas = OffscreenCanvas;
    const now = vi.spyOn(performance, 'now').mockReturnValue(0);
    (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas = class {
      private readonly canvas: OffscreenCanvas;

      constructor(width: number, height: number) {
        this.canvas = new Canvas(width, height);
        made++;
      }

      getContext() { return available ? this.canvas.getContext('2d') : null; }
      transferToImageBitmap() { return this.canvas.transferToImageBitmap(); }
    };
    try {
      expect(getTexture(handle.id)).toBeNull();
      available = true;
      // Refused for now, so the same handle comes back, and nothing is tried during the backoff.
      expect(resolvePatternSpec(HATCH)).toEqual({ id: handle.id });
      expect(made).toBe(1);
      now.mockReturnValue(2000);
      expect(getTexture(handle.id)).not.toBeNull();
      expect(made).toBe(2);
    } finally {
      now.mockRestore();
    }
  });
});

describe('a command built while no 2D context can be had', () => {
  beforeEach(() => {
    _resetPatternSpecCacheForTests();
    _resetTextureRegistryForTests();
  });
  afterEach(uninstallFakeOffscreenCanvas);

  it('keeps its tile paint, and draws the tile once a retry after the delay rasterizes it', () => {
    installFakeOffscreenCanvas();
    const Canvas = OffscreenCanvas;
    let available = false;
    const now = vi.spyOn(performance, 'now').mockReturnValue(0);
    (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas = class {
      private readonly canvas: OffscreenCanvas;
      constructor(width: number, height: number) { this.canvas = new Canvas(width, height); }
      getContext() { return available ? this.canvas.getContext('2d') : null; }
      transferToImageBitmap() { return this.canvas.transferToImageBitmap(); }
    };
    try {
      const text = textCommand(0, 0, 'Hi', undefined, 100, 40, undefined, { fill: { paint: HATCH } }) as TextDrawCommand;
      const path = commandFill({ paint: { ...HATCH, color: '#123456' } }, { x: 0, y: 0, width: 10, height: 10 });
      const textPaint = text.runs[0].fill?.paint as TexturePaint;
      const pathPaint = path?.paint as TexturePaint;
      expect(textPaint).toMatchObject({ kind: 'texture' });
      expect(pathPaint).toMatchObject({ kind: 'texture' });
      expect(getTexture(textPaint.texture.id)).toBeNull();
      expect(getTexture(pathPaint.texture.id)).toBeNull();

      available = true;
      now.mockReturnValue(2000);
      expect(getTexture(textPaint.texture.id)).not.toBeNull();
      expect(getTexture(pathPaint.texture.id)).not.toBeNull();
    } finally {
      now.mockRestore();
    }
  });

  it('still drops a paint whose tile can never rasterize', () => {
    expect(resolvePaintPattern({ kind: 'hatch', color: '#0a0' })).toBeNull();
    expect(commandFill({ paint: { kind: 'hatch', color: '#0a0' } }, { x: 0, y: 0, width: 1, height: 1 })).toBeNull();
  });
});

describe('a refused tile with no frame drawn since', () => {
  let ready: ReturnType<typeof vi.fn<() => void>>;
  let stop = (): void => {};
  beforeEach(() => {
    vi.useFakeTimers();
    installFakeOffscreenCanvas();
    _resetPatternSpecCacheForTests();
    _resetTextureRegistryForTests();
    ready = vi.fn<() => void>();
    stop = subscribeTileReady(ready);
  });
  afterEach(() => {
    stop();
    vi.restoreAllMocks();
    _resetPatternSpecCacheForTests();
    uninstallFakeOffscreenCanvas();
    vi.useRealTimers();
  });

  it('is tried again by itself, and says so once it rasterizes and not before', () => {
    const refused = vi.spyOn(OffscreenCanvas.prototype, 'getContext').mockReturnValue(null);
    const handle = resolvePatternSpec(HATCH)!;
    vi.advanceTimersByTime(10_000);
    expect(refused.mock.calls.length).toBeGreaterThan(4);
    expect(ready).not.toHaveBeenCalled();
    refused.mockRestore();
    vi.advanceTimersByTime(2_000);
    expect(ready).toHaveBeenCalledTimes(1);
    expect(textureRegistry.has(handle.id)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('publishes all due tiles before notifying registry subscribers', () => {
    const refused = vi.spyOn(OffscreenCanvas.prototype, 'getContext').mockReturnValue(null);
    const first = resolvePatternSpec(HATCH)!;
    const second = resolvePatternSpec({ ...HATCH, size: 20 })!;
    refused.mockRestore();
    const changed = vi.fn(() => {
      if (textureRegistry.has(first.id)) getTexture(second.id);
    });
    const unsub = textureRegistry.subscribe(changed);
    try {
      vi.advanceTimersByTime(200);
      expect(changed).toHaveBeenCalledTimes(1);
      expect(ready).toHaveBeenCalledTimes(1);
      expect(textureRegistry.has(second.id)).toBe(true);
    } finally {
      unsub();
    }
  });

  it('defers notification when a texture lookup revives a tile', async () => {
    const refused = vi.spyOn(OffscreenCanvas.prototype, 'getContext').mockReturnValue(null);
    const handle = resolvePatternSpec(HATCH)!;
    refused.mockRestore();
    installFakeOffscreenCanvas();
    try {
      expect(getTexture(handle.id)).not.toBeNull();
      expect(ready).not.toHaveBeenCalled();
      await Promise.resolve();
      expect(ready).toHaveBeenCalledTimes(1);
    } finally {
      uninstallFakeOffscreenCanvas();
    }
  });

  it('is one whose bitmap could not be exported too', () => {
    const refused = vi.spyOn(OffscreenCanvas.prototype, 'transferToImageBitmap').mockImplementation(() => {
      throw new DOMException('out of memory', 'UnknownError');
    });
    const handle = resolvePatternSpec(HATCH)!;
    expect(handle).not.toBeNull();
    refused.mockRestore();
    vi.advanceTimersByTime(2_000);
    expect(textureRegistry.has(handle.id)).toBe(true);
  });

  it('holds one timer for any number of them, and none for a tile that can never rasterize', () => {
    resolvePatternSpec({ ...HATCH, size: 0 });
    expect(vi.getTimerCount()).toBe(0);
    vi.spyOn(OffscreenCanvas.prototype, 'getContext').mockReturnValue(null);
    for (let i = 0; i < 5; i++) resolvePatternSpec({ ...HATCH, size: 10 + i });
    expect(vi.getTimerCount()).toBe(1);
    _resetPatternSpecCacheForTests();
    expect(vi.getTimerCount()).toBe(0);
  });
});
