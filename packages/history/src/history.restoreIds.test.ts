import { describe, expect, it } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

const noop = (): Op => ({ apply() {}, invert: noop });

describe('History.restore and entry ids', () => {
  it('never hands out an id the history already gave an entry', () => {
    const h = createHistory({});
    h.applyOps([noop()], 'a');
    const older = h.serialize();
    for (let i = 0; i < 5; i++) h.applyOps([noop()], 'more');
    const before = h.nextEntryId();

    h.restore(older);
    expect(h.nextEntryId()).toBe(before);
    h.applyOps([noop()], 'after');
    expect(h.entries().undo.at(-1)!.id).toBe(before);
  });
});
