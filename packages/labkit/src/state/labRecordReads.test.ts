import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it, vi } from 'vitest';
import { CURRENT_DOCUMENT_VERSION } from './document';
import { remoteState } from './labRecordReads';
import { META_RECORD, saveRecord, trialRecord, UNDOCK_RECORD } from './labRecords';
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

  it('lists a snapshot another tab saved earlier before one saved here later, as a reload does', () => {
    const { state, hooks, records } = lab('a');
    const snapshot = (id: string, savedAt: number) => ({
      id,
      name: id,
      trialId: 'a',
      instrumentName: 'T',
      config: {},
      state: {},
      savedAt,
    });
    const mine = { ...state, savedSnapshots: [snapshot('late', 200)] };
    const next = remoteState(
      mine,
      hooks,
      records,
      [{ name: saveRecord('early'), value: snapshot('early', 100), origin: 'remote' }],
      new Map([['a', 0]]),
    );
    expect(next.savedSnapshots?.map((s) => s.id)).toEqual(['early', 'late']);
  });

  it("takes nothing from a batch that carries a newer labkit's meta, and stops writing", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { state, hooks, records } = lab('a');
    const next = remoteState(
      state,
      hooks,
      records,
      [
        {
          name: META_RECORD,
          value: { version: CURRENT_DOCUMENT_VERSION + 1, mode: 'dark' },
          origin: 'remote',
        },
        { name: trialRecord('b'), value: trial('b'), origin: 'remote' },
      ],
      new Map([['a', 0]]),
    );
    expect(next).toEqual({});
    expect(records.writable).toBe(false);
    warn.mockRestore();
  });
});
