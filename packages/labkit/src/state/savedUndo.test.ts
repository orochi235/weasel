import { describe, expect, it } from 'vitest';
import type { Instrument } from '../instrument/types';
import { TRIAL_GUIDES_OP, TRIAL_LAYERS_OP, trialEditOf } from '../trial/trialEditOp';
import { trialUndoHistory } from '../trial/useRestoredHistory';
import { emptyDocument } from './document';
import { serializeTrials } from './helpers';
import { createLabStore } from './store';

const counter: Instrument = {
  name: 'Counter',
  initialState: () => ({ n: 0 }),
  render: () => null,
};

function storeWithTrial() {
  const store = createLabStore({ instruments: [counter] });
  store.getState().addTrial({
    id: 't',
    instrumentName: 'Counter',
    config: {},
    state: { n: 0 },
    view: null,
  });
  return store;
}

const record = (store: ReturnType<typeof storeWithTrial>) => {
  const found = store.getState().trials[0];
  if (!found) throw new Error('no trial');
  return found;
};

describe("a trial's saved history", () => {
  it('keeps only the steps after the newest one it cannot save', () => {
    const store = storeWithTrial();
    const history = trialUndoHistory(50);
    store.getState().setTrialHistory('t', history);
    history.recordEntry([trialEditOf(record(store), 'edit', store)], 'state.change');
    history.recordEntry([trialEditOf(record(store), 'edit', store)], 'state.change');
    history.recordEntry(
      [{ apply: () => {}, invert: () => ({ apply: () => {}, invert: () => ({}) as never }) }],
      'over',
    );
    history.recordEntry([trialEditOf(record(store), 'edit', store)], 'state.change');
    const [saved] = serializeTrials(store.getState().trials, {});
    expect(saved?.undo?.trial?.undoStack).toHaveLength(1);
    expect(saved?.undo?.trial?.droppedEntries).toBe(3);
  });

  it('leaves out a layer-list step and keeps the steps before it', () => {
    const store = storeWithTrial();
    const history = trialUndoHistory(50);
    store.getState().setTrialHistory('t', history);
    history.recordEntry([trialEditOf(record(store), 'edit', store)], 'state.change');
    const layers = {
      name: TRIAL_LAYERS_OP,
      sessionOnly: true,
      apply: () => {},
      invert: () => ({
        name: TRIAL_LAYERS_OP,
        sessionOnly: true,
        apply: () => {},
        invert: () => layers,
      }),
    };
    history.recordEntry([layers], 'layers.toggle');
    history.recordEntry([trialEditOf(record(store), 'edit', store)], 'state.change');
    const [saved] = serializeTrials(store.getState().trials, {});
    expect(saved?.undo?.trial?.undoStack.map((e) => e.label)).toEqual([
      'state.change',
      'state.change',
    ]);
  });

  it('leaves out a guide step, since the guides are not saved', () => {
    const store = storeWithTrial();
    const history = trialUndoHistory(50);
    store.getState().setTrialHistory('t', history);
    history.recordEntry([trialEditOf(record(store), 'edit', store)], 'state.change');
    const guides = {
      name: TRIAL_GUIDES_OP,
      sessionOnly: true,
      apply: () => {},
      invert: () => ({
        name: TRIAL_GUIDES_OP,
        sessionOnly: true,
        apply: () => {},
        invert: () => guides,
      }),
    };
    history.recordEntry([guides], 'guides.change');
    const [saved] = serializeTrials(store.getState().trials, {});
    expect(saved?.undo?.trial?.undoStack.map((e) => e.label)).toEqual(['state.change']);
  });

  it('is left out while there is nothing to undo or redo', () => {
    const store = storeWithTrial();
    store.getState().setTrialHistory('t', trialUndoHistory(50));
    const [saved] = serializeTrials(store.getState().trials, {});
    expect(saved).not.toHaveProperty('undo');
  });
});

describe("a saved trial history's configs", () => {
  /** A trial saved with one undoable edit, its config in the old schema. */
  function savedWithEdit() {
    const store = createLabStore({ instruments: [counter] });
    store.getState().addTrial({
      id: 't',
      instrumentName: 'Counter',
      config: { gridSize: 7 },
      state: { n: 0 },
      view: null,
    });
    const history = trialUndoHistory(50);
    store.getState().setTrialHistory('t', history);
    history.recordEntry([trialEditOf(record(store), 'edit', store)], 'state.change');
    return serializeTrials(store.getState().trials, {});
  }
  const moveGrid = (stored: unknown) => {
    const { gridSize, ...rest } = stored as { gridSize?: number };
    return gridSize === undefined ? rest : { ...rest, grid: gridSize };
  };
  const editArgs = (store: ReturnType<typeof createLabStore>) =>
    store.getState().trials[0]?.undo?.trial?.undoStack[0]?.forwardOps[0]?.args as
      | { before: { config: unknown } }
      | undefined;

  it('are migrated with the trial when it loads', () => {
    const store = createLabStore({
      configMigrations: { Counter: moveGrid },
      initial: { ...emptyDocument('auto'), trials: savedWithEdit() },
    });
    expect(store.getState().trials[0]?.config).toEqual({ grid: 7 });
    expect(editArgs(store)?.before.config).toEqual({ grid: 7 });
  });

  it('are migrated when the instrument arrives after the trial loaded', () => {
    const store = createLabStore({
      instruments: [],
      initial: { ...emptyDocument('auto'), trials: savedWithEdit() },
    });
    store.getState().setInstruments([{ ...counter, migrateConfig: moveGrid }]);
    expect(store.getState().trials[0]?.config).toEqual({ grid: 7 });
    expect(editArgs(store)?.before.config).toEqual({ grid: 7 });
  });
});

it('moves Auto paths in a trial, its Reset seed, snapshots, and undo when renaming a setting', () => {
  const store = storeWithTrial();
  store.setState({
    trials: [
      {
        ...record(store),
        config: { size: 5 },
        auto: ['size', 'removed'],
        configSeed: { size: 3 },
        autoSeed: ['size'],
      },
    ],
  });
  store.getState().saveSnapshot('t', 'old settings');
  const history = trialUndoHistory(10);
  history.recordEntry([trialEditOf(record(store), 'settings', store)], 'settings.change');
  const [saved] = serializeTrials([{ ...record(store), history }], {});
  if (!saved) throw new Error('expected a saved trial');
  const renamed = {
    ...counter,
    migrateConfig: (config: unknown) => {
      const { size, ...rest } = config as { size?: number };
      return size === undefined ? config : { ...rest, grid: { size } };
    },
    migrateAutoPath: (path: string) =>
      path === 'removed' ? undefined : path === 'size' ? 'grid.size' : path,
  };
  const initial = {
    ...emptyDocument('auto'),
    trials: [saved],
    saves: store.getState().savedSnapshots,
  };
  const loaded = createLabStore({ instruments: [renamed], initial });
  const swapped = createLabStore({ instruments: [counter], initial });
  swapped.getState().setInstruments([renamed]);
  for (const result of [loaded, swapped]) {
    expect(record(result)).toMatchObject({
      config: { grid: { size: 5 } },
      auto: ['grid.size'],
      configSeed: { grid: { size: 3 } },
      autoSeed: ['grid.size'],
    });
    expect(result.getState().savedSnapshots[0]?.auto).toEqual(['grid.size']);
    expect(record(result).undo?.trial?.undoStack[0]?.forwardOps[0]?.args).toMatchObject({
      before: { auto: ['grid.size'] },
    });
  }
});
