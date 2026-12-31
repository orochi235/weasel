import { describe, it, expect } from 'vitest';
import { createScene } from '../scene';
import { detach, own } from './owned';

describe('own', () => {
  it('freezes the nested values of an object the caller froze only at the top', () => {
    const data = own(Object.freeze({ style: { fill: 'red' }, stops: [{ at: 0 }] }));
    expect(Object.isFrozen(data.style)).toBe(true);
    expect(Object.isFrozen(data.stops[0])).toBe(true);
  });

  it('freezes a cyclic plain object without looping', () => {
    const a: { self?: unknown; inner: { n: number } } = { inner: { n: 1 } };
    a.self = a;
    own(a);
    expect(Object.isFrozen(a.inner)).toBe(true);
  });
});

describe('detach', () => {
  it('copies a cycle and a value reached twice once each, keeping the shape', () => {
    const shared = { n: 1 };
    const a: { self?: unknown; one: unknown; two: unknown; list: unknown[] } = { one: shared, two: shared, list: [] };
    a.self = a;
    a.list.push(a.list, shared);
    const copy = detach(a);
    expect(copy).not.toBe(a);
    expect(copy.self).toBe(copy);
    expect(copy.one).not.toBe(shared);
    expect(copy.two).toBe(copy.one);
    expect(copy.list[0]).toBe(copy.list);
    expect(copy.list[1]).toBe(copy.one);
  });

  it('keeps an own __proto__ as a key, and a null prototype', () => {
    const value = JSON.parse('{"__proto__": {"x": 1}}') as Record<string, unknown>;
    const copy = detach(value);
    expect(Object.getPrototypeOf(copy)).toBe(Object.prototype);
    expect(Object.hasOwn(copy, '__proto__')).toBe(true);
    const bare = Object.assign(Object.create(null) as Record<string, number>, { k: 1 });
    expect(Object.getPrototypeOf(detach(bare))).toBeNull();
  });
});

it('freezes symbol-keyed node data and detaches it for a scene snapshot', () => {
  const metadata = Symbol('metadata');
  const data = { [metadata]: { label: 'original' } };
  const scene = createScene<typeof data, 'main'>({ systemLayers: [{ id: 'main' }] });
  scene.add({ kind: 'mark', layer: 'main', data, pose: { x: 0, y: 0, width: 1, height: 1 } });

  const snapshot = scene.toJSON().nodes[0]!.data;
  expect(snapshot[metadata]).toEqual(data[metadata]);
  expect(Object.isFrozen(data[metadata])).toBe(true);
  snapshot[metadata].label = 'edited';
  expect(data[metadata].label).toBe('original');
});
