/** Several of a trial's settings written as one step, some of them the lab's `over`'s. */
import { act, renderHook } from '@testing-library/react';
import { createHistory } from '@weasel-js/core';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { type ReactNode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { LabOverProvider, withOverValues } from '../config/over';
import { withConfigValueAt } from '../config/path';
import { createLabConfigSource } from '../controls/labSource';
import { defineInstrument } from '../instrument/defineInstrument';
import { unruledConfigSchema } from '../instrument/serializers';
import { createLabStore } from '../state/store';
import type { TrialConfigChangeHandler } from './trialConfigChange';
import type { TrialHistorySource } from './trialHistory';
import { trialHistoryOf } from './trialHistoryOf';
import { addTrial } from './trialOps';
import { useTrialWrites } from './useTrialWrites';

const number = (value: number) =>
  ({ kind: 'number', name: '', description: '', default: value }) as PrefLeaf;
const prefs: PrefGroup = {
  name: 'Preferences',
  children: { size: number(10), other: number(1) },
};

function open({
  own = null,
  snapshotOn = ['config.change'],
}: {
  own?: TrialHistorySource | null;
  snapshotOn?: string[];
} = {}) {
  const onConfigChange = vi.fn((_config: unknown, _prev: unknown, state: object) => state);
  const instrument = defineInstrument({
    name: 'Sized',
    config: f.schema(
      {
        gap: f.number(2),
        look: f.group({ width: f.number(3), shown: f.alias('size') }),
      },
      { over: prefs },
    ),
    initialState: () => ({}),
    undo: { snapshotOn },
    onConfigChange,
    render: () => null,
  });
  const store = createLabStore({ instruments: [instrument] });
  store.setState({ trials: addTrial([], [instrument], 'Sized') });
  const trialId = store.getState().trials[0]?.id ?? '';
  const schema = unruledConfigSchema(instrument);
  if (!schema) throw new Error('the instrument declares a schema');
  const kept: { values: Record<string, unknown> } = { values: {} };
  function Over({ children }: { children: ReactNode }) {
    const [values, setValues] = useState<Record<string, unknown>>({ size: 10, other: 1 });
    kept.values = values;
    const set = (path: string, value: unknown) =>
      setValues((v) => withConfigValueAt(v, path, value));
    return <LabOverProvider over={{ values, set }}>{children}</LabOverProvider>;
  }
  const heard = vi.fn<TrialConfigChangeHandler>();
  const mounted = {
    current: () => own,
    history: own,
    changes: { mount: () => () => {}, handlers: () => [heard] },
  };
  const { result } = renderHook(
    () => useTrialWrites({ store, trialId, instrument, schema, mounted }),
    { wrapper: Over },
  );
  const trial = () => store.getState().trials[0];
  const config = () => trial()?.config as { gap: number; look: { width: number } };
  const state = () => [config().gap, config().look.width, kept.values.size, kept.values.other];
  /** The trial's Settings panel's source, reading its config and the lab's as the panel does. */
  const source = () => {
    const merged = withOverValues(config(), kept.values, prefs) as Record<string, unknown>;
    const { setConfig, setConfigs } = result.current;
    return createLabConfigSource({
      resolved: schema,
      config: merged,
      shown: merged,
      setConfig,
      setConfigs,
    });
  };
  /** Every setting moved off its default, a step each, with nothing heard of it. */
  const moved = () => {
    act(() => result.current.setConfig('gap', 20));
    act(() => result.current.setConfig('look.width', 30));
    act(() => result.current.setConfig('size', 40));
    heard.mockClear();
    onConfigChange.mockClear();
  };
  return {
    writes: () => result.current,
    source,
    state,
    config,
    trial,
    heard,
    onConfigChange,
    moved,
  };
}

const mountedHistory = () => {
  const history = createHistory({});
  return { history, own: trialHistoryOf(history) };
};

describe('a reset reaching a setting of the trial and one of the `over`', () => {
  it.each(['the trial', 'a mounted history'])('is one undo step on %s', (which) => {
    const { history, own } = mountedHistory();
    const s = open(which === 'the trial' ? {} : { own });
    s.moved();
    const on = () => (which === 'the trial' ? s.trial()?.history : history);
    const depth = on()?.undoDepth() ?? 0;
    act(() => s.source().reset(['look']));
    expect(s.state()).toEqual([20, 3, 10, 1]);
    expect(on()?.undoDepth()).toBe(depth + 1);
    expect([s.heard, s.onConfigChange].map((fn) => fn.mock.calls.length)).toEqual([1, 1]);
    expect(s.heard.mock.calls[0]).toMatchObject([
      { look: { width: 3 }, size: 10 },
      { look: { width: 30 }, size: 40 },
    ]);
    act(() => void on()?.undo());
    expect(s.state()).toEqual([20, 30, 40, 1]);
    act(() => void on()?.redo());
    expect(s.state()).toEqual([20, 3, 10, 1]);
  });

  it('resets the whole panel in one step, leaving none of the `over` in the trial', () => {
    const s = open();
    s.moved();
    const depth = s.trial()?.history?.undoDepth() ?? 0;
    act(() => s.source().reset(['']));
    expect(s.state()).toEqual([2, 3, 10, 1]);
    expect(Object.keys(s.config()).sort()).toEqual(['gap', 'look']);
    expect(s.trial()?.history?.undoDepth()).toBe(depth + 1);
    act(() => void s.trial()?.history?.undo());
    expect(s.state()).toEqual([20, 30, 40, 1]);
  });

  it('records on an event for one of the paths, where the instrument names that alone', () => {
    const s = open({ snapshotOn: ['config.change:size'] });
    act(() =>
      s.writes().setConfigs([
        { path: 'gap', value: 7 },
        { path: 'size', value: 8 },
      ]),
    );
    expect(s.trial()?.history?.undoDepth()).toBe(1);
    act(() => void s.trial()?.history?.undo());
    expect(s.state()).toEqual([2, 3, 10, 1]);
  });
});

describe('showConfig of a whole config', () => {
  it('shows each setting where it is kept, recording nothing', () => {
    const s = open();
    act(() => s.writes().showConfig('', { gap: 5, look: { width: 6 }, size: 7, other: 1 }));
    expect(s.state()).toEqual([5, 6, 7, 1]);
    expect(Object.keys(s.config()).sort()).toEqual(['gap', 'look']);
    expect(s.trial()?.history?.undoDepth() ?? 0).toBe(0);
  });
});

describe('setConfigs', () => {
  it('writes each over the ones before it, and records nothing where nothing changes', () => {
    const s = open();
    act(() =>
      s.writes().setConfigs([
        { path: 'look', value: { width: 5 } },
        { path: 'look.width', value: 6 },
      ]),
    );
    expect(s.state()).toEqual([2, 6, 10, 1]);
    expect(s.trial()?.history?.undoDepth()).toBe(1);
    act(() =>
      s.writes().setConfigs([
        { path: 'look.width', value: 6 },
        { path: 'size', value: 10 },
      ]),
    );
    expect(s.trial()?.history?.undoDepth()).toBe(1);
  });

  it('is a step of its own beside a drag before it and a write after it', () => {
    const s = open();
    act(() => s.writes().draftConfig('gap', 3));
    act(() =>
      s.writes().setConfigs([
        { path: 'gap', value: 4 },
        { path: 'size', value: 5 },
      ]),
    );
    act(() => s.writes().setConfig('gap', 6));
    expect(s.trial()?.history?.undoDepth()).toBe(3);
    act(() => void s.trial()?.history?.undo());
    expect(s.state()).toEqual([4, 3, 5, 1]);
    act(() => void s.trial()?.history?.undo());
    expect(s.state()).toEqual([3, 3, 10, 1]);
  });
});
