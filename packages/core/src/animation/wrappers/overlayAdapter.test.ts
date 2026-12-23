import { describe, expect, it } from 'vitest';
import { overlayAdapter } from './overlayAdapter';

class Store {
  #size = 2;
  label = 'store';
  get size(): number { return this.#size; }
  grow(): number { return ++this.#size; }
}

const OWN = Symbol('own');
const laid = () => {
  const store = new Store();
  return { store, wrapped: overlayAdapter(store, { label: 'laid', [OWN]: 1 }) };
};

describe('overlayAdapter', () => {
  it('is an instance of the class it wraps, with that class as its constructor', () => {
    const { wrapped } = laid();
    expect(wrapped).toBeInstanceOf(Store);
    expect(wrapped.constructor).toBe(Store);
  });

  it('refuses a write the adapter refuses, and passes on one it takes', () => {
    const { store, wrapped } = laid();
    expect(() => { (wrapped as { size: number }).size = 9; }).toThrow(TypeError);
    expect(wrapped.size).toBe(2);
    (wrapped as Store & { extra?: number }).extra = 3;
    expect((store as Store & { extra?: number }).extra).toBe(3);
  });

  it('keeps an overridden member apart from the adapter', () => {
    const { store, wrapped } = laid();
    wrapped.label = 'changed';
    expect([wrapped.label, store.label]).toEqual(['changed', 'store']);
  });

  it('spreads into every member the adapter has, bound to it, and every override', () => {
    const { store, wrapped } = laid();
    const spread = { ...wrapped } as Store & { [OWN]: number };
    expect(spread.grow()).toBe(3);
    expect(store.size).toBe(3);
    expect([spread.label, spread[OWN]]).toEqual(['laid', 1]);
    expect(Object.keys(spread)).not.toContain('constructor');
  });
});
