import { describe, expect, expectTypeOf, it } from 'vitest';
import { f } from './builder';
import type { ConfigOf, ConfigPath, ValueAtPath } from './types';

describe('ConfigPath', () => {
  it('stops at a Date, a Map, a Set, and a RegExp, which a write replaces whole', () => {
    type Config = { when: Date; seen: Map<string, number>; tags: Set<string>; match: RegExp };
    expectTypeOf<ConfigPath<Config>>().toEqualTypeOf<'when' | 'seen' | 'tags' | 'match'>();
  });

  it("offers an optional record's children", () => {
    expectTypeOf<ConfigPath<{ grid?: { size: number } }>>().toEqualTypeOf<'grid' | 'grid.size'>();
  });

  it('offers a numeric key as the string a path names it by', () => {
    const schema = f.schema({ 0: f.number(1) });
    expectTypeOf<ConfigPath<ConfigOf<typeof schema>>>().toEqualTypeOf<'0'>();
    expectTypeOf<ValueAtPath<ConfigOf<typeof schema>, '0'>>().toEqualTypeOf<number>();
    expect(schema.defaults()).toEqual({ 0: 1 });
  });
});

describe('ValueAtPath', () => {
  it("reads an optional record's field", () => {
    expectTypeOf<ValueAtPath<{ grid?: { size: number } }, 'grid.size'>>().toEqualTypeOf<number>();
  });

  it('reads a field of the variants that have it', () => {
    type Shape = { kind: 'circle'; radius: number } | { kind: 'square'; side: number };
    expectTypeOf<ValueAtPath<{ shape: Shape }, 'shape.radius'>>().toEqualTypeOf<number>();
    expectTypeOf<ValueAtPath<{ shape: Shape }, 'shape.corner'>>().toEqualTypeOf<unknown>();
  });
});

describe('ValueAtPath through an index signature', () => {
  it('reads a numeric index signature at a numeric segment', () => {
    expectTypeOf<
      ValueAtPath<{ weights: Record<number, number> }, 'weights.0'>
    >().toEqualTypeOf<number>();
  });

  it('reads both literal keys and an index signature of one record', () => {
    type Config = { slots: { first: string; [k: number]: boolean } };
    expectTypeOf<ValueAtPath<Config, 'slots.first'>>().toEqualTypeOf<string>();
    expectTypeOf<ValueAtPath<Config, 'slots.3'>>().toEqualTypeOf<boolean>();
  });
});

describe('ValueAtPath in a nested union', () => {
  it("keeps a variant's type where a sibling variant lacks the path", () => {
    type Config = { shape: { params: { radius: number } } | { params: { width: number } } };
    expectTypeOf<ValueAtPath<Config, 'shape.params.radius'>>().toEqualTypeOf<number>();
    expectTypeOf<ValueAtPath<{ a: { b: 1 } } | { a: { c: 2 } }, 'a.b'>>().toEqualTypeOf<1>();
  });

  it('still answers unknown for a path no variant has', () => {
    type Config = { shape: { params: { radius: number } } | { params: { width: number } } };
    expectTypeOf<ValueAtPath<Config, 'shape.params.depth'>>().toEqualTypeOf<unknown>();
  });
});
