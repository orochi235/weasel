/** A trial's writes to settings its config takes from the lab's `over`. */
import { act, renderHook } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { type ReactNode, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { f } from '../config/builder';
import { LabOverContext } from '../config/over';
import { withConfigValueAt } from '../config/path';
import { defineInstrument } from '../instrument/defineInstrument';
import { unruledConfigSchema } from '../instrument/serializers';
import { createLabStore } from '../state/store';
import type { TrialConfigChangeHandler } from './trialConfigChange';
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

/** The app's own `over`, which keeps what it is handed and logs every write. */
function open(initial: Record<string, unknown>, handlers: TrialConfigChangeHandler[] = []) {
  const store = createLabStore({ instruments: [instrument] });
  store.setState({ trials: addTrial([], [instrument], 'Sized') });
  const trialId = store.getState().trials[0]?.id ?? '';
  const schema = unruledConfigSchema(instrument);
  if (!schema) throw new Error('the instrument declares a schema');
  const sets: [string, unknown][] = [];
  const kept: { values: Record<string, unknown> } = { values: initial };
  function Over({ children }: { children: ReactNode }) {
    const [values, setValues] = useState(initial);
    kept.values = values;
    const set = (path: string, value: unknown) => {
      sets.push([path, value]);
      setValues((v) => withConfigValueAt(v, path, value));
    };
    return <LabOverContext.Provider value={{ values, set }}>{children}</LabOverContext.Provider>;
  }
  const mounted = {
    current: () => null,
    history: null,
    changes: { mount: () => () => {}, handlers: () => handlers },
  };
  const { result } = renderHook(
    () => useTrialWrites({ store, trialId, instrument, schema, mounted }),
    { wrapper: Over },
  );
  const history = () => store.getState().trials[0]?.history;
  return { writes: () => result.current, sets, kept, history };
}

describe("a trial's write to the lab's `over`", () => {
  it('back to the value it held, in the same turn as a write away from it, lands', () => {
    const { writes, sets, kept } = open({ size: 1 });
    act(() => {
      writes().setConfig('size', 2);
      writes().setConfig('size', 1);
    });
    expect(sets).toEqual([
      ['size', 2],
      ['size', 1],
    ]);
    expect(kept.values.size).toBe(1);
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
