import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import { trialRecord } from './labRecords';
import { type PersistedState, writeStoreChanges } from './labRecordWrites';
import type { TrialRecord, UnreadableRecord } from './types';

const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };
const trial = (id: string, state: unknown = {}): TrialRecord => ({
  id,
  instrumentName: 'T',
  config: {},
  state,
  view: VIEW,
});

function persisted(fields: Partial<PersistedState> = {}): PersistedState {
  return {
    trials: [],
    savedSnapshots: [],
    unreadable: [],
    layout: {},
    undockedPanels: {},
    mode: 'auto',
    ...fields,
  };
}

const records = () => createRecordCache({ storage: createMemoryAdapter(), prefix: 'p:' });

describe('writeStoreChanges', () => {
  it("forgets a discarded unreadable trial's place along with its records", () => {
    const cache = records();
    cache.set(trialRecord('bad'), { instrumentName: 'T', order: 1 });
    const bad: UnreadableRecord = { kind: 'trial', id: 'bad', instrumentName: 'T', reason: 'x' };
    const orderOf = new Map([
      ['a', 0],
      ['bad', 1],
    ]);
    const a = trial('a');
    writeStoreChanges(
      cache,
      persisted({ trials: [a] }),
      persisted({ trials: [a], unreadable: [bad] }),
      orderOf,
      () => {},
    );
    expect(cache.has(trialRecord('bad'))).toBe(false);
    expect([...orderOf.keys()]).toEqual(['a']);
  });

  it('rewrites only the order of the trials a reorder moved, over the state stored for each', () => {
    const [a, b, c] = [trial('a'), trial('b'), trial('c')];
    const orderOf = new Map([
      ['a', 0],
      ['b', 1],
      ['c', 2],
    ]);
    const cache = records();
    // Another tab's newer state, which this tab's copies do not hold.
    for (const [id, order] of orderOf)
      cache.set(trialRecord(id), { instrumentName: 'T', state: { newer: id }, order });
    const keptInPlace = cache.get(trialRecord('c'));
    const written: string[] = [];
    writeStoreChanges(
      cache,
      persisted({ trials: [b, a, c] }),
      persisted({ trials: [a, b, c] }),
      orderOf,
      (t) => written.push(t.id),
    );
    expect(written).toEqual([]);
    expect(cache.get(trialRecord('a'))).toEqual({
      instrumentName: 'T',
      state: { newer: 'a' },
      order: 1,
    });
    expect(cache.get(trialRecord('b'))).toEqual({
      instrumentName: 'T',
      state: { newer: 'b' },
      order: 0,
    });
    expect(cache.get(trialRecord('c'))).toBe(keptInPlace);
    expect([...orderOf]).toEqual([
      ['a', 1],
      ['b', 0],
      ['c', 2],
    ]);
  });

  it('writes in full a trial that changed in the write that reordered it', () => {
    const [a, b] = [trial('a'), trial('b')];
    const changed = trial('b', { n: 1 });
    const written: TrialRecord[] = [];
    writeStoreChanges(
      records(),
      persisted({ trials: [changed, a] }),
      persisted({ trials: [a, b] }),
      new Map([
        ['a', 0],
        ['b', 1],
      ]),
      (t) => written.push(t),
    );
    expect(written).toEqual([changed]);
  });
});
