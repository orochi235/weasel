/** A run saved without `pairs` holds the same ops in both halves, and a snapshot saying otherwise is malformed. */
import { describe, expect, it } from 'vitest';
import { createHistory, HistoryRestoreError, type SerializedHistory, type SerializedOp, type SerializedRun } from './history';
import type { Op } from './op';

const op = (key: string, to: number, state?: unknown): SerializedOp =>
  ({ name: 'write', args: { key, to }, ...(state === undefined ? {} : { state }) });

const snapshotOf = (forwardOps: SerializedOp[], baseOps: SerializedOp[], runs: SerializedRun[]): SerializedHistory =>
  ({
    version: 1, nextEntryId: 2, droppedEntries: 0, redoStack: [],
    undoStack: [{ id: 1, label: 'edit', forwardOps, baseOps, runs }],
  }) as SerializedHistory;

function restoring() {
  const warnings: string[] = [];
  const write = (): Op => ({ apply() {}, invert: write });
  const history = createHistory({}, { rebuildOp: write, debug: { log: () => {}, warn: (m) => warnings.push(m) } });
  return { history, warnings };
}

describe('History.restore — a run without pairs', () => {
  it.each([
    ['in an entry whose runs are all plain', snapshotOf([op('a', 1), op('b', 1)], [op('a', 1), op('c', 1)], [{ forward: 2, base: 2 }])],
    ['beside a paired run', snapshotOf(
      [op('x', 2), op('y', 1)], [op('x', 1), op('z', 1)],
      [{ forward: 1, base: 1, pairs: [0] }, { forward: 1, base: 1 }],
    )],
  ])('is refused when its base op differs, %s', (_, saved) => {
    const strict = restoring();
    expect(() => strict.history.restore(saved)).toThrow(HistoryRestoreError);
    expect(() => strict.history.restore(saved)).toThrow('halves hold different ops');
    expect(strict.history.undoDepth()).toBe(0);
    const lenient = restoring();
    expect(lenient.history.restore(saved, { recovery: 'best-effort' }).restored).toBe(false);
    expect(lenient.warnings.join('\n')).toMatch('halves hold different ops');
    expect(lenient.history.undoDepth()).toBe(0);
  });

  it('is read when its halves differ only in what their owner remembers', () => {
    const { history } = restoring();
    const saved = snapshotOf(
      [op('x', 2), op('y', 1, { skipped: true })], [op('x', 1), op('y', 1)],
      [{ forward: 1, base: 1, pairs: [0] }, { forward: 1, base: 1 }],
    );
    expect(history.restore(saved).restored).toBe(true);
    expect(history.undoDepth()).toBe(1);
  });
});
