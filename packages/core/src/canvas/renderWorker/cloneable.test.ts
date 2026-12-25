import { describe, expect, it } from 'vitest';
import { cloneablePart } from './cloneable';

describe('cloneablePart', () => {
  it('keeps an object that refers to itself, dropping only its callback', () => {
    const node: Record<string, unknown> = { name: 'a', onTap: () => {} };
    node.self = node;
    const dropped: string[] = [];
    const kept = cloneablePart({ node }, dropped) as { node: Record<string, unknown> };
    expect(dropped).toEqual(['node.onTap']);
    expect(kept.node.name).toBe('a');
    expect(kept.node.self).toBe(kept.node);
    expect(() => structuredClone(kept)).not.toThrow();
  });

  it('keeps an array cycle', () => {
    const list: unknown[] = [1, () => {}];
    list.push(list);
    const dropped: string[] = [];
    const kept = cloneablePart(list, dropped) as unknown[];
    expect(dropped).toEqual(['[1]']);
    expect(kept[0]).toBe(1);
    expect(kept[1]).toBeUndefined();
    expect(kept[2]).toBe(kept);
  });

  it('keeps one object reached by two paths as one copy, and reports its refused part once', () => {
    const shared = { x: 1, fn: () => {} };
    const dropped: string[] = [];
    const kept = cloneablePart({ a: shared, b: shared }, dropped) as { a: object; b: object };
    expect(kept.a).toBe(kept.b);
    expect(kept.a).toEqual({ x: 1 });
    expect(dropped).toEqual(['a.fn']);
  });
});
