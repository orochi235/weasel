import { describe, expect, it, vi } from 'vitest';
import { drawOneLayer } from '@weasel-js/core';
import { createTiledLayer } from './createTiledLayer';
import { createParallaxPlane } from './createParallaxPlane';
import { nonFinite, recordingSource } from './pbt.fixture';

describe('shrunk from the tiling properties', () => {
  it('does not notify for a write that changes nothing', () => {
    const plane = createParallaxPlane({ pan: 0 });
    const fn = vi.fn();
    plane.subscribe(fn);
    const before = plane.get();
    plane.set({});
    plane.set({ pan: 0 });
    expect(fn).not.toHaveBeenCalled();
    expect(plane.get()).toBe(before);
  });

  it('draws a screen source inside a lattice under a view zoomed to 0 as nothing, not through an infinite inverse', () => {
    const screen = recordingSource('screen');
    const tiled = createTiledLayer({ id: 't', label: 't', source: [screen.layer], period: 0 });
    const out = drawOneLayer(tiled, undefined, { x: 0, y: 0, scale: { x: 0.05, y: 0 } }, { width: 0, height: 0, dpr: 1 });
    expect(nonFinite(out)).toEqual([]);
  });
});
