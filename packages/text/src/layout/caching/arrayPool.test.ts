import { beforeEach, describe, expect, it } from 'vitest';
import {
  ARRAY_POOL_BUCKETS, ARRAY_POOL_LIMIT, giveDoubles, giveRefs, pooledElements, takeDoubles, takeRefs,
  _pooledLengthsForTests, _resetArrayPoolForTests,
} from './arrayPool';

beforeEach(() => _resetArrayPoolForTests());

describe('array pool', () => {
  it('drops the least recently used lengths to make room for a new one', () => {
    const big = ARRAY_POOL_LIMIT / 2;
    for (let k = 0; k < 2; k++) giveDoubles(new Array<number>(big).fill(0.5));
    const fresh = new Array<number>(100).fill(0.5);
    giveDoubles(fresh);
    expect(takeDoubles(100)).toBe(fresh);
    expect(pooledElements()).toBeLessThanOrEqual(ARRAY_POOL_LIMIT);
  });

  it('keeps an array handed back after the pool fills with lengths nobody takes', () => {
    for (let n = 1000; pooledElements() < ARRAY_POOL_LIMIT - 2000; n++) giveRefs(new Array<unknown>(n));
    const fresh = new Array<unknown>(5000);
    giveRefs(fresh);
    expect(takeRefs(5000)).toBe(fresh);
  });

  it('keeps no more lengths than its bucket cap', () => {
    for (let n = 1; n <= ARRAY_POOL_BUCKETS * 2; n++) giveDoubles(takeDoubles(n));
    expect(_pooledLengthsForTests()).toBe(ARRAY_POOL_BUCKETS);
  });
});
