import { expect, it } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

it('leaves a pre-existing item alone when a later op throws', () => {
  const h = createHistory({});
  let present = true;
  const insert: Op = {
    apply: () => false,
    invert: () => ({ apply: () => { present = false; }, invert: () => insert }),
  };
  const fail: Op = { apply: () => { throw new Error('fail'); }, invert: () => fail };
  expect(() => h.applyOps([insert, fail], 'insert')).toThrow('fail');
  expect(present).toBe(true);
});
