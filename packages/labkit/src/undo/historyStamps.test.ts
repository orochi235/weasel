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

  it('keeps the stamps of a kept branch whose entries a snapshot leaves out', () => {
    const history = createHistory(null, { branching: true, now: () => 1000 });
    const stamps = new Map<number, number>();
    const off = stampEdits(history, stamps);
    const session: Op = { sessionOnly: true, apply: () => {}, invert: () => session };
    const nameless: Op = { apply: () => {}, invert: () => nameless };
    history.recordEntry([session], 'guide');
    history.recordEntry([nameless], 'state');
    history.recordEntry([step(1)], 'after');
    const kept = history.entries().undo.map((e) => e.id);
    const was = kept.map((id) => stamps.get(id));
    history.goto(0);
    for (let i = 0; i < 40; i++) history.recordEntry([step(i)], 'later');
    off();
    history.goto(0);
    history.switchBranch(kept[0] as number);
    const now = kept.map(() => {
      const stamp = stampOf(history, stamps, 'redo');
      history.redo();
      return stamp;
    });
    expect(now).toEqual(was);
  });
});
