import { createHistory, type Op } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import { editStamp, restoredEditStamp } from './editStamp';
import { restoringStamps, stampEdits, stampOf } from './historyStamps';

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

describe('restoringStamps', () => {
  const FAR = 9e15;
  const saved: [number, number][] = [[1, FAR]];
  const snapshot = createHistory(null).serialize();
  const attempt = (stamps: Map<number, number>, restore: () => { restored: boolean }) => () =>
    restoringStamps(stamps, saved, snapshot, () => ({ ...restore(), unresolved: [] }));

  it.each([
    ['throws', true],
    ['reports nothing restored', false],
  ])('leaves the stamps and the clock as they were when the restore %s', (_, throws) => {
    const live = editStamp();
    const stamps = new Map([[1, live]]);
    const seeded = restoredEditStamp();
    const during: number[] = [];
    const run = attempt(stamps, () => {
      during.push(stamps.get(1) ?? Number.NaN, restoredEditStamp());
      if (throws) throw new Error('no rebuild');
      return { restored: false };
    });
    if (throws) expect(run).toThrow('no rebuild');
    else run();
    expect(during).toEqual([FAR, FAR]);
    expect([...stamps]).toEqual([[1, live]]);
    expect(restoredEditStamp()).toBe(seeded);
    const next = editStamp();
    expect(next).toBeGreaterThan(live);
    expect(next).toBeLessThan(FAR);
  });

  it('keeps stamps rising past one handed out during a restore that fails', () => {
    const seeded = restoredEditStamp();
    let made = Number.NaN;
    attempt(new Map(), () => {
      made = editStamp();
      return { restored: false };
    })();
    expect(made).toBeGreaterThan(FAR);
    expect(restoredEditStamp()).toBe(seeded);
    expect(editStamp()).toBeGreaterThan(made);
  });
});
