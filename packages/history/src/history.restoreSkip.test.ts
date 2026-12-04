import { describe, expect, it } from 'vitest';
import { createHistory, type RebuildOp, type SerializedHistoryEntry } from './history';
import type { Op } from './op';

/** `boom` rebuilds to an op whose undo throws; `gone` rebuilds to nothing, so it restores as a placeholder. */
const boom = (): Op => ({
  apply() {},
  invert: (): Op => ({ apply() { throw new Error('boom'); }, invert: boom }),
});
const rebuildOp: RebuildOp = (name) => name === 'boom' ? boom() : null;

const entry = (id: number, names: string[]): SerializedHistoryEntry => {
  const ops = names.map((name) => ({ name, args: {} }));
  return { id, label: `e${id}`, forwardOps: ops, baseOps: ops };
};

function restoredWith(undoStack: SerializedHistoryEntry[]) {
  const skipped: number[] = [];
  const h = createHistory({}, { rebuildOp });
  h.restore({ version: 1, undoStack, redoStack: [], nextEntryId: 9, droppedEntries: 0 } as never, {
    recovery: 'best-effort', onSkip: (u) => skipped.push(u.entryId),
  });
  return { h, skipped };
}

describe('onSkip after a best-effort restore', () => {
  it('is not called again when a failed undo unwinds past the placeholder', () => {
    const { h, skipped } = restoredWith([entry(1, ['boom', 'gone'])]);
    expect(() => h.undo()).toThrow(/boom/);
    expect(skipped).toEqual([1]);
  });

  it('is not called again when a failed goto walks back over the placeholder', () => {
    const { h, skipped } = restoredWith([entry(1, ['boom']), entry(2, ['gone'])]);
    expect(() => h.goto(0)).toThrow(/boom/);
    expect(h.undoDepth()).toBe(2);
    expect(skipped).toEqual([2]);
  });
});
