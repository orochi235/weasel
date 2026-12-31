import { describe, expect, it } from 'vitest';
import type { Instrument } from '../instrument/types';
import { serializeTrials } from '../state/helpers';
import { readSavedTrialEdit } from '../state/savedUndo';
import { createLabStore } from '../state/store';
import { TRIAL_EDIT_OP, type TrialEditArgs, trialEditOf, trialEditOp } from './trialEditOp';
import { trialHistoryOf } from './trialHistoryOf';
import { trialUndoHistory } from './useRestoredHistory';

const plain: Instrument = {
  name: 'Plain',
  initialState: () => undefined,
  render: () => null,
};

function storeWith(instrument: Instrument, state: unknown) {
  const store = createLabStore({ instruments: [instrument] });
  store.getState().addTrial({
    id: 't',
    instrumentName: instrument.name,
    config: {},
    state,
    view: null,
  });
  return store;
}

const stateOf = (store: ReturnType<typeof storeWith>) => store.getState().trials[0]?.state;

function recordOf(store: ReturnType<typeof storeWith>) {
  const record = store.getState().trials[0];
  if (!record) throw new Error('expected a trial');
  return record;
}

describe('a trial edit entry restored from saved data', () => {
  it('undoes a state change whose earlier value was undefined', () => {
    const store = storeWith(plain, undefined);
    const recorded = trialEditOf(recordOf(store), 'edit', store);
    store.getState().updateTrialState('t', 5 as never);
    const saved = JSON.parse(JSON.stringify(recorded.args)) as TrialEditArgs;
    trialEditOp(saved, store, 't').invert().apply(null);
    expect(stateOf(store)).toBeUndefined();
  });
});

class Tally {
  constructor(readonly n: number) {}
  next(): number {
    return this.n + 1;
  }
}

const tallied: Instrument<Tally, Record<string, never>> = {
  name: 'Tallied',
  initialState: () => new Tally(1),
  serialize: (state) => state.n,
  deserialize: (data) => new Tally(data as number),
  render: () => null,
};

describe('a trial edit entry for an instrument that serializes its state', () => {
  it('undoes and redoes to class instances, through serialize and deserialize', () => {
    const store = storeWith(tallied as Instrument, new Tally(1));
    const entry = trialEditOf(recordOf(store), 'edit', store);
    store.getState().updateTrialState('t', new Tally(2) as never);
    const undo = entry.invert();
    undo.apply(null);
    expect(stateOf(store)).toBeInstanceOf(Tally);
    expect((stateOf(store) as Tally).next()).toBe(2);
    undo.invert().apply(null);
    expect(stateOf(store)).toBeInstanceOf(Tally);
    expect((stateOf(store) as Tally).next()).toBe(3);
  });
});

it.each(['trial', 'instrument'])(
  'undoes and redoes in the new runtime shape on %s history',
  (owner) => {
    const previous: Instrument = {
      ...plain,
      serialize: (state) => [...(state as { seen: Set<string> }).seen],
      deserialize: (data) => ({ seen: new Set(data as string[]) }),
    };
    const current: Instrument = {
      ...plain,
      serialize: (state) => (state as { items: string[] }).items,
      deserialize: (data) => ({ items: data as string[] }),
    };
    const store = storeWith(previous, { seen: new Set(['first']) });
    const history = trialUndoHistory(10);
    const instrumentHistory = trialHistoryOf(history);
    const entry = trialEditOf(recordOf(store), 'edit', store);
    if (owner === 'trial') {
      history.recordEntry([entry], 'state.change');
      store.getState().setTrialHistory('t', history);
    } else {
      instrumentHistory.record(entry, 'state.change');
    }
    store.getState().updateTrialState('t', { seen: new Set(['second']) });
    store.getState().setInstruments([current]);
    expect(stateOf(store)).toEqual({ items: ['second'] });
    const hooks = store.getState().instrumentHooks();
    const [saved] = serializeTrials(store.getState().trials, hooks.serializers, () => ({
      data: owner === 'instrument' ? instrumentHistory.serialize?.() : undefined,
    }));
    const wire = owner === 'trial' ? saved?.undo?.trial : saved?.undo?.own;
    const steps = owner === 'trial' ? wire : (wire as { history: unknown }).history;
    expect(steps).toMatchObject({
      undoStack: [{ forwardOps: [{ args: { before: { state: ['first'] } } }] }],
    });
    history.undo();
    expect(stateOf(store)).toEqual({ items: ['first'] });
    history.redo();
    expect(stateOf(store)).toEqual({ items: ['second'] });
  },
);

it.each([
  { serialize: (state: unknown) => (state as { n: number }).n },
  { deserialize: (data: unknown) => ({ n: data }) },
])('keeps the live runtime state with a one-sided codec', (codec) => {
  const store = storeWith({ ...plain, ...codec }, { n: 1 });
  const entry = trialEditOf(recordOf(store), 'edit', store);
  store.getState().updateTrialState('t', { n: 2 });
  const undo = entry.invert();
  undo.apply(null);
  expect(stateOf(store)).toEqual({ n: 1 });
  undo.invert().apply(null);
  expect(stateOf(store)).toEqual({ n: 2 });
});

it('decodes an undo side omitted by JSON when the codec writes undefined', () => {
  const instrument: Instrument = {
    ...plain,
    serialize: (state) => ((state as number[]).length ? state : undefined),
    deserialize: (data) => data ?? [],
  };
  const store = storeWith(instrument, []);
  const recorded = trialEditOf(recordOf(store), 'edit', store);
  store.getState().updateTrialState('t', [1]);
  const saved = JSON.parse(JSON.stringify(recorded.args)) as TrialEditArgs;
  trialEditOp(saved, store, 't').invert().apply(null);
  expect(stateOf(store)).toEqual([]);
});

it('saves migrated settings from live undo and restores them after swapping instruments', () => {
  const store = storeWith(plain, 1);
  store.getState().updateTrialConfig('t', 'before', 2);
  const history = trialUndoHistory(10);
  history.recordEntry([trialEditOf(recordOf(store), 'edit', store)], 'edit');
  store.getState().setTrialHistory('t', history);
  store.getState().updateTrialState('t', 3);
  store.getState().setInstruments([
    {
      ...plain,
      migrateConfig: (config) => ({
        after: (config as { before?: number; after?: number }).before ?? 2,
      }),
    },
  ]);
  const saved = recordOf(store).undo?.trial;
  expect(saved?.undoStack[0]?.forwardOps[0]?.args).toMatchObject({
    before: { config: { after: 2 } },
  });
  if (!saved) throw new Error('expected migrated history');
  const restored = trialUndoHistory(10, (name, args) => {
    const edit = name === TRIAL_EDIT_OP && readSavedTrialEdit(args);
    return edit ? trialEditOp(edit, store, 't') : null;
  });
  restored.restore(saved);
  restored.undo();
  expect(stateOf(store)).toBe(1);
  expect(recordOf(store).config).toEqual({ after: 2 });
});
