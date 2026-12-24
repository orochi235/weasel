import { describe, expect, it } from 'vitest';
import type { PrefLeaf, PrefNumber } from '@weasel-js/prefs';
import { boundAt, leafAcross } from './nodeBounds';
import type { PanelRecord } from './model';

const num = (extra: Record<string, unknown>): PrefLeaf => ({ kind: 'number', name: 'N', description: '', default: 0, ...extra }) as PrefLeaf;
const object = (children: Record<string, unknown>): PrefLeaf => ({ kind: 'object', name: 'O', description: '', default: {}, children }) as PrefLeaf;
const capAt = (path: string) => ({ maxAt: (read: (p: string) => unknown) => read(path) });
const record = (values: Record<string, unknown>): PanelRecord => ({ valueAt: (path) => values[path] });

describe('leafAcross', () => {
  it('draws a bounded number over a very large selection with the loosest bound', () => {
    const leaf = { kind: 'number', name: 'W', description: '', default: 0, maxAt: (read: (p: string) => unknown) => read('data.cap') } as unknown as PrefLeaf;
    const records = Array.from({ length: 500_000 }, (_, i) => record({ 'data.cap': i % 7 }));
    expect((leafAcross(leaf, records) as PrefNumber).max).toBe(6);
  });
});

describe('boundAt', () => {
  it('holds a field under a dotted key to its record, where the write nests it', () => {
    const leaf = object({ 'nib.angle': num(capAt('data.cap')) });
    expect(boundAt(leaf, record({ 'data.cap': 30 }), { nib: { angle: 60 } }, { nib: { angle: 10 } })).toEqual({ nib: { angle: 30 } });
  });

  it('leaves a field lifted from a held scalar as it was, as it would a stored object', () => {
    const stroke = { ...object({ width: num(capAt('data.cap')), dash: num({}) }), fromScalar: (v: unknown) => ({ width: v, dash: 0 }) } as PrefLeaf;
    expect(boundAt(stroke, record({ 'data.cap': 30 }), { width: 80, dash: 4 }, 80)).toEqual({ width: 80, dash: 4 });
  });
});

describe('boundAt and leafAcross inside unions, lists, and maps', () => {
  const capped = num(capAt('data.capacity'));
  const union = {
    kind: 'union', name: 'U', description: '', default: { type: 'a', load: 0 }, tag: 'type',
    variants: { a: object({ load: capped }), b: object({ other: num({}) }) },
  } as unknown as PrefLeaf;
  const at30 = record({ 'data.capacity': 30 });

  it("holds a union variant's field to its record's bound", () => {
    expect(boundAt(union, at30, { type: 'a', load: 80 }, { type: 'a', load: 10 })).toEqual({ type: 'a', load: 30 });
    expect(boundAt(union, at30, { type: 'a', load: 80 }, { type: 'b', other: 1 })).toEqual({ type: 'a', load: 30 });
  });

  it('holds each number of a list or a map to its record, leaving the entries the write kept', () => {
    const list = { kind: 'list', name: 'L', description: '', default: [], item: capped } as unknown as PrefLeaf;
    expect(boundAt(list, at30, [80, 10, 50], [80, 10])).toEqual([80, 10, 30]);
    expect(boundAt(list, at30, [80, 10])).toEqual([30, 10]);
    const map = { kind: 'map', name: 'M', description: '', default: {}, item: capped } as unknown as PrefLeaf;
    expect(boundAt(map, at30, { x: 80, y: 10 })).toEqual({ x: 30, y: 10 });
    // A map's keys are literal: a dot in one names no nesting, so an entry the write kept is left alone.
    expect(boundAt(map, at30, { 'foo.bar': 80, y: 50 }, { 'foo.bar': 80, y: 10 })).toEqual({ 'foo.bar': 80, y: 30 });
  });

  it("draws a union variant's field, and a list's or map's item, with the loosest bound across records", () => {
    const records = [at30, record({ 'data.capacity': 60 })];
    const drawn = leafAcross(union, records) as unknown as { variants: { a: { children: { load: { max: number } } } } };
    expect(drawn.variants.a.children.load.max).toBe(60);
    const list = { kind: 'list', name: 'L', description: '', default: [], item: capped } as unknown as PrefLeaf;
    expect((leafAcross(list, records) as unknown as { item: { max: number } }).item.max).toBe(60);
    const plain = { kind: 'list', name: 'L', description: '', default: [], item: num({}) } as unknown as PrefLeaf;
    expect(leafAcross(plain, records)).toBe(plain);
  });
});
