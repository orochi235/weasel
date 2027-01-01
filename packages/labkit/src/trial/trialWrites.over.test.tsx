/** A trial's writes to settings its config takes from the lab's `over`. */
import { act, renderHook } from '@testing-library/react';
import { createHistory } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { type ReactNode, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { f } from '../config/builder';
import { LabOverProvider } from '../config/over';
import { withConfigValueAt } from '../config/path';
import { defineInstrument } from '../instrument/defineInstrument';
import { unruledConfigSchema } from '../instrument/serializers';
import { createLabStore } from '../state/store';
import type { TrialConfigChangeHandler } from './trialConfigChange';
import type { TrialHistorySource } from './trialHistory';
import { trialHistoryOf } from './trialHistoryOf';
import { addTrial } from './trialOps';
import { useTrialWrites } from './useTrialWrites';

const prefs: PrefGroup = {
  name: 'Preferences',
  children: {
    size: { kind: 'number', name: 'Size', description: '', default: 10 } as PrefLeaf,
  },
};

const instrument = defineInstrument({
  name: 'Sized',
  config: f.schema({ shown: f.alias('size') }, { over: prefs }),
  initialState: () => ({}),
  undo: {},
  render: () => null,
});

/** The app's own `over`, which keeps what `accept` makes of what it is handed and logs every write, under the
 *  lab's provider. `outside` writes to it as the app's own store would, past the lab. */
function appOver(initial: Record<string, unknown>, accept: (value: unknown) => unknown) {
  const sets: [string, unknown][] = [];
  const kept: {
    values: Record<string, unknown>;
    outside: (path: string, value: unknown) => void;
  } = { values: initial, outside: () => {} };
  function Over({ children }: { children: ReactNode }) {
    const [values, setValues] = useState(initial);
    kept.values = values;
    kept.outside = (path, value) => setValues((v) => withConfigValueAt(v, path, value));
    const set = (path: string, value: unknown) => {
      sets.push([path, value]);
      setValues((v) => withConfigValueAt(v, path, accept(value)));
    };
    return <LabOverProvider over={{ values, set }}>{children}</LabOverProvider>;
  }
  return { sets, kept, Over };
}

function open(
  initial: Record<string, unknown>,
  handlers: TrialConfigChangeHandler[] = [],
  own: TrialHistorySource | null = null,
  accept: (value: unknown) => unknown = (v) => v,
) {
  const store = createLabStore({ instruments: [instrument] });
  store.setState({ trials: addTrial([], [instrument], 'Sized') });
  const trialId = store.getState().trials[0]?.id ?? '';
  const schema = unruledConfigSchema(instrument);
  if (!schema) throw new Error('the instrument declares a schema');
  const { sets, kept, Over } = appOver(initial, accept);
  const mounted = {
    current: () => own,
    history: own,
    changes: { mount: () => () => {}, handlers: () => handlers },
  };
  const { result } = renderHook(
    () => useTrialWrites({ store, trialId, instrument, schema, mounted }),
    { wrapper: Over },
  );
  const history = () => store.getState().trials[0]?.history;
  return { writes: () => result.current, sets, kept, history };
}

describe("the lab's record of writes to its `over` its values have not taken yet", () => {
  it('reads an outside write back to the value it held, in the same event as a write away from it', () => {
    const { writes, sets, kept } = open({ size: 10 });
    act(() => {
      writes().setConfig('size', 20);
      kept.outside('size', 10);
    });
    expect(kept.values.size).toBe(10);
    act(() => writes().setConfig('size', 20));
    expect(sets).toEqual([
      ['size', 20],
      ['size', 20],
    ]);
  });

  it('reads the value a setter kept, where it refused the write', () => {
    const heard: unknown[] = [];
    const { writes } = open(
      { size: 100 },
      [(_config, prev) => heard.push((prev as { size?: unknown }).size)],
      null,
      (v) => Math.min(Number(v), 100),
    );
    act(() => writes().setConfig('size', 110));
    act(() => writes().setConfig('size', 50));
    expect(heard).toEqual([100, 100]);
  });

  it("has a second trial writing the same path in the same event start from the first one's value", () => {
    const store = createLabStore({ instruments: [instrument] });
    store.setState({
      trials: addTrial(addTrial([], [instrument], 'Sized'), [instrument], 'Sized'),
    });
    const [a, b] = store.getState().trials.map((t) => t.id);
    const schema = unruledConfigSchema(instrument);
    if (!schema || !a || !b) throw new Error('two trials with a schema');
    const { kept, Over } = appOver({ size: 10 }, (v) => v);
    const { result } = renderHook(
      () => ({
        a: useTrialWrites({ store, trialId: a, instrument, schema }),
        b: useTrialWrites({ store, trialId: b, instrument, schema }),
      }),
      { wrapper: Over },
    );
    act(() => {
      result.current.a.setConfig('size', 20);
      result.current.b.setConfig('size', 30);
    });
    expect(kept.values.size).toBe(30);
    const historyOf = (id: string) => store.getState().trials.find((t) => t.id === id)?.history;
    act(() => void historyOf(b)?.undo());
    expect(kept.values.size).toBe(20);
  });
});

describe("a trial's write to the lab's `over`", () => {
  it('back to the value it held, in the same turn as a write away from it, lands', () => {
    const { writes, sets, kept } = open({ size: 1 });
    act(() => {
      writes().setConfig('size', 2);
      writes().setConfig('size', 1);
    });
    expect(sets.slice(0, 2)).toEqual([
      ['size', 2],
      ['size', 1],
    ]);
    expect(sets.slice(2).every(([, v]) => v === 1)).toBe(true);
    expect(kept.values.size).toBe(1);
  });

  it('dragged away and back to where it started leaves no step, as a trial-owned setting does', () => {
    const { writes, kept, history } = open({ size: 10 });
    act(() => writes().draftConfig('size', 20));
    expect(history()?.undoDepth()).toBe(1);
    act(() => writes().draftConfig('size', 15));
    act(() => writes().setConfig('size', 10));
    expect(kept.values.size).toBe(10);
    expect(history()?.undoDepth()).toBe(0);
    expect(history()?.canRedo()).toBe(false);
  });

  it('drafted over a history that batches its steps, is one step', () => {
    const steps: Op[][] = [];
    let open_: Op[] | null = null;
    let stamp = 0;
    const own: TrialHistorySource = {
      canUndo: () => steps.length > 0,
      canRedo: () => false,
      undo: () => steps.pop(),
      redo: () => undefined,
      subscribe: () => () => {},
      record: (op) => {
        if (open_) open_.push(op);
        else steps.push([op]);
      },
      // The step a batch makes is published, and stamped, when it closes.
      batch: (_label, write) => {
        open_ = [];
        write();
        const made = open_;
        open_ = null;
        if (made.length === 0) return;
        steps.push(made);
        stamp += 1;
      },
      undoStamp: () => (steps.length ? stamp : undefined),
    };
    const { writes, kept } = open({ size: 10 }, [], own);
    act(() => writes().draftConfig('size', 11));
    act(() => writes().draftConfig('size', 12));
    act(() => writes().setConfig('size', 13));
    expect(kept.values.size).toBe(13);
    expect(steps).toHaveLength(1);
  });

  it("is one step of a weasel history with what a handler writes there, and so is a slider's drag", () => {
    const page = { width: 10 };
    const history = createHistory(page);
    const setWidth = (from: number, to: number): Op => ({
      name: 'test:width',
      args: { from, to },
      apply: () => {
        page.width = to;
      },
      invert: () => setWidth(to, from),
    });
    const { writes, kept } = open(
      { size: 10 },
      [
        (config) =>
          history.apply(setWidth(page.width, Number((config as { size?: unknown }).size)), 'width'),
      ],
      trialHistoryOf(history),
    );
    act(() => writes().setConfig('size', 11));
    expect([kept.values.size, page.width, history.undoDepth()]).toEqual([11, 11, 1]);
    act(() => history.undo());
    expect([kept.values.size, page.width]).toEqual([10, 10]);

    for (const size of [12, 13, 14]) act(() => writes().draftConfig('size', size));
    act(() => writes().setConfig('size', 15));
    expect([kept.values.size, page.width, history.undoDepth()]).toEqual([15, 15, 1]);
    act(() => history.undo());
    expect([kept.values.size, page.width]).toEqual([10, 10]);
    act(() => history.redo());
    expect([kept.values.size, page.width]).toEqual([15, 15]);
  });

  it("undone, restores the setting's default where the lab held no value", () => {
    const { writes, sets, kept, history } = open({});
    act(() => writes().setConfig('size', 20));
    act(() => void history()?.undo());
    expect(sets.at(-1)).toEqual(['size', 10]);
    expect(kept.values.size).toBe(10);
  });

  it("runs the trial's config-change handlers, with the shared value at its path", () => {
    const heard: [unknown, unknown][] = [];
    const { writes } = open({ size: 1 }, [
      (config, prev) =>
        heard.push([(config as { size?: unknown }).size, (prev as { size?: unknown }).size]),
    ]);
    act(() => writes().setConfig('size', 4));
    expect(heard).toEqual([[4, 1]]);
  });
});
