import { describe, expect, it } from 'vitest';
import { isSceneLayer, layerRuns, runsKey } from './layerRuns';

const layers = [{ id: 'a' }, { id: 'b' }];
const scenePaints = (id: string) => isSceneLayer(id, layers);

describe('layerRuns', () => {
  it('cuts the stack where who paints changes, and tops it with a page run', () => {
    expect(layerRuns(['grid', 'scene:a', 'scene:b', 'chrome'], scenePaints)).toEqual([
      { by: 'page', ids: ['grid'] }, { by: 'worker', ids: ['scene:a', 'scene:b'] }, { by: 'page', ids: ['chrome'] },
    ]);
    expect(layerRuns(['scene'], (id) => isSceneLayer(id, []))).toEqual([{ by: 'worker', ids: ['scene'] }, { by: 'page', ids: [] }]);
  });

  it('splits the scene around a page layer between two scene layers', () => {
    const runs = layerRuns(['scene:a', 'scene:notes', 'scene:b', 'scene:top'], scenePaints);
    expect(runsKey(runs)).toBe('wpwp');
    expect(runs[1]).toEqual({ by: 'page', ids: ['scene:notes'] });
    expect(runs[3]).toEqual({ by: 'page', ids: ['scene:top'] });
    expect(runs[2]).toEqual({ by: 'worker', ids: ['scene:b'] });
  });

  it('knows a scene layer by its key', () => {
    expect(isSceneLayer('scene', [])).toBe(true);
    expect(isSceneLayer('scene', layers)).toBe(false);
    expect(isSceneLayer('scene:x', layers)).toBe(false);
    expect(isSceneLayer('scene:x', [...layers, { id: 'x' }])).toBe(true);
  });
});
