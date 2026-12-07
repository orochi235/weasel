import { describe, expect, it } from 'vitest';
import type { Instrument } from '../instrument/types';
import { createLabStore } from '../state/store';
import { trialEditOf, trialEditOp, type TrialEditArgs } from './trialEditOp';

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
    const entry = trialEditOf(recordOf(store), 'edit', store, tallied as Instrument);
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
