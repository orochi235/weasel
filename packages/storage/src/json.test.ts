import { expect, it, vi } from 'vitest';
import { isJsonSafe, jsonLossWarner, sameStored } from './json';

it('reads two values a JSON store keeps alike as the same, and a bigint as the digits it is stored as', () => {
  expect(sameStored({ a: [1, 2], b: 'x' }, { a: [1, 2], b: 'x' })).toBe(true);
  expect(sameStored({ n: 12n }, { n: 12n })).toBe(true);
  expect(sameStored({ n: 12n }, { n: 13n })).toBe(false);
  expect(sameStored(undefined, null)).toBe(false);
});

it('answers false for a value JSON cannot write, rather than throwing', () => {
  const loop: Record<string, unknown> = {};
  loop.self = loop;
  const again: Record<string, unknown> = {};
  again.self = again;
  expect(sameStored(loop, again)).toBe(false);
  expect(sameStored(loop, loop)).toBe(true);
  expect(sameStored(undefined, () => {})).toBe(false);
});

it('calls a value with a key JSON skips unsafe: a symbol key, or a key that is not enumerable', () => {
  expect(isJsonSafe({ a: 2 })).toBe(true);
  expect(isJsonSafe([1, 2])).toBe(true);
  expect(isJsonSafe({ [Symbol('id')]: 1, a: 2 })).toBe(false);
  expect(isJsonSafe(Object.assign([1], { [Symbol('id')]: 1 }))).toBe(false);
  expect(isJsonSafe(Object.defineProperty({ a: 2 }, 'b', { value: 3, enumerable: false }))).toBe(false);
});

it('forgets a key once it holds nothing or a value JSON keeps, so it warns again if the key loses data later', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const warner = jsonLossWarner('a test store');
  const check = (key: string, value: unknown): void => warner.writing(key, value, () => true)();
  check('a', new Date(0));
  check('a', new Date(1));
  check('a', undefined);
  check('a', new Date(2));
  check('b', new Date(0));
  check('b', 'fine');
  check('b', new Date(1));
  expect(warn).toHaveBeenCalledTimes(4);
  warn.mockRestore();
});

it('remembers no warned key the store has lost by its next warning', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const warner = jsonLossWarner('a test store');
  const store = new Set<string>();
  const held = vi.fn((key: string) => store.has(key));
  const write = (key: string): void => {
    warner.writing(key, new Date(0), held)();
    store.add(key);
  };
  write('a');
  write('b');
  store.clear();
  write('c');
  held.mockClear();
  write('d');
  expect(held.mock.calls).toEqual([['c']]);
  write('a');
  expect(warn).toHaveBeenCalledTimes(5);
  warn.mockRestore();
});

it('compares values the JSON adapter writes as null with their read-back', () => {
  expect(sameStored(Symbol.for('automatic'), null)).toBe(true);
  expect(sameStored(null, () => {})).toBe(true);
  expect(sameStored({ toJSON: () => undefined }, null)).toBe(true);
});

it('detects shared references across JSON arrays and records', () => {
  const item = { size: 1 };
  expect(isJsonSafe({ item, list: [item] })).toBe(false);
  expect(isJsonSafe({ item, list: [{ ...item }] })).toBe(true);
});
