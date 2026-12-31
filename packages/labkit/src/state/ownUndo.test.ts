import { createHistory } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { describe, expect, it, vi } from 'vitest';
import type { Instrument } from '../instrument/types';
import type { TrialHistorySource } from '../trial/trialHistory';
import { trialHistoryOf } from '../trial/trialHistoryOf';
import { cloneTrial } from '../trial/trialOps';
import { serializeTrials } from './helpers';
import {
  holdOwnUndo,
  loadingOwnUndo,
  onOwnUndoStep,
  ownUndoOf,
  restoringOwnUndo,
  retireOwnUndo,
} from './ownUndo';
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

describe('a mounted instrument history across a restart', () => {
  const written = (store: ReturnType<typeof storeWithTrial>) => {
    const heard: unknown[] = [];
    store.subscribe((state, prev) => {
      if (state.trials !== prev.trials) heard.push(ownUndoOf(store, 't'));
    });
    return heard;
  };

  it('saves none of its steps with the reset or loaded state, and saves again once cleared', () => {
    const store = storeWithTrial();
    store.getState().saveSnapshot('t', 'first');
    let steps = 3;
    const clearing: TrialHistorySource = {
      ...source,
      serialize: () => ({ steps }),
      clear: () => {
        steps = 0;
      },
    };
    holdOwnUndo(store, 't', clearing);
    const heard = written(store);
    store.getState().resetTrial('t', [counter]);
    store.getState().loadSnapshot(store.getState().savedSnapshots[0]?.id ?? '', 't');
    expect(heard).toEqual([{ data: undefined }, { data: undefined }]);
    expect(ownUndoOf(store, 't')).toEqual({ data: { steps: 0 } });
    steps = 2;
    expect(ownUndoOf(store, 't')).toEqual({ data: { steps: 2 } });
  });

  it('saves nothing after a restart where it cannot be cleared, until another history is held', () => {
    const store = storeWithTrial();
    const release = holdOwnUndo(store, 't', source);
    const heard = written(store);
    store.getState().resetTrial('t', [counter]);
    expect(heard).toEqual([{ data: undefined }]);
    expect(ownUndoOf(store, 't')).toEqual({ data: undefined });
    release();
    expect(ownUndoOf(store, 't')).toEqual({ data: undefined });
    holdOwnUndo(store, 't', { ...source, serialize: () => ({ steps: 1 }) });
    expect(ownUndoOf(store, 't')).toEqual({ data: { steps: 1 } });
  });

  it('saves again once a saved history is restored into it', () => {
    const store = storeWithTrial();
    let notify = () => {};
    holdOwnUndo(store, 't', {
      ...source,
      subscribe: (fn) => {
        notify = fn;
        return () => {};
      },
    });
    store.getState().resetTrial('t', [counter]);
    expect(ownUndoOf(store, 't')).toEqual({ data: undefined });
    restoringOwnUndo(() => notify());
    expect(ownUndoOf(store, 't')).toEqual({ data: { steps: 3 } });
  });
});

describe('a restart whose new state cannot be made', () => {
  it('keeps the parked history when the snapshot cannot be read or the reset cannot start', () => {
    const picky: Instrument = {
      ...counter,
      deserialize: () => {
        throw new Error('unsupported');
      },
    };
    const store = createLabStore({ instruments: [picky] });
    store
      .getState()
      .addTrial({ id: 't', instrumentName: 'Counter', config: {}, state: {}, view: null });
    store.getState().saveSnapshot('t', 'first');
    holdOwnUndo(store, 't', source)();
    const before = store.getState().trials;
    expect(() =>
      store.getState().loadSnapshot(store.getState().savedSnapshots[0]?.id ?? '', 't'),
    ).toThrow('unsupported');
    const broken: Instrument = {
      ...counter,
      initialState: () => {
        throw new Error('no start');
      },
    };
    expect(() => store.getState().resetTrial('t', [broken])).toThrow('no start');
    expect(store.getState().trials).toBe(before);
    expect(ownUndoOf(store, 't')).toEqual({ data: { steps: 3 } });
  });
});

