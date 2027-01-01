import { describe, expect, expectTypeOf, it } from 'vitest';
import { getOwn, hasOwnKey } from './getOwn';

describe('getOwn', () => {
  it('reads an own key, and a key named like an Object.prototype member as absent', () => {
    const table: Record<string, number> = { a: 1 };
    expect(getOwn(table, 'a')).toBe(1);
    expect(getOwn(table, 'b')).toBeUndefined();
    expect(getOwn(table, 'constructor')).toBeUndefined();
    expect(getOwn(table, 'toString')).toBeUndefined();
    expect(getOwn(table, '__proto__')).toBeUndefined();
  });

  it('reads such a key when the record holds it itself', () => {
    const table = JSON.parse('{"__proto__": 2, "toString": 3}') as Record<string, number>;
    expect(getOwn(table, '__proto__')).toBe(2);
    expect(getOwn(table, 'toString')).toBe(3);
    expect(getOwn(Object.create(null) as Record<string, number>, 'toString')).toBeUndefined();
  });

  it('takes an interface that indexes only strings, and a symbol key where the record types one', () => {
    interface ByName { readonly [name: string]: number }
    const byName: ByName = { a: 1 };
    expect(getOwn(byName, 'a')).toBe(1);
    const tag = Symbol('tag');
    // @ts-expect-error a string-indexed record says nothing about what a symbol key holds
    getOwn(byName, tag);
    const tagged: Record<PropertyKey, number> = { [tag]: 2 };
    expect(getOwn(tagged, tag)).toBe(2);
  });

  it('reads nothing from no record', () => {
    expect(getOwn(undefined, 'a')).toBeUndefined();
    expect(getOwn(null, 'a')).toBeUndefined();
  });
});

describe('hasOwnKey', () => {
  it('counts only own keys', () => {
    const table = { light: 1, dark: 2 } as const;
    expect(hasOwnKey(table, 'light')).toBe(true);
    expect(hasOwnKey(table, 'constructor')).toBe(false);
    expect(hasOwnKey(table, 'hasOwnProperty')).toBe(false);
  });

  it('narrows a string naming a numeric key to its string form, as the runtime value is', () => {
    const table: { 0: string; a: string } = { 0: 'zero', a: 'a' };
    const key: string = Object.keys(table)[0] ?? '';
    if (hasOwnKey(table, key)) expectTypeOf(key).toEqualTypeOf<'0' | 'a'>();
    const index: number = 0;
    if (hasOwnKey(table, index)) expectTypeOf(index).toEqualTypeOf<0>();
  });

  it('narrows numeric probes to canonical string keys in their numeric form', () => {
    const table = { '0': 'zero', '-2.5': 'negative fraction', '01': 'padded', '-0': 'negative zero' };
    const probe: number = Number('0');
    expect(hasOwnKey(table, probe)).toBe(true);
    if (hasOwnKey(table, probe)) expectTypeOf(probe).toEqualTypeOf<0 | -2.5>();

    const stringProbe: string = String(probe);
    if (hasOwnKey(table, stringProbe)) {
      expectTypeOf(stringProbe).toEqualTypeOf<'0' | '-2.5' | '01' | '-0'>();
    }
  });

  it('keeps a numeric probe that misses a table keyed by an infinity a number, since a finite one misses too', () => {
    const table = { Infinity: 'Unlimited' };
    const key = 42 as string | number;
    expect(hasOwnKey(table, key)).toBe(false);
    if (hasOwnKey(table, key)) expectTypeOf(key).toEqualTypeOf<string | number>();
    else expectTypeOf(key).toEqualTypeOf<string | number>();
  });

  it('narrows nothing on a table keyed by a broad type, so a missed string stays a string', () => {
    const table: Record<string, number> = { a: 1 };
    const key: string = 'b';
    expect(hasOwnKey(table, key)).toBe(false);
    if (hasOwnKey(table, key)) expectTypeOf(key).toEqualTypeOf<string>();
    else expectTypeOf(key).toEqualTypeOf<string>();
  });

  it('keeps both branches wide on optional and mixed tables', () => {
    const optional: { label?: string } = {};
    const mixed: { label?: string; count: number } = { count: 1 };
    const key = 'label' as 'label' | 'count' | 'other';
    expect(hasOwnKey(optional, key)).toBe(false);
    expect(hasOwnKey(mixed, 'count')).toBe(true);
    if (hasOwnKey(optional, key)) expectTypeOf(key).toEqualTypeOf<'label' | 'count' | 'other'>();
    else expectTypeOf(key).toEqualTypeOf<'label' | 'count' | 'other'>();
    if (hasOwnKey(mixed, key)) expectTypeOf(key).toEqualTypeOf<'label' | 'count' | 'other'>();
    else expectTypeOf(key).toEqualTypeOf<'label' | 'count' | 'other'>();
  });

  it('still narrows both branches on a table of literal keys', () => {
    const table = { light: 1, dark: 2 } as const;
    const key = 'light' as 'light' | 'dark' | 'dim';
    if (hasOwnKey(table, key)) expectTypeOf(key).toEqualTypeOf<'light' | 'dark'>();
    else expectTypeOf(key).toEqualTypeOf<'dim'>();
  });
});
