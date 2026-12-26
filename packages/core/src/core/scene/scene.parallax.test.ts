import { describe, it, expect } from 'vitest';
import { createScene, loadScene } from './scene';

type L = 'sky' | 'main' | 'fg';

const make = () => createScene<unknown, L>({
  systemLayers: [{ id: 'sky', parallax: { pan: 0.2 } }, { id: 'main' }],
});

describe('scene layer parallax', () => {
  it('carries the factor a system layer declares, and none by default', () => {
    const scene = make();
    expect(scene.layers[0].parallax).toEqual({ pan: 0.2 });
    expect(scene.layers[1].parallax).toBeUndefined();
  });

  it('takes one on a user layer', () => {
    const scene = make();
    scene.addLayer({ id: 'fg', name: 'Foreground', parallax: { pan: 1.3, zoom: 1.5 } });
    expect(scene.layers[2].parallax).toEqual({ pan: 1.3, zoom: 1.5 });
  });

  it('records nothing for a factor equal to the one the layer has', () => {
    const scene = make();
    const entries = scene.historyEntries().length;
    scene.setLayerParallax('sky', { pan: 0.2 });
    expect(scene.historyEntries()).toHaveLength(entries);
  });

  it('sets and clears it as an undoable step', () => {
    const scene = make();
    scene.setLayerParallax('main', { pan: 0.5 });
    expect(scene.layers[1].parallax).toEqual({ pan: 0.5 });
    scene.setLayerParallax('main', undefined);
    expect(scene.layers[1].parallax).toBeUndefined();
    scene.undo();
    expect(scene.layers[1].parallax).toEqual({ pan: 0.5 });
    scene.undo();
    expect(scene.layers[1].parallax).toBeUndefined();
  });

  it('records nothing when written untracked, which is how an animation drives it', () => {
    const scene = make();
    scene.untracked(() => scene.setLayerParallax('sky', { pan: 0.4 }));
    expect(scene.layers[0].parallax).toEqual({ pan: 0.4 });
    expect(scene.canUndo()).toBe(false);
  });

  it('round-trips through toJSON', () => {
    const scene = make();
    scene.addLayer({ id: 'fg', name: 'Foreground', parallax: { pan: 1.3 } });
    const json = scene.toJSON();
    expect(json.systemLayers[1].parallax).toBeUndefined();
    const back = loadScene(json);
    expect(back.layers.map((l) => l.parallax)).toEqual([{ pan: 0.2 }, undefined, { pan: 1.3 }]);
  });

  it('holds point objects it is handed as plain ones, so its snapshot loads, through every entry point and undo', () => {
    class Point {
      readonly #x: number;
      readonly #y: number;
      constructor(x: number, y: number) { this.#x = x; this.#y = y; }
      get x() { return this.#x; }
      get y() { return this.#y; }
    }
    const p = (x: number, y: number) => new Point(x, y) as unknown as { x: number; y: number };
    const given = { pan: p(0.5, 0.25), zoom: p(1, 2), anchor: p(10, 20) };
    const plain = { pan: { x: 0.5, y: 0.25 }, zoom: { x: 1, y: 2 }, anchor: { x: 10, y: 20 } };
    const scene = createScene<unknown, L>({ systemLayers: [{ id: 'sky', parallax: given }, { id: 'main' }] });
    scene.addLayer({ id: 'fg', name: 'Foreground', parallax: given });
    scene.setLayerParallax('main', given);
    for (const layer of scene.layers) expect(layer.parallax).toEqual(plain);
    const reload = () => loadScene(scene.toJSON());
    expect(reload().layers.map((l) => l.parallax)).toEqual([plain, plain, plain]);
    scene.undo();
    scene.redo();
    expect(scene.layers[1].parallax).toEqual(plain);
    expect(() => reload()).not.toThrow();
  });
});