describe('a history without stamps', () => {
  it('is heard at every step though it could undo all along, and not at a notification that changes nothing', () => {
    const store = storeWithTrial();
    let notify = () => {};
    let steps = 1;
    holdOwnUndo(store, 't', {
      ...source,
      serialize: () => ({ steps }),
      subscribe: (fn) => {
        notify = fn;
        return () => {};
      },
    });
    const heard = vi.fn();
    onOwnUndoStep(store, heard);
    steps = 2;
    notify();
    steps = 3;
    notify();
    notify();
    expect(heard).toHaveBeenCalledTimes(2);
    restoringOwnUndo(() => {
      steps = 7;
      notify();
    });
    notify();
    expect(heard).toHaveBeenCalledTimes(2);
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

it('ignores both queued and subsequent steps from a superseded history', async () => {
  const store = storeWithTrial();
  const heard = vi.fn();
  onOwnUndoStep(store, heard);
  let notify = () => {};
  let id = 0;
  holdOwnUndo(store, 't', {
    ...source,
    undoStamp: () => id,
    subscribe: (listener) => {
      notify = listener;
      return () => {};
    },
  });
  loadingOwnUndo(() => {
    id++;
    notify();
  });
  holdOwnUndo(store, 't', source);
  id++;
  notify();
  await Promise.resolve();
  expect(heard).not.toHaveBeenCalled();
});

it.each(['version', 'id'])('detects changes to history by %s', (tracking) => {
  const store = storeWithTrial();
  const heard = vi.fn();
  onOwnUndoStep(store, heard);
  let notify = () => {};
  let count = 0;
  holdOwnUndo(store, 't', {
    ...source,
    undoStamp: () => 1,
    ...(tracking === 'version' ? { getVersion: () => count } : { undoId: () => String(count) }),
    subscribe: (listener) => {
      notify = listener;
      return () => {};
    },
  });
  notify();
  expect(heard).not.toHaveBeenCalled();
  count++;
  notify();
  expect(heard).toHaveBeenCalledExactlyOnceWith('t');
});

it('never saves the former undo of a replaced state when its source cannot clear', () => {
  const store = storeWithTrial();
  let notify = () => {};
  let version = 0;
  holdOwnUndo(store, 't', {
    ...source,
    getVersion: () => version,
    subscribe: (listener) => {
      notify = listener;
      return () => {};
    },
  });
  retireOwnUndo(store, store.getState().trials);
  expect(saved(store)?.undo).toBeUndefined();
  version++;
  notify();
  expect(saved(store)?.undo).toBeUndefined();
});

it('reports a discarded branch even when the active undo and redo tops stay put', () => {
  const store = storeWithTrial();
  const history = createHistory(null, { branching: true });
  const step: Op = { name: 'test:step', apply: () => {}, invert: () => step };
  holdOwnUndo(store, 't', trialHistoryOf(history));
  history.applyOps([step], 'first');
  const branch = history.entries().undo[0]?.id;
  if (branch === undefined || !history.dropBranch) throw new Error('expected a branch');
  history.undo();
  history.applyOps([step], 'second');
  const heard = vi.fn();
  onOwnUndoStep(store, heard);
  history.dropBranch(branch);
  expect(heard).toHaveBeenCalledExactlyOnceWith('t');
});

it.each([false, true])(
  'keeps the undo a record brings until a source with no restore steps, clearing: %s',
  (clears) => {
    const store = storeWithTrial();
    let notify = () => {};
    let version = 0;
    let data = 'old';
    holdOwnUndo(store, 't', {
      ...source,
      getVersion: () => version,
      serialize: () => data,
      subscribe: (listener) => {
        notify = listener;
        return () => {};
      },
      ...(clears && {
        clear: () => {
          data = 'empty';
          version++;
          notify();
        },
      }),
    });
    const replaced = store
      .getState()
      .trials.map((trial) => ({ ...trial, undo: { own: 'incoming' } }));
    retireOwnUndo(store, replaced);
    store.setState({ trials: replaced });
    expect(saved(store)?.undo).toEqual({ own: 'incoming' });
    data += ' and new';
    version++;
    notify();
    expect(saved(store)?.undo).toEqual(clears ? { own: 'empty and new' } : undefined);
  },
);
