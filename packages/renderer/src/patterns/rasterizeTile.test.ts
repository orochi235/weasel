import { describe, expect, it, vi } from 'vitest';
import { MAX_TILE_SIZE, rasterizeTile } from './rasterizeTile';

describe('rasterizeTile with no OffscreenCanvas', () => {
  it('gives no bitmap and draws nothing', () => {
    vi.stubGlobal('OffscreenCanvas', undefined);
    try {
      const draw = vi.fn();
      expect(rasterizeTile({ size: 8, draw })).toBeNull();
      expect(draw).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('rasterizeTile sizes', () => {
  function drawnSize(size: number): number | null {
    const made: number[] = [];
    class Offscreen {
      constructor(w: number) { made.push(w); }
      getContext() { return {}; }
      transferToImageBitmap() { return {}; }
    }
    vi.stubGlobal('OffscreenCanvas', Offscreen);
    try {
      let drawn: number | null = null;
      rasterizeTile({ size, draw: (_oc, s) => { drawn = s; } });
      return drawn;
    } finally {
      vi.unstubAllGlobals();
    }
  }

  it('rounds a size before checking it holds a pixel', () => {
    expect(drawnSize(0.6)).toBe(1);
    expect(drawnSize(0.4)).toBeNull();
  });

  it('draws a tile larger than the largest at the largest', () => {
    expect(drawnSize(100000)).toBe(MAX_TILE_SIZE);
  });

  it('draws nothing for an infinite size, rather than a tile at the largest', () => {
    expect(drawnSize(Infinity)).toBeNull();
  });
});
