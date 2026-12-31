import { describe, expect, it } from 'vitest';
import { deepEqual } from '@weasel-js/registry';
import { createScene } from '../scene';
import { sameValue } from './sameValue';
import { asNodeId } from '../types';

const sceneOf = <TData>() => createScene<TData, 'shapes'>({ systemLayers: [{ id: 'shapes' }] });
const POSE = { x: 0, y: 0, width: 10, height: 10 };
const A = asNodeId('a');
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

  it('answers a flat plain object as deepEqual does', () => {
    const sym = Symbol('s');
    const fn = () => {};
    const pairs: [unknown, unknown][] = [
      [{ x: 1, y: 2 }, { x: 1, y: 2 }], [{ x: 1, y: 2 }, { x: 1, y: 3 }], [{ x: 1 }, { x: 1, y: undefined }],
      [{ [sym]: 1, x: 1 }, { [sym]: 2, x: 1 }], [{ f: fn }, { f: fn }], [{ f: fn }, { f: () => {} }],
      [{ x: NaN }, { x: NaN }], [{ x: 0 }, { x: -0 }], [{ d: new Date(0) }, { d: new Date(0) }],
      [Object.defineProperty({}, 'x', { value: 1, enumerable: false }), {}], [{ x: 1 }, Object.create(null, { x: { value: 1, enumerable: true } })],
    ];
    for (const [a, b] of pairs) expect(sameValue(a, b)).toBe(deepEqual(a, b));
  });

  it('tells a hole from a value', () => {
    expect(sameValue([, ], ['value'])).toBe(false);
    expect(sameValue(new Array(1), [undefined])).toBe(true);
  });

  it('compares cyclic data by shape without overflowing', () => {
    expect(sameValue(cyclic(), cyclic())).toBe(true);
  });

  it('lets an update from a sparse array to a filled one land', () => {
    const scene = sceneOf<unknown[]>();
    scene.add({ id: A, kind: 'mark', layer: 'shapes', pose: POSE, data: new Array(1) });
    const depth = scene.history.undoDepth();
    scene.update(A, { data: ['value'] });
    expect(scene.get(A)!.data).toEqual(['value']);
    expect(scene.history.undoDepth()).toBe(depth + 1);
  });

  it('finishes an update of cyclic data with an equivalent graph', () => {
    const scene = sceneOf<Record<string, unknown>>();
    scene.add({ id: A, kind: 'mark', layer: 'shapes', pose: POSE, data: cyclic() });
    expect(() => scene.update(A, { data: cyclic() })).not.toThrow();
  });
});
