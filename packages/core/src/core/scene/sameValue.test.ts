import { describe, expect, it } from 'vitest';
import { createScene } from './scene';
import { sameValue } from './sameValue';

const sceneOf = <TData>() => createScene<TData, 'shapes'>({ systemLayers: [{ id: 'shapes' }] });
const POSE = { x: 0, y: 0, width: 10, height: 10 };
/** Plain data with a back-reference to its root. */
function cyclic(): Record<string, unknown> {
  const root: Record<string, unknown> = { name: 'root' };
  root.child = { parent: root };
  return root;
}

describe('sameValue', () => {
  it('compares plain objects by their own keys', () => {
    expect(sameValue({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBe(true);
    expect(sameValue({ constructor: Object }, { other: 1 })).toBe(false);
    expect(sameValue({ toString: Object.prototype.toString }, { x: 1 })).toBe(false);
  });

  it('tells a hole from a value', () => {
    // eslint-disable-next-line no-sparse-arrays
    expect(sameValue([, ], ['value'])).toBe(false);
    expect(sameValue(new Array(1), [undefined])).toBe(true);
  });

  it('compares cyclic data by shape without overflowing', () => {
    expect(sameValue(cyclic(), cyclic())).toBe(true);
  });

  it('lets an update from a sparse array to a filled one land', () => {
    const scene = sceneOf<unknown[]>();
    scene.add({ id: 'a', kind: 'mark', layer: 'shapes', pose: POSE, data: new Array(1) });
    const depth = scene.history.undoDepth();
    scene.update('a', { data: ['value'] });
    expect(scene.get('a')!.data).toEqual(['value']);
    expect(scene.history.undoDepth()).toBe(depth + 1);
  });

  it('finishes an update of cyclic data with an equivalent graph', () => {
    const scene = sceneOf<Record<string, unknown>>();
    scene.add({ id: 'a', kind: 'mark', layer: 'shapes', pose: POSE, data: cyclic() });
    expect(() => scene.update('a', { data: cyclic() })).not.toThrow();
  });
});
