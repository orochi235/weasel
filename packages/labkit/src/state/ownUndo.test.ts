import { describe, expect, it, vi } from 'vitest';
import type { Instrument } from '../instrument/types';
import type { TrialHistorySource } from '../trial/trialHistory';
import { cloneTrial } from '../trial/trialOps';
import { serializeTrials } from './helpers';
import { holdOwnUndo, onOwnUndoStep, ownUndoOf } from './ownUndo';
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

const source: TrialHistorySource = {
  canUndo: () => true,
  canRedo: () => false,
  undo: () => {},
  redo: () => {},
  subscribe: () => () => {},
  record: () => {},
  serialize: () => ({ steps: 3 }),
};

const saved = (store: ReturnType<typeof storeWithTrial>) =>
  serializeTrials(store.getState().trials, {}, (id) => ownUndoOf(store, id))[0];

describe("an instrument history's last saved form, kept once it unmounts", () => {
  it('is what the next save writes', () => {
    const store = storeWithTrial();
    holdOwnUndo(store, 't', source)();
    expect(saved(store)?.undo).toEqual({ own: { steps: 3 } });
  });

  it('is dropped when the trial closes', () => {
    const store = storeWithTrial();
    holdOwnUndo(store, 't', source)();
    store.getState().removeTrial('t');
    expect(ownUndoOf(store, 't')).toBeUndefined();
  });

  it('is gone by the time the store writes a Reset or a loaded snapshot', () => {
    const store = storeWithTrial();
    const heard: unknown[] = [];
    store.subscribe((state, prev) => {
      if (state.trials !== prev.trials) heard.push(ownUndoOf(store, 't'));
    });
    holdOwnUndo(store, 't', source)();
    store.getState().resetTrial('t', [counter]);
    store.getState().saveSnapshot('t', 'one');
    holdOwnUndo(store, 't', source)();
    const snapshot = store.getState().savedSnapshots[0];
    if (snapshot) store.getState().loadSnapshot(snapshot.id, 't');
    expect(heard).toEqual([undefined, undefined]);
  });

  it('is dropped by a Reset, so the next save writes no stack', () => {
    const store = storeWithTrial();
    holdOwnUndo(store, 't', source)();
    store.getState().resetTrial('t', [counter]);
    expect(ownUndoOf(store, 't')).toBeUndefined();
    expect(saved(store)).not.toHaveProperty('undo');
  });

  it('is dropped by a snapshot loaded over the trial', () => {
    const store = storeWithTrial();
    store.getState().saveSnapshot('t', 'first');
    holdOwnUndo(store, 't', source)();
    store.getState().loadSnapshot(store.getState().savedSnapshots[0]?.id ?? '', 't');
    expect(saved(store)).not.toHaveProperty('undo');
  });

  it('does not follow the trial into a clone', () => {
    const store = storeWithTrial();
    holdOwnUndo(store, 't', source)();
    const [, copy] = serializeTrials(cloneTrial(store.getState().trials, 't'), {}, (id) =>
      ownUndoOf(store, id),
    );
    expect(copy).not.toHaveProperty('undo');
  });

  it('is taken up by the history the instrument mounts next, while the trial stays open', () => {
    const store = storeWithTrial();
    holdOwnUndo(store, 't', source)();
    const adopt = vi.fn();
    holdOwnUndo(store, 't', { ...source, serialize: () => ({ steps: 0 }) }, adopt);
    expect(adopt).toHaveBeenCalledWith({ steps: 3 });
  });

  it('is not handed back to the history that saved it', () => {
    const store = storeWithTrial();
    holdOwnUndo(store, 't', source)();
    const adopt = vi.fn();
    holdOwnUndo(store, 't', source, adopt);
    expect(adopt).not.toHaveBeenCalled();
  });

  it('subscribes nothing when the history cannot be serialized as it unmounts', () => {
    const store = storeWithTrial();
    const release = holdOwnUndo(store, 't', {
      ...source,
      serialize: () => {
        throw new Error('cannot encode');
      },
    });
    const subscribe = vi.spyOn(store, 'subscribe');
    expect(release).toThrow('cannot encode');
    expect(subscribe).not.toHaveBeenCalled();
    expect(ownUndoOf(store, 't')).toBeUndefined();
  });

  it('is not kept for a trial closed before its history unmounted', () => {
    const store = storeWithTrial();
    const release = holdOwnUndo(store, 't', source);
    store.getState().removeTrial('t');
    release();
    expect(ownUndoOf(store, 't')).toBeUndefined();
  });
});

describe('onOwnUndoStep', () => {
  it('keeps a listener that throws from stopping the rest, or reaching the history that stepped', () => {
    const store = storeWithTrial();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let notify = () => {};
    let undoable = false;
    holdOwnUndo(store, 't', {
      ...source,
      canUndo: () => undoable,
      subscribe: (fn) => {
        notify = fn;
        return () => {};
      },
    });
    const after = vi.fn();
    onOwnUndoStep(store, () => {
      throw new Error('boom');
    });
    onOwnUndoStep(store, after);
    undoable = true;
    expect(() => notify()).not.toThrow();
    expect(after).toHaveBeenCalledWith('t');
    error.mockRestore();
  });
});
