import { createHistory } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { describe, expect, it } from 'vitest';
import { lastEditStamp } from '../undo/editStamp';
import { TRIAL_GUIDES_OP } from './trialEditOp';
import { trialHistoryOf } from './trialHistoryOf';

function setCell(cell: { x: number }, from: number, to: number): Op {
  return {
    name: 'test:trialEntry',
    args: { from, to },
    apply: () => {
      cell.x = to;
    },
    invert: () => setCell(cell, to, from),
  };
}

describe('trialHistoryOf', () => {
  it("saves the entries the trial recorded on it, and restores them through the trial's rebuild", () => {
    const before = { x: 0 };
    const first = trialHistoryOf(createHistory(null));
    const op = setCell(before, 0, 4);
    op.apply(null);
    first.record(op, 'config.change');
    const saved = JSON.parse(JSON.stringify(first.serialize?.()));

    const after = { x: 4 };
    const second = trialHistoryOf(createHistory(null));
    second.restore?.(saved, (name, args) => {
      const { from, to } = args as { from: number; to: number };
      return name === 'test:trialEntry' ? setCell(after, from, to) : null;
    });
    expect(second.canUndo()).toBe(true);
    second.undo();
    expect(after.x).toBe(0);
  });

  it('stamps each step with editStamp while subscribed, so two in one millisecond still order', () => {
    const source = trialHistoryOf(createHistory(null));
    const off = source.subscribe(() => {});
    const cell = { x: 0 };
    source.record(setCell(cell, 0, 1), 'one');
    const one = source.undoStamp?.();
    source.record(setCell(cell, 1, 2), 'two');
    const two = source.undoStamp?.();
    off();
    expect(two).toBe(lastEditStamp());
    expect(two).toBeGreaterThan(one ?? Number.POSITIVE_INFINITY);
  });

  it('leaves a session-only guide step out, so the history it saved restores', () => {
    const first = trialHistoryOf(createHistory(null));
    const cell = { x: 0 };
    first.record(setCell(cell, 0, 1), 'config.change');
    const guide: Op = {
      name: TRIAL_GUIDES_OP,
      sessionOnly: true,
      args: { guides: [] },
      apply: () => {},
      invert: () => guide,
    };
    first.record(guide, 'guides.change');
    const saved = JSON.parse(JSON.stringify(first.serialize?.()));

    const after = { x: 1 };
    const second = trialHistoryOf(createHistory(null));
    second.restore?.(saved, (name, args) => {
      const { from, to } = args as { from: number; to: number };
      return name === 'test:trialEntry' ? setCell(after, from, to) : null;
    });
    second.undo();
    expect(after.x).toBe(0);
  });

  it('keeps stamping for the other subscriber when one release runs twice', () => {
    const source = trialHistoryOf(createHistory(null));
    const off = source.subscribe(() => {});
    source.subscribe(() => {});
    off();
    off();
    source.record(setCell({ x: 0 }, 0, 1), 'one');
    expect(source.undoStamp?.()).toBe(lastEditStamp());
  });

  it('has the restored stamps in place when its restore notifies a subscriber', () => {
    const first = trialHistoryOf(createHistory(null));
    const offFirst = first.subscribe(() => {});
    first.record(setCell({ x: 0 }, 0, 1), 'one');
    const stamp = first.undoStamp?.();
    const saved = JSON.parse(JSON.stringify(first.serialize?.()));
    offFirst();

    const second = trialHistoryOf(createHistory(null));
    const heard: (number | undefined)[] = [];
    const off = second.subscribe(() => heard.push(second.undoStamp?.()));
    second.restore?.(saved, (name, args) => {
      const { from, to } = args as { from: number; to: number };
      return name === 'test:trialEntry' ? setCell({ x: 1 }, from, to) : null;
    });
    off();
    expect(heard.at(-1)).toBe(stamp);
  });
});
