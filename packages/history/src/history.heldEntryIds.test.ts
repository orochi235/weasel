import { describe, expect, it } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

const step = (extra: Partial<Op> = {}): Op => ({ ...extra, apply: () => {}, invert: () => step(extra) });

describe('History.heldEntryIds', () => {
  it('names the entries of both stacks and of every kept branch, nested ones and those a snapshot leaves out included', () => {
    const history = createHistory(null, { branching: true });
    const push = (label: string, op: Op) => {
      const id = history.nextEntryId();
      history.recordEntry([op], label);
      return id;
    };
    const root = push('root', step({ name: 'test:step' }));
    const nameless = push('nameless', step());
    const inner = push('inner', step({ sessionOnly: true }));
    history.undo();
    const beside = push('beside', step({ name: 'test:step' }));
    history.goto(1);
    const top = push('top', step({ name: 'test:step' }));
    const redo = push('redo', step({ name: 'test:step' }));
    history.undo();
    expect([...history.heldEntryIds!()].sort((a, b) => a - b)).toEqual([root, nameless, inner, beside, top, redo]);
    history.dropBranch!(nameless);
    expect([...history.heldEntryIds!()].sort((a, b) => a - b)).toEqual([root, top, redo]);
  });
});
