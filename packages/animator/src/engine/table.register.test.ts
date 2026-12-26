import { describe, expect, it } from 'vitest';
import { AnimatorEventHub } from '../observe';
import { createTable } from './table';

describe('a registration whose interrupt throws', () => {
  it('stops the voices the new animation cued, forgets their clock, and throws to the caller', () => {
    const abandoned: number[] = [];
    const table = createTable({
      codec: { abandon(id) { abandoned.push(id); }, rate() {}, clockOf: () => undefined, seat() {}, ahead() {}, release() {} },
      hub: new AnimatorEventHub(),
      elapsed: () => 0,
      direction: () => 1,
      ahead: () => 0,
      seedClock() {},
      showNow() {},
      resting: () => false,
      framing: () => false,
      requestFrame() {},
    });
    table.register({ id: 1, kind: 'tween', cancelKey: 'k', tick: () => false, onCancel: () => { throw new Error('bad cancel'); } });
    expect(() => table.register({ id: 2, kind: 'tween', cancelKey: 'k', tick: () => false })).toThrow('bad cancel');
    expect(abandoned).toEqual([2]);
    expect(table.animations.has(2)).toBe(false);
  });
});

describe('a registration whose frame request throws', () => {
  it('takes the entry off the table and throws to the caller', () => {
    const table = createTable({
      codec: { abandon() {}, rate() {}, clockOf: () => undefined, seat() {}, ahead() {}, release() {} },
      hub: new AnimatorEventHub(),
      elapsed: () => 0,
      direction: () => 1,
      ahead: () => 0,
      seedClock() {},
      showNow() {},
      resting: () => false,
      framing: () => false,
      requestFrame() { throw new Error('no frames'); },
    });
    expect(() => table.register({ id: 1, kind: 'keepAlive', tick: () => false })).toThrow('no frames');
    expect(table.animations.size).toBe(0);
  });
});
