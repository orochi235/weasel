import { expect, it, vi } from 'vitest';
import { recentlyRead } from './recent';

/** A cache of `most`, whose values are their own weights, and the keys it made, in order. */
const cache = (most: number) => {
  const read = recentlyRead<number>(most, (_, value) => value), made: string[] = [];
  return { made, read: (key: string, weight: number) => read(key, () => { made.push(key); return weight; }) };
};

it('makes a value once, and holds one that is undefined', () => {
  const read = recentlyRead<number | undefined>(10, () => 1), make = vi.fn(() => undefined);
  expect([read('a', make), read('a', make)]).toEqual([undefined, undefined]);
  expect(make).toHaveBeenCalledTimes(1);
});

it('lets go of what was read longest ago, and of no more than it has to', () => {
  const { made, read } = cache(8);
  for (const key of ['a', 'b', 'c', 'd', 'a', 'e']) read(key, 2);
  expect(made).toEqual(['a', 'b', 'c', 'd', 'e']);
  for (const key of ['a', 'c', 'd', 'e']) read(key, 2);
  expect(made).toHaveLength(5);
  read('b', 2);
  expect(made).toHaveLength(6);
});

it('holds one value over its whole room, beside others', () => {
  const { made, read } = cache(8);
  for (let round = 0; round < 3; round++) for (const [key, weight] of [['huge', 1000], ['a', 2], ['b', 2], ['c', 2]] as const) read(key, weight);
  expect(made).toEqual(['huge', 'a', 'b', 'c']);
});

it('holds no more than four such values', () => {
  const { made, read } = cache(8);
  for (const key of ['a', 'b', 'c', 'd', 'e', 'a']) read(key, 1000);
  expect(made).toEqual(['a', 'b', 'c', 'd', 'e', 'a']);
});
