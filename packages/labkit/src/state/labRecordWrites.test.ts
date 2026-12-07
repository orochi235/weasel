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

  it('rewrites only the trials a reorder moved, leaving one it kept in place alone', () => {
    const [a, b, c] = [trial('a'), trial('b'), trial('c')];
    const orderOf = new Map([
      ['a', 0],
      ['b', 1],
      ['c', 2],
    ]);
    const written: string[] = [];
    writeStoreChanges(
      records(),
      persisted({ trials: [b, a, c] }),
      persisted({ trials: [a, b, c] }),
      orderOf,
      (t) => written.push(t.id),
    );
    expect(written).toEqual(['b', 'a']);
    expect([...orderOf]).toEqual([
      ['a', 1],
      ['b', 0],
      ['c', 2],
    ]);
  });
});
