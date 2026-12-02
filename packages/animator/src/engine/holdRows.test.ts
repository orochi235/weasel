import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTargetTable } from '../targetTable';

function hosted() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: h.animator, tick: (t: number) => { now = t; h.tick(t); } };
}

describe('a rows hold', () => {
  it('shows only the hold left on a row once another is released without commit', () => {
    const a = hosted();
    const table = createTargetTable({ axes: 1, set: () => {} });
    for (let r = 0; r < 2; r++) table.add([0]);
    const under = a.animator.holdRows({ table, cancelKey: 'under' });
    under.values.set([10, 10]);
    under.touch();
    const top = a.animator.holdRows({ table, cancelKey: 'top' });
    top.values.set([20, 20]);
    top.touch();
    a.tick(16);
    expect(table.target(0).read()).toEqual([15]);
    top.release({ commit: false });
    a.tick(32);
    expect(table.target(0).read()).toEqual([10]);
    expect(table.target(1).read()).toEqual([10]);
  });

  it('finishes once every row it held has been let go', () => {
    const a = hosted();
    const table = createTargetTable({ axes: 1, set: () => {} });
    for (let r = 0; r < 2; r++) table.add([0]);
    a.animator.holdRows({ table, cancelKey: 'k' });
    table.target(0).stop();
    expect(a.animator.isActive('k')).toBe(true);
    table.remove(1);
    expect(a.animator.isActive('k')).toBe(false);
  });

  it('lets every row go when the frame it asks for throws as it opens', () => {
    let fail = false;
    const h = createHostedAnimator({ now: () => 0, requestFrame: () => { if (fail) throw new Error('frame'); } });
    const table = createTargetTable({ axes: 1, set: () => {} });
    for (let r = 0; r < 2; r++) table.add([0]);
    fail = true;
    expect(() => h.animator.holdRows({ table, cancelKey: 'k' })).toThrow('frame');
    fail = false;
    for (const r of [0, 1]) expect(table.target(r).active).toBe(false);
  });
});
