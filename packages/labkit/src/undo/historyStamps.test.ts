import { createHistory, type Op } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import { stampEdits, stampOf } from './historyStamps';

const step = (n: number): Op => ({
  name: 'test:step',
  args: n,
  apply: () => {},
  invert: () => step(-n),
});

describe('stampEdits', () => {
  it('keeps the stamps of a kept branch’s entries when it drops those of entries let go', () => {
    const history = createHistory(null, { branching: true, now: () => 1000 });
    const stamps = new Map<number, number>();
    const off = stampEdits(history, stamps);
    for (let i = 1; i <= 30; i++) history.recordEntry([step(i)], 'kept');
    const [kept] = history.entries().undo;
    if (!kept) throw new Error('no entry recorded');
    const stamp = stamps.get(kept.id);
    // The 30 entries become a branch the history keeps, which outnumbers its stacks.
    history.goto(0);
    for (let i = 31; i <= 33; i++) history.recordEntry([step(i)], 'later');
    off();
    history.goto(0);
    history.switchBranch(kept.id);
    expect(stampOf(history, stamps, 'redo')).toBe(stamp);
    expect(stamp).not.toBe(1000);
  });
});
