/** A failed goto walks back over only what its walk out moved. */
import { describe, expect, it } from 'vitest';
import { createHistory, type RebuildOp, type SerializedHistoryEntry } from './history';
import type { Op } from './op';

type Cells = Record<string, number>;

describe('a goto that throws partway', () => {
  it('does not replay an edit its walk out skipped', () => {
    const cells: Cells = { a: 0, x: 0 };
    let broken = false;
    const older: Op = {
      apply() { cells.a = 1; },
      invert: () => ({ apply() { if (broken) throw new Error('cannot undo a'); cells.a = 0; }, invert: () => older }),
    };
    /** Writes x=1; its undo leaves x alone once something else has changed it. */
    const newer: Op = {
      apply() { cells.x = 1; },
      invert: () => ({ apply() { if (cells.x !== 1) return 'noop'; cells.x = 0; return undefined; }, invert: () => newer }),
    };
    const history = createHistory(cells);
    history.apply(older);
    history.apply(newer);
    cells.x = 2;
    broken = true;
    const version = history.getVersion();
    let heard = 0;
    history.subscribe(() => heard++);
    expect(() => history.goto(0)).toThrow('cannot undo a');
    expect(cells).toEqual({ a: 1, x: 2 });
    expect(history.undoDepth()).toBe(2);
    expect(history.getVersion()).toBe(version);
    expect(heard).toBe(0);
  });

  it('reports nothing when it walks back over a restored placeholder', () => {
    const boom = (): Op => ({ apply() {}, invert: (): Op => ({ apply() { throw new Error('boom'); }, invert: boom }) });
    const rebuildOp: RebuildOp = (name) => name === 'boom' ? boom() : null;
    const entry = (id: number, name: string): SerializedHistoryEntry =>
      ({ id, label: `e${id}`, forwardOps: [{ name, args: {} }], baseOps: [{ name, args: {} }] });
    const history = createHistory({}, { rebuildOp });
    history.restore({ version: 1, undoStack: [entry(1, 'boom'), entry(2, 'gone')], redoStack: [], nextEntryId: 9 } as never, {
      recovery: 'best-effort',
    });
    const version = history.getVersion();
    const steps: string[] = [];
    history.observe((step) => steps.push(step.kind));
    expect(() => history.goto(0)).toThrow('boom');
    expect(history.undoDepth()).toBe(2);
    expect(history.getVersion()).toBe(version);
    expect(steps).toEqual([]);
  });
});
