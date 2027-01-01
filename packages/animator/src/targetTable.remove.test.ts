import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from './createHostedAnimator';
import { createTargetTable, type TargetTable } from './targetTable';
import type { Target } from './target';
import type { Animator } from './types';

function setup() {
  let now = 0;
  const hosted = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  const at = (t: number): void => { now = t; hosted.tick(t); };
  return { animator: hosted.animator, at };
}

type Reply = (table: TargetTable, row: number, target: Target<number[]>, animator: Animator) => void;

/** A table whose row 0 is mid-tween, and whose `reply` runs from the table's `set` callback, or
 *  from a `cancel` listener, once `remove(0)` stops it. */
function removing(from: 'set' | 'cancel', reply: Reply) {
  const { animator, at } = setup();
  let replying = false;
  let replied = false;
  let failed: unknown = null;
  // Caught here, since a listener's throw may be logged rather than passed on.
  const run = (): void => {
    if (!replying) return;
    replying = false;
    replied = true;
    try { reply(table, row, target, animator); } catch (e) { failed = e; }
  };
  const table = createTargetTable({ axes: 1, set: () => { if (from === 'set') run(); } });
  const stop = animator.watch((e) => { if (e.type === 'cancel' && from === 'cancel') run(); });
  const row = table.add([0]);
  table.add([5]);
  const target = table.target(row);
  animator.tween({ target, to: [10], ms: 100 });
  at(0);
  at(50);
  replying = true;
  table.remove(row);
  stop();
  expect(replied).toBe(true);
  if (failed) throw failed;
  return { animator, at, table };
}

describe.each(['set', 'cancel'] as const)('a row removed while its %s callback runs', (from) => {
  it('frees its index once when the callback removes it again', () => {
    const { table } = removing(from, (t, row) => { t.remove(row); });
    expect(table.size).toBe(1);
    const a = table.add([1]);
    const b = table.add([2]);
    expect(a).not.toBe(b);
    expect(table.size).toBe(3);
  });

  it('refuses a tween or a hold started on it, and target and set', () => {
    const { animator, at } = removing(from, (t, row, target, a) => {
      expect(() => t.target(row)).toThrow(/being removed/);
      expect(() => t.set(row, [3])).toThrow(/being removed/);
      expect(() => target.commit([3])).toThrow(/removed/);
      expect(a.canMove(target)).toBe(false);
      expect(() => a.tween({ target, to: [20], ms: 100 })).toThrow(/removed/);
      expect(() => a.hold({ target, value: [20] })).toThrow(/removed/);
    });
    at(100);
    expect(animator.isActive()).toBe(false);
  });

  it('gives an add made in the callback another index', () => {
    let added = -1;
    const { table } = removing(from, (t) => { added = t.add([7]); });
    expect(added).not.toBe(0);
    expect(table.add([8])).toBe(0);
  });
});

describe('a row whose set callback throws as it is removed', () => {
  it('is taken out whole', () => {
    const { animator, at } = setup();
    let boom = false;
    const table = createTargetTable({ axes: 1, set: () => { if (boom) throw new Error('set'); } });
    const row = table.add([0]);
    animator.tween({ target: table.target(row), to: [10], ms: 100 });
    at(0);
    at(50);
    boom = true;
    expect(() => table.remove(row)).toThrow('set');
    boom = false;
    expect(() => table.target(row)).toThrow(/not in use/);
    expect(table.size).toBe(0);
    expect(table.add([1])).toBe(row);
    expect(table.size).toBe(1);
  });
});
