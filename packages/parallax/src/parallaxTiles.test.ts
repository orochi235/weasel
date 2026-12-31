/** A parallax layer's tiled sources, drawn from tiles kept in the plane's world. */
import { describe, expect, it } from 'vitest';
import { createTileHost, deriveParallaxView, drawLayers, type RenderLayer, type TileBaker } from '@weasel-js/core';
import type { DrawCommand, TileTexture } from '@weasel-js/renderer';
import { viewToMat3, type View } from '@weasel-js/geom';
import { createParallaxLayer } from './createParallaxLayer';

const DIMS = { width: 400, height: 300, dpr: 1 };

function rig() {
  const held = new Set<TileTexture>();
  const keep = (size: number): TileTexture => {
    const t: TileTexture = { kind: 'tile-texture', size };
    held.add(t);
    return t;
  };
  const baker: TileBaker = {
    generation: 0, bytes: 0, idle: () => {}, release: (t) => { held.delete(t); }, bake: (_c, size) => keep(size),
    begin: (size) => ({ size, draw: () => true, cancel: () => {}, finish: () => keep(size) }),
  };
  const draws: string[] = [];
  const layer = (id: string): RenderLayer<null> => ({
    id, label: id, tiles: { tilePx: 64, fadeMs: 0, bounds: () => [0, 0, 2000, 2000] },
    draw: (_d, _v, dims) => {
      draws.push(`${id} ${dims.bake ? 'bake' : 'live'}`);
      return [{ kind: 'path', path: { kind: 'rect', x: 10, y: 10, width: 9, height: 9 } }];
    },
  });
  const host = createTileHost(baker, { ms: Infinity, tiles: 1000 }, () => 0);
  const frame = (layers: RenderLayer<null>[], view: View): DrawCommand[] =>
    drawLayers(layers, null, {}, undefined, view, DIMS, undefined, undefined, undefined, undefined, false, host);
  return { held, draws, layer, host, frame };
}
const at = (x: number): View => ({ x, y: 0, scale: { x: 1, y: 1 } });

describe('createParallaxLayer over a tiled source', () => {
  it('draws it from tiles through the plane\'s view, which a pan slides', () => {
    const r = rig();
    const far = createParallaxLayer<null>({ id: 'far', label: 'far', source: [r.layer('hills')], parallax: { pan: 0.25 } });
    for (let i = 0; i < 4; i++) r.frame([far], at(100));
    expect(new Set(r.draws)).toEqual(new Set(['hills bake']));
    const out = JSON.stringify(r.frame([far], at(120)));
    expect(r.host.stats().baked).toBe(0);
    expect(out).toContain('"kind":"tile"');
    expect(out).toContain(JSON.stringify(viewToMat3(deriveParallaxView(at(120), { pan: 0.25 }))));
  });

  it('keeps one source drawn by two planes apart, and frees a plane\'s tiles when it goes', () => {
    const r = rig();
    const shared = r.layer('hills');
    const plane = (id: string, pan: number) => createParallaxLayer<null>({ id, label: id, source: [shared], parallax: { pan } });
    const both = [plane('a', 0.1), plane('b', 0.9)];
    for (let i = 0; i < 4; i++) r.frame(both, at(1000));
    expect(r.host.stats().baked).toBe(0);
    const two = r.held.size;
    r.frame([both[0]!], at(1000));
    expect(r.held.size).toBeGreaterThan(0);
    expect(r.held.size).toBeLessThan(two);
  });

  it.each([['alone', false], ['beside a tiled source', true]])('keeps the tiles of planes nested in a plane apart, %s', (_name, sibling) => {
    const r = rig();
    const asked = new Set<string>();
    const host = { ...r.host, layerFrame: ((id, ...rest) => { asked.add(id); return r.host.layerFrame(id, ...rest); }) as typeof r.host.layerFrame };
    const inner = (id: string, pan: number) => createParallaxLayer<null>({ id, label: id, source: [r.layer('hills')], parallax: { pan } });
    const outer = createParallaxLayer<null>({
      id: 'outer', label: 'outer', parallax: { pan: 1 },
      source: [inner('a', 0.1), inner('b', 0.9), ...(sibling ? [r.layer('sky')] : [])],
    });
    expect(outer.tilesWithin).toBe(true);
    const frame = () => drawLayers([outer], null, {}, undefined, at(1000), DIMS, undefined, undefined, undefined, undefined, false, host);
    for (let i = 0; i < 4; i++) frame();
    expect(r.draws).not.toContain('hills live');
    expect(r.draws).toContain('hills bake');
    expect(r.host.stats().baked).toBe(0);
    expect(asked.size).toBe(sibling ? 3 : 2);
  });

  it('draws the source live where the canvas keeps no tiles', () => {
    const r = rig();
    const far = createParallaxLayer<null>({ id: 'far', label: 'far', source: [r.layer('hills')], parallax: { pan: 0.25 } });
    drawLayers([far], null, {}, undefined, at(100), DIMS);
    expect(r.draws).toEqual(['hills live']);
  });
});
