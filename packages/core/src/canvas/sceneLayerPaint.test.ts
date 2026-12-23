import { describe, expect, it } from 'vitest';
import type { RenderLayer } from 'core/layers/render';
import { paintedSceneLayers, sceneLayerRanks, viewPaintedLayers } from './sceneLayerPaint';

describe('paintedSceneLayers', () => {
  it('paints a layer the order names twice once, at its first place', () => {
    const layers = [{ id: 'a' }, { id: 'b' }];
    const out = paintedSceneLayers(layers, { layerOrder: ['scene:a', 'scene:b', 'scene:a'] });
    expect(out.map((l) => l.id)).toEqual(['a', 'b']);
  });
});

describe('sceneLayerRanks', () => {
  const surface = ['scene:a', 'guides', 'scene:b'].map((id) => ({ id }) as RenderLayer<unknown>);
  const ranks = (layerOrder?: string[]) => sceneLayerRanks(surface, viewPaintedLayers(surface, { layerOrder }));

  it('ranks scene layers only for a view that moves them past each other', () => {
    expect(ranks()).toBeNull();
    expect(ranks(['guides', 'scene:a', 'scene:b'])).toBeNull();
    expect(ranks(['scene:b'])).toBeNull();
    const moved = ranks(['scene:b', 'guides', 'scene:a'])!;
    expect(moved.get('a')).toBeGreaterThan(moved.get('b')!);
  });
});
