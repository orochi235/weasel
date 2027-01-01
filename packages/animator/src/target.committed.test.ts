import { describe, expect, it } from 'vitest';
import { createTarget } from './target';

describe('a target’s committed value', () => {
  it('uses the original options as the receiver for target methods', () => {
    class Model {
      value = 1;
      shown = 0;
      published = 0;
      get() { return this.value; }
      set(value: number) { this.value = value; }
      show(value: number) { this.shown = value; }
      publish() { this.published += 1; }
    }
    const model = new Model();
    const target = createTarget(model);
    expect(target.read()).toBe(1);
    expect(target.committed()).toBe(1);
    target.commit(2);
    expect(model.value).toBe(2);
    expect(model.shown).toBe(2);
    expect(model.published).toBe(1);
  });

  it('is read and written through the target, under whatever is moving it', () => {
    let value = { x: 1, y: 2 };
    const target = createTarget({ get: () => value, set: (v) => { value = v; } });
    expect(target.committed()).toEqual({ x: 1, y: 2 });
    target.commit({ x: 5, y: 6 });
    expect(value).toEqual({ x: 5, y: 6 });
    expect(target.read()).toEqual({ x: 5, y: 6 });
  });

  it('keeps the committed value when an array does not match its inferred axes', () => {
    let value = [10, 20];
    const target = createTarget({ get: () => value, set: (next) => { value = next; } });
    expect(() => target.commit([30])).toThrow(/shape/);
    expect(() => target.commit([30, 40, 50])).toThrow(/shape/);
    expect(target.committed()).toEqual([10, 20]);
    target.commit([30, 40]);
    expect(target.read()).toEqual([30, 40]);
  });

  it('carries the axes it was made with', () => {
    const axes = { count: 1, to: (v: { n: number }) => [v.n], from: (a: ArrayLike<number>) => ({ n: a[0]! }) };
    const target = createTarget({ get: () => ({ n: 3 }), set: () => {}, axes });
    expect(target.axes).toBe(axes);
    expect(createTarget({ get: () => 4, set: () => {} }).axes.to(7)).toEqual([7]);
  });
});

describe('a target committed at rest', () => {
  it('is shown and published at once', () => {
    let value = 1;
    const shown: number[] = [];
    let published = 0;
    const target = createTarget({
      get: () => value, set: (v) => { value = v; },
      show: (v) => shown.push(v), publish: () => { published += 1; },
    });
    target.commit(4);
    expect(shown).toEqual([4]);
    expect(published).toBe(1);
  });
});
