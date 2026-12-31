import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { defaultConfigOf, defineInstrument } from '../instrument/defineInstrument';
import type { Instrument } from '../instrument/types';
import { LabStoreProvider, TrialIdProvider } from './context';
import { createLabStore } from './store';
import { useTrialState } from './useTrialState';

type TestState = { count: number };
type TestConfig = { step: number };

function makeWrapper(trialId: string) {
  const store = createLabStore();
  store.getState().addTrial({
    id: trialId,
    instrumentName: 'Counter',
    config: { step: 1 } satisfies TestConfig,
    state: { count: 0 } satisfies TestState,
    view: { zoom: 1, pan: { x: 0, y: 0 } },
  });

  return {
    store,
    wrapper: ({ children }: { children: ReactNode }) => (
      <LabStoreProvider store={store}>
        <TrialIdProvider trialId={trialId}>{children}</TrialIdProvider>
      </LabStoreProvider>
    ),
  };
}

describe('useTrialState', () => {
  it('reads a trial whose id is empty', () => {
    const { wrapper } = makeWrapper('');
    const { result } = renderHook(() => useTrialState<TestState, TestConfig>(), { wrapper });
    expect(result.current.state.count).toBe(0);
  });

  it('returns the initial state and config', () => {
    const { wrapper } = makeWrapper('w1');
    const { result } = renderHook(() => useTrialState<TestState, TestConfig>(), { wrapper });
    expect(result.current.state.count).toBe(0);
    expect(result.current.config.step).toBe(1);
  });

  it('setState (plain value) updates the store', () => {
    const { wrapper } = makeWrapper('w1');
    const { result } = renderHook(() => useTrialState<TestState, TestConfig>(), { wrapper });
    act(() => result.current.setState({ count: 42 }));
    expect(result.current.state.count).toBe(42);
  });

  it('setState (updater) updates the store', () => {
    const { wrapper } = makeWrapper('w1');
    const { result } = renderHook(() => useTrialState<TestState, TestConfig>(), { wrapper });
    act(() => result.current.setState((prev) => ({ count: prev.count + 10 })));
    expect(result.current.state.count).toBe(10);
  });

  it('setConfig updates a config key', () => {
    const { wrapper } = makeWrapper('w1');
    const { result } = renderHook(() => useTrialState<TestState, TestConfig>(), { wrapper });
    act(() => result.current.setConfig('step', 5));
    expect(result.current.config.step).toBe(5);
  });

  it('sibling trial does not re-render on unrelated trial changes', () => {
    const store = createLabStore();
    store.getState().addTrial({
      id: 'w1',
      instrumentName: 'T',
      config: {},
      state: { n: 0 },
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
    store.getState().addTrial({
      id: 'w2',
      instrumentName: 'T',
      config: {},
      state: { n: 0 },
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });

    let w2RenderCount = 0;

    const wrapper = ({ children }: { children: ReactNode }) => (
      <LabStoreProvider store={store}>
        <TrialIdProvider trialId="w2">{children}</TrialIdProvider>
      </LabStoreProvider>
    );

    renderHook(
      () => {
        w2RenderCount++;
        return useTrialState();
      },
      { wrapper },
    );

    const countBefore = w2RenderCount;
    act(() => store.getState().updateTrialState('w1', { n: 99 }));
    expect(w2RenderCount).toBe(countBefore);
  });

  it('throws when used outside LabStoreProvider', () => {
    expect(() => renderHook(() => useTrialState())).toThrow('[labkit]');
  });
});

const autoInstrument = defineInstrument({
  name: 'Auto',
  config: f.schema({
    width: f.number(432),
    gap: f.number(12).auto((c) => (c.width as number) / 24),
  }),
  initialState: () => ({ count: 0 }),
  render: () => null,
});

function makeAutoWrapper(trialId: string) {
  const store = createLabStore({ instruments: [autoInstrument as Instrument] });
  store.getState().addTrial({
    id: trialId,
    instrumentName: 'Auto',
    config: defaultConfigOf(autoInstrument),
    state: { count: 0 },
    view: { zoom: 1, pan: { x: 0, y: 0 } },
  });
  return {
    store,
    wrapper: ({ children }: { children: ReactNode }) => (
      <LabStoreProvider store={store}>
        <TrialIdProvider trialId={trialId}>{children}</TrialIdProvider>
      </LabStoreProvider>
    ),
  };
}

describe('auto paths', () => {
  it('hands the instrument the resolved config and the raw one separately', () => {
    const { store, wrapper } = makeAutoWrapper('w1');
    const { result } = renderHook(
      () => useTrialState<{ count: number }, { width: number; gap: number }>(),
      { wrapper },
    );
    act(() => store.getState().updateTrialConfig('w1', 'gap', AUTO));
    expect(result.current.config.gap).toBe(18);
    expect(result.current.raw.gap).toBe(12);
    expect([...result.current.auto]).toEqual(['gap']);
  });

  it('reads the answers of a definition swapped in over an unchanged record', () => {
    const { store, wrapper } = makeAutoWrapper('w1');
    act(() => store.getState().updateTrialConfig('w1', 'gap', AUTO));
    const { result } = renderHook(
      () => useTrialState<{ count: number }, { width: number; gap: number }>(),
      { wrapper },
    );
    expect(result.current.config.gap).toBe(18);
    const record = store.getState().trials[0];
    const halved = defineInstrument({
      ...autoInstrument,
      config: f.schema({
        width: f.number(432),
        gap: f.number(12).auto((c) => (c.width as number) / 12),
      }),
    });
    act(() => store.getState().setInstruments([halved as Instrument]));
    expect(store.getState().trials[0]?.config).toEqual(record?.config);
    expect(result.current.config.gap).toBe(36);
  });

  it('leaves a pinned config untouched', () => {
    const { wrapper } = makeAutoWrapper('w1');
    const { result } = renderHook(
      () => useTrialState<{ count: number }, { width: number; gap: number }>(),
      { wrapper },
    );
    expect(result.current.config.gap).toBe(12);
    expect(result.current.config).toBe(result.current.raw);
    expect([...result.current.auto]).toEqual([]);
  });

  it('records a path written as auto instead of storing the sentinel', () => {
    const { store } = makeAutoWrapper('w1');
    store.getState().updateTrialConfig('w1', 'gap', 24);
    store.getState().updateTrialConfig('w1', 'gap', AUTO);
    const rec = store.getState().trials[0];
    expect(rec?.auto).toEqual(['gap']);
    // The last pinned value survives, so un-pinning is lossless.
    expect(rec?.config).toEqual({ width: 432, gap: 24 });
  });

  it('pins again when a real value is written to an auto path', () => {
    const { store } = makeAutoWrapper('w1');
    store.getState().updateTrialConfig('w1', 'gap', AUTO);
    store.getState().updateTrialConfig('w1', 'gap', 30);
    const rec = store.getState().trials[0];
    expect(rec?.auto).toBeUndefined();
    expect((rec?.config as { gap: number } | undefined)?.gap).toBe(30);
  });

  it('does not allocate a new record when the path is already auto', () => {
    const { store } = makeAutoWrapper('w1');
    store.getState().updateTrialConfig('w1', 'gap', AUTO);
    const first = store.getState().trials[0];
    store.getState().updateTrialConfig('w1', 'gap', AUTO);
    expect(store.getState().trials[0]).toBe(first);
  });
});

it('pins a partial auto object from the resolved trial config without trial writers', () => {
  const instrument = defineInstrument({
    name: 'Asked',
    config: f.schema({
      at: f
        .object({ x: f.number(1), y: f.number(1) })
        .auto((_config, asker) => ({ x: 1, y: asker?.trialId === 't' ? 9 : 2 }))
        .initial(AUTO),
    }),
    initialState: () => ({}),
    render: () => null,
  });
  const store = createLabStore({ instruments: [instrument as Instrument] });
  store.getState().addTrial({
    id: 't',
    instrumentName: 'Asked',
    config: defaultConfigOf(instrument),
    auto: ['at'],
    state: {},
    view: null,
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <LabStoreProvider store={store}>
      <TrialIdProvider trialId="t">{children}</TrialIdProvider>
    </LabStoreProvider>
  );
  const { result } = renderHook(() => useTrialState<unknown, { at: { x: number; y: number } }>(), {
    wrapper,
  });
  expect(result.current.config.at).toEqual({ x: 1, y: 9 });
  act(() => result.current.setConfig('at.x', 12));
  expect(result.current.raw.at).toEqual({ x: 12, y: 9 });
});
