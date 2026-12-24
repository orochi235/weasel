import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { createMemoryAdapter, type StorageAdapter } from '@weasel-js/storage';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { useLabStore } from './context';
import { labPrefix, valueRecord } from './labRecords';
import { CatchRecords, createCatch, flushCaught } from './records.fixture';
import { SingletonExperimentProvider } from './SingletonExperiment';
import { usePersistedState } from './usePersistedState';
import { useTrialState } from './useTrialState';

interface Config {
  width: number;
  bg: string;
}
interface State {
  zoom: number;
}

function Provider({
  backing,
  id = 'test',
  children,
}: {
  backing: Map<string, unknown>;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <SingletonExperimentProvider<State, Config>
      id={id}
      initialConfig={{ width: 100, bg: '#000' }}
      initialState={{ zoom: 1 }}
      storage={createMemoryAdapter(backing)}
      storageKey="test"
      fallback={<p>loading</p>}
    >
      {children}
    </SingletonExperimentProvider>
  );
}

describe('SingletonExperimentProvider', () => {
  it('shows its fallback, then exposes config and state via useTrialState', async () => {
    const backing = new Map<string, unknown>();
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <Provider backing={backing}>{children}</Provider>
    );
    const { result } = renderHook(() => useTrialState<State, Config>(), { wrapper });
    expect(screen.getByText('loading')).toBeInTheDocument();
    await waitFor(() => expect(result.current?.config).toEqual({ width: 100, bg: '#000' }));
    expect(result.current.state).toEqual({ zoom: 1 });
  });

  it('persists config changes to storage', async () => {
    const backing = new Map<string, unknown>();
    const records = createCatch();
    const Probe = () => {
      const h = useTrialState<State, Config>();
      return (
        <button type="button" onClick={() => h.setConfig('width', 200)}>
          go
        </button>
      );
    };
    render(
      <Provider backing={backing}>
        <Probe />
        <CatchRecords into={records} />
      </Provider>,
    );
    const go = await screen.findByText('go');
    act(() => go.click());
    await flushCaught(records);
    expect(backing.get(`${labPrefix('test')}trial:test`)).toMatchObject({
      config: { width: 200 },
    });
  });

  it('rehydrates from storage on mount', async () => {
    const backing = new Map<string, unknown>();
    // A pre-document lab, which opening folds forward.
    backing.set(
      'lk:test:workspaces',
      JSON.stringify([
        {
          id: 'test',
          instrumentName: '__singleton__',
          config: { width: 999, bg: '#fff' },
          state: { zoom: 2 },
          view: { zoom: 1, pan: { x: 0, y: 0 } },
        },
      ]),
    );
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <Provider backing={backing}>{children}</Provider>
    );
    const { result } = renderHook(() => useTrialState<State, Config>(), { wrapper });
    await waitFor(() => expect(result.current?.config).toEqual({ width: 999, bg: '#fff' }));
    expect(result.current.state).toEqual({ zoom: 2 });
  });

  it('keeps the trial it mounted with when `id` changes, and warns', async () => {
    const backing = new Map<string, unknown>();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const Probe = () => <p>{useTrialState<State, Config>().config.width}</p>;
    const { rerender } = render(
      <Provider backing={backing}>
        <Probe />
      </Provider>,
    );
    await screen.findByText('100');
    rerender(
      <Provider backing={backing} id="other">
        <Probe />
      </Provider>,
    );
    expect(screen.getByText('100')).toBeInTheDocument();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('`id`'));
    warn.mockRestore();
  });

  it('opens and seeds nothing in a render that never commits', async () => {
    const memory = createMemoryAdapter();
    const list = vi.spyOn(memory, 'list');
    const html = renderToString(
      <SingletonExperimentProvider<State, Config>
        id="test"
        initialConfig={{ width: 100, bg: '#000' }}
        initialState={{ zoom: 1 }}
        storage={memory}
        storageKey="test"
        fallback={<p>loading</p>}
      >
        <p>child</p>
      </SingletonExperimentProvider>,
    );
    expect(html).toContain('loading');
    await new Promise((r) => setTimeout(r, 10));
    expect(list).not.toHaveBeenCalled();
  });

  it('adds its trial again when the trial is removed, rather than rendering children with none', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    let remove = (): void => {};
    const Probe = () => {
      const lab = useLabStore();
      remove = () => lab.removeTrial('test');
      return <p>{useTrialState<State, Config>().config.width}</p>;
    };
    render(
      <Provider backing={backing}>
        <Probe />
      </Provider>,
    );
    await screen.findByText('100');
    act(() => remove());
    await screen.findByText('100');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('was removed'));
    warn.mockRestore();
  });

  it('shows its fallback until storage that could not be read is, so an edit starts from the stored value', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const counter = labPrefix('test') + valueRecord('test', 'count');
    backing.set(counter, 10);
    const memory = createMemoryAdapter(backing);
    let away = true;
    const storage: StorageAdapter = {
      ...memory,
      list: async (prefix) => {
        if (away) throw new Error('storage is away');
        return memory.list(prefix);
      },
    };
    const records = createCatch();
    const shown: number[] = [];
    const Counter = () => {
      const [count, setCount] = usePersistedState('count', 0);
      shown.push(count);
      return (
        <button type="button" onClick={() => setCount((n) => n + 1)}>
          {count}
        </button>
      );
    };
    render(
      <SingletonExperimentProvider
        id="test"
        initialConfig={{}}
        initialState={{}}
        storage={storage}
        storageKey="test"
        fallback={<p>loading</p>}
      >
        <Counter />
        <CatchRecords into={records} />
      </SingletonExperimentProvider>,
    );
    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(screen.getByText('loading')).toBeInTheDocument();
    away = false;
    const button = await screen.findByText('10', {}, { timeout: 5000 });
    expect(shown[0]).toBe(10);
    act(() => button.click());
    await flushCaught(records);
    expect(backing.get(counter)).toBe(11);
    warn.mockRestore();
  });
});
