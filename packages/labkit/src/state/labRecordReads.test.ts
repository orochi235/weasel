import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import { remoteState } from './labRecordReads';
import { trialRecord, UNDOCK_RECORD } from './labRecords';
import { createLabStore } from './store';

const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };
const trial = (id: string) => ({ id, instrumentName: 'T', config: {}, state: {}, view: VIEW });

function lab(...ids: string[]) {
  const store = createLabStore();
  for (const id of ids) store.getState().addTrial(trial(id));
  const records = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p:' });
  return { state: store.getState(), hooks: store.getState().instrumentHooks, records };
}

describe('remoteState', () => {
  it('keeps the place of a known trial another tab rewrote without an order', () => {
    const { state, hooks, records } = lab('a', 'b');
    const orderOf = new Map([
      ['a', 0],
      ['b', 1],
    ]);
    const next = remoteState(
      state,
      hooks,
      records,
      [{ name: trialRecord('a'), value: { ...trial('a'), title: 'A' }, origin: 'remote' }],
      orderOf,
    );
    expect(next.trials?.map((t) => t.id)).toEqual(['a', 'b']);
    expect(orderOf.get('a')).toBe(0);
  });

  it('drops undocked panel entries another tab wrote that are not panels', () => {
    const { state, hooks, records } = lab('a');
    const tile = { trialId: 'a', sectionId: 's', as: 'floating' };
    const next = remoteState(
      state,
      hooks,
      records,
      [{ name: UNDOCK_RECORD, value: { x: null, y: tile }, origin: 'remote' }],
      new Map([['a', 0]]),
    );
    expect(next.undockedPanels).toEqual({ y: tile });
  });
});
