import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { createMemoryAdapter, localStorageAdapter } from '@weasel-js/storage';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { labPrefix } from './labRecords';
import { Persistence } from './Persistence';
import { CatchRecords, createCatch, flushCaught } from './records.fixture';
import { SingletonExperimentProvider } from './SingletonExperiment';
import { type PersistedStateOptions, usePersistedState } from './usePersistedState';

function Tab({
  name = 'tab',
  label = 'tab',
  options,
}: {
  name?: string | null;
  label?: string;
  options?: PersistedStateOptions;
}) {
  const [value, setValue] = usePersistedState(name, 'shape', options);
  return (
    <>
      <output aria-label={label}>{value}</output>
      <button type="button" onClick={() => setValue('color')}>
        {`set ${label}`}
      </button>
      <button type="button" onClick={() => setValue((prev) => `${prev}+`)}>
        {`append ${label}`}
      </button>
    </>
  );
}

const P = labPrefix('k');
const shown = (label = 'tab') => screen.getByLabelText(label).textContent;

function persisted(backing: Map<string, unknown>, children: React.ReactNode) {
  return (
    <Persistence storageKey="k" storage={createMemoryAdapter(backing)} fallback={<p>loading</p>}>
      {children}
    </Persistence>
  );
}

describe('usePersistedState', () => {
  it('waits under <Persistence> for a first read that failed to land', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>([[`${P}value:lab:tab`, 'stored']]);
    const memory = createMemoryAdapter(backing);
    let failures = 1;
    const storage = {
      ...memory,
      list: (prefix: string) =>
        failures-- > 0 ? Promise.reject(new Error('busy')) : memory.list(prefix),
    };
    render(
      <Persistence storageKey="k" storage={storage} fallback={<p>loading</p>}>
        <Tab options={{ scope: 'lab' }} />
      </Persistence>,
    );
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getByText('loading')).toBeInTheDocument();
    await waitFor(() => expect(shown()).toBe('stored'), { timeout: 3000 });
    warn.mockRestore();
  });

  it('is plain useState with no provider above it', () => {
    render(<Tab />);
    act(() => screen.getByText('set tab').click());
    expect(shown()).toBe('color');
  });

  it('is plain useState, writing nothing, for a null name', async () => {
    const backing = new Map<string, unknown>();
    const view = render(persisted(backing, <Tab name={null} />));
    await screen.findByLabelText('tab');
    act(() => screen.getByText('set tab').click());
    expect(shown()).toBe('color');
    view.unmount();
    await new Promise((r) => setTimeout(r, 20));
    expect(backing.size).toBe(0);
  });

  it('keeps its value across a remount, lab-scoped outside a trial', async () => {
    const backing = new Map<string, unknown>();
    const first = render(persisted(backing, <Tab />));
    expect(screen.getByText('loading')).toBeInTheDocument();
    await screen.findByLabelText('tab');
    expect(shown()).toBe('shape');
    act(() => screen.getByText('set tab').click());
    act(() => screen.getByText('append tab').click());
    // The hook subscribes in an effect, which under load can still be pending
    // when `findBy` returns; it re-reads the record once it does subscribe.
    await waitFor(() => expect(shown()).toBe('color+'));
    first.unmount();
    await waitFor(() => expect(backing.get(`${P}value:lab:tab`)).toBe('color+'));

    render(persisted(backing, <Tab />));
    await screen.findByLabelText('tab');
    expect(shown()).toBe('color+');
  });

  it('scopes to the trial it is in, unless asked for the lab', async () => {
    const backing = new Map<string, unknown>();
    const records = createCatch();
    render(
      <SingletonExperimentProvider
        id="t:1"
        initialConfig={{}}
        initialState={{}}
        storageKey="k"
        storage={createMemoryAdapter(backing)}
      >
        <Tab label="own" />
        <Tab label="shared" name="shared" options={{ scope: 'lab' }} />
        <CatchRecords into={records} />
      </SingletonExperimentProvider>,
    );
    await screen.findByLabelText('own');
    act(() => screen.getByText('set own').click());
    act(() => screen.getByText('set shared').click());
    await flushCaught(records);
    expect(backing.get(`${P}value:trial:t%3A1:tab`)).toBe('color');
    expect(backing.get(`${P}value:lab:shared`)).toBe('color');
  });

  it('keeps two components with one name in step', async () => {
    const backing = new Map<string, unknown>();
    render(
      persisted(
        backing,
        <>
          <Tab label="a" />
          <Tab label="b" />
        </>,
      ),
    );
    await screen.findByLabelText('a');
    act(() => screen.getByText('set a').click());
    await waitFor(() => expect(shown('b')).toBe('color'));
  });

  it('holds undefined once set to it, through an updater and a reload, under a JSON-backed adapter too', async () => {
    function Optional() {
      const [value, setValue] = usePersistedState<string | undefined>('sel', 'overview');
      const [seen, setSeen] = useState('none');
      return (
        <>
          <output aria-label="sel">{value === undefined ? 'cleared' : value}</output>
          <output aria-label="seen">{seen}</output>
          <button type="button" onClick={() => setValue(undefined)}>
            clear
          </button>
          <button
            type="button"
            onClick={() =>
              setValue((prev) => {
                setSeen(prev === undefined ? 'undefined' : prev);
                return prev;
              })
            }
          >
            peek
          </button>
        </>
      );
    }
    const backing = new Map<string, unknown>();
    const first = render(persisted(backing, <Optional />));
    await screen.findByLabelText('sel');
    act(() => screen.getByText('clear').click());
    await waitFor(() => expect(shown('sel')).toBe('cleared'));
    act(() => screen.getByText('peek').click());
    expect(shown('seen')).toBe('undefined');
    first.unmount();
    await waitFor(() => expect(backing.has(`${P}value:lab:sel`)).toBe(true));
    render(persisted(backing, <Optional />));
    await screen.findByLabelText('sel');
    expect(shown('sel')).toBe('cleared');
    cleanup();

    localStorage.clear();
    const local = render(
      <Persistence storageKey="k" storage={localStorageAdapter} fallback={<p>loading</p>}>
        <Optional />
      </Persistence>,
    );
    await screen.findByLabelText('sel');
    act(() => screen.getByText('clear').click());
    local.unmount();
    await waitFor(() =>
      expect(Object.keys(localStorage).some((k) => k.endsWith('sel'))).toBe(true),
    );
    render(
      <Persistence storageKey="k" storage={localStorageAdapter} fallback={<p>loading</p>}>
        <Optional />
      </Persistence>,
    );
    await screen.findByLabelText('sel');
    await waitFor(() => expect(shown('sel')).toBe('cleared'));
    localStorage.clear();
  });

  it("re-renders with another tab's write", async () => {
    const backing = new Map<string, unknown>();
    render(persisted(backing, <Tab />));
    await screen.findByLabelText('tab');
    await act(async () => {
      await createMemoryAdapter(backing).set(`${P}value:lab:tab`, 'from elsewhere');
      await new Promise((r) => setTimeout(r, 0));
    });
    await waitFor(() => expect(shown()).toBe('from elsewhere'));
  });
});
