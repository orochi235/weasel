import { describe, expect, it } from 'vitest';
import { cloneTrialState } from './cloneTrialState';
import { loadedFrom, snapshotOf } from './snapshots';
import type { InstrumentHooks, InstrumentSerializers, TrialRecord } from './types';

const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };

const hooksWith = (serializers: InstrumentSerializers): InstrumentHooks => ({
  serializers,
  configDefaults: {},
  configMigrations: {},
  configSchemas: {},
  answers: {},
});

interface Nested {
  rows: number[][];
}

const trialOf = (state: Nested): TrialRecord => ({
  id: 't',
  instrumentName: 'I',
  config: { deep: { n: 1 } },
  state,
  view: VIEW,
});

const codecs: Record<string, InstrumentSerializers> = {
  'no codec': {},
  'only serialize': { I: { serialize: (s) => (s as Nested).rows } },
  'an identity deserialize': {
    I: { serialize: (s) => s, deserialize: (d) => d },
  },
};

describe('a snapshot is a copy of its own', () => {
  for (const [name, serializers] of Object.entries(codecs)) {
    const hooks = hooksWith(serializers);

    it(`stays as saved when the live state and config change in place after the save, with ${name}`, () => {
      const trial = trialOf({ rows: [[1, 2]] });
      const snap = snapshotOf(trial, 's', hooks, []);
      const saved = structuredClone(snap);
      (trial.state as Nested).rows[0]?.push(3);
      (trial.config as { deep: { n: number } }).deep.n = 9;
      expect(snap.state).toEqual(saved.state);
      expect(snap.config).toEqual(saved.config);
    });

    it(`stays as saved when the loaded state and config change in place, with ${name}`, () => {
      const trial = trialOf({ rows: [[1, 2]] });
      const snap = snapshotOf(trial, 's', hooks, []);
      const saved = structuredClone(snap);
      const loaded = loadedFrom(trial, snap, hooks);
      const state = loaded.state as Nested | number[][];
      (Array.isArray(state) ? state : state.rows)[0]?.push(3);
      (loaded.config as { deep: { n: number } }).deep.n = 9;
      expect(snap.state).toEqual(saved.state);
      expect(snap.config).toEqual(saved.config);
      const again = loadedFrom(trial, snap, hooks);
      expect(again.config).toEqual({ deep: { n: 1 } });
    });
  }
});

describe('a snapshot and the clock', () => {
  it('loads a trial without a clock when the trial it was saved from had none', () => {
    const hooks = hooksWith({});
    const trial = trialOf({ rows: [] });
    const snap = snapshotOf(trial, 's', hooks, []);
    const later: TrialRecord = { ...trial, clock: { elapsed: 500, rate: 0 } };
    expect('clock' in loadedFrom(later, snap, hooks)).toBe(false);
  });

  it('loads the clock it was saved with', () => {
    const hooks = hooksWith({});
    const trial: TrialRecord = { ...trialOf({ rows: [] }), clock: { elapsed: 200, rate: 0 } };
    const snap = snapshotOf(trial, 's', hooks, []);
    const later: TrialRecord = { ...trial, clock: { elapsed: 500, rate: 1 } };
    expect(loadedFrom(later, snap, hooks).clock).toEqual({ elapsed: 200, rate: 0 });
  });
});

it('copies a trial state even when its codec returns the input on both sides', () => {
  const original = { rows: [[1]] };
  const copy = cloneTrialState(
    { serialize: (state) => state, deserialize: (data) => data },
    original,
    {},
  );
  (copy as Nested).rows[0]?.push(2);
  expect(original.rows).toEqual([[1]]);
});
