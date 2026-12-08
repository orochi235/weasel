import 'fake-indexeddb/auto';
import { act, screen, waitFor } from '@testing-library/react';
import type { ClockRegistry } from '@weasel-js/clock';
import { createMemoryAdapter, type StorageAdapter } from '@weasel-js/storage';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClockRegistryContext } from '../clock/contexts';
import type { Instrument } from '../instrument/types';
import { CURRENT_DOCUMENT_VERSION } from '../state/document';
import { labPrefix } from '../state/labRecords';
import { labIndexedDbAdapter, resetDefaultStorage } from '../state/labStorage';
import { CatchRecords, createCatch, flushCaught } from '../state/records.fixture';
import { Lab } from './Lab';
import { LabContext, type LabContextValue } from './LabContext';

const stub: Instrument = {
  name: 'Stub',
  initialState: () => ({}),
  render: () => <div data-testid="stub-content">stub</div>,
};

let labRef: LabContextValue | null = null;
function CaptureLab() {
  return (
    <LabContext.Consumer>
      {(value) => {
        labRef = value;
        return null;
      }}
    </LabContext.Consumer>
  );
}

/** A memory adapter whose first `list` waits until released. */
function gated() {
  const memory = createMemoryAdapter();
  let release = (): void => {};
  const opened = new Promise<void>((resolve) => {
    release = resolve;
  });
  const storage: StorageAdapter = {
    ...memory,
    list: async (prefix) => {
      await opened;
      return memory.list(prefix);
    },
  };
  return { storage, release };
}

afterEach(() => {
  resetDefaultStorage();
  vi.restoreAllMocks();
});

describe('<Lab> with a storageKey', () => {
  it('renders its fallback until the lab has loaded', async () => {
    const { storage, release } = gated();
    renderWithIcons(
      <Lab instruments={[stub]} storageKey="gate" storage={storage} fallback={<p>loading</p>} />,
    );
    expect(screen.getByText('loading')).toBeInTheDocument();
    expect(screen.queryByTestId('stub-content')).toBeNull();
    await act(async () => release());
    expect(await screen.findByTestId('stub-content')).toBeInTheDocument();
    expect(screen.queryByText('loading')).toBeNull();
  });

  it("falls back to the lab's empty shell by default", () => {
    const { storage } = gated();
    const { container } = renderWithIcons(
      <Lab instruments={[stub]} storageKey="gate" storage={storage} title="Waiting" />,
    );
    expect(container.querySelector('.lk-lab .lk-shell')).not.toBeNull();
    expect(screen.getByText('Waiting')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /trial/i })).toBeNull();
  });

  it('draws the shell it will draw once loaded: no header bar with `header={false}`, and its nebula', async () => {
    const { storage, release } = gated();
    const { container } = renderWithIcons(
      <Lab
        instruments={[stub]}
        storageKey="gate"
        storage={storage}
        title="Waiting"
        header={false}
        mode="dark"
        nebula={['#ff0000', '#00ff00']}
      />,
    );
    const themed = () => container.querySelector('.lk-lab')?.getAttribute('style');
    const loading = themed();
    expect(screen.queryByText('Waiting')).toBeNull();
    await act(async () => release());
    expect(await screen.findByTestId('stub-content')).toBeInTheDocument();
    expect(themed()).toBe(loading);
  });

  it('opens the lab once under StrictMode', async () => {
    const storage = createMemoryAdapter();
    const list = vi.spyOn(storage, 'list');
    renderWithIcons(
      <StrictMode>
        <Lab instruments={[stub]} storageKey="strict" storage={storage} />
      </StrictMode>,
    );
    await screen.findByTestId('stub-content');
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('persists to IndexedDB when given no storage', async () => {
    const view = renderWithIcons(
      <Lab instruments={[stub]} storageKey="idb-lab">
        <CaptureLab />
      </Lab>,
    );
    await screen.findByTestId('stub-content');
    act(() => labRef?.setMode('light'));
    view.unmount();
    await waitFor(async () => {
      const records = new Map(await labIndexedDbAdapter.list(labPrefix('idb-lab')));
      expect(records.get(`${labPrefix('idb-lab')}meta`)).toMatchObject({ mode: 'light' });
    });
  });

  it('warns when its storageKey changes after mount, and keeps the first', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const storage = createMemoryAdapter(backing);
    const view = renderWithIcons(
      <Lab instruments={[stub]} storageKey="one" storage={storage}>
        <CaptureLab />
      </Lab>,
    );
    await screen.findByTestId('stub-content');
    view.rerender(
      <Lab instruments={[stub]} storageKey="two" storage={storage}>
        <CaptureLab />
      </Lab>,
    );
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('`storageKey`'));
    await screen.findByTestId('stub-content');
    act(() => labRef?.setMode('light'));
    view.unmount();
    await waitFor(() =>
      expect(backing.get(`${labPrefix('one')}meta`)).toMatchObject({ mode: 'light' }),
    );
    expect([...backing.keys()].filter((key) => key.startsWith(labPrefix('two')))).toEqual([]);
  });

  it('lists a stored trial that fails to load, and deletes its record when it is discarded', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const P = labPrefix('bad');
    const stored = { instrumentName: 'Stub', config: {}, view: null };
    const backing = new Map<string, unknown>([
      [`${P}meta`, { version: CURRENT_DOCUMENT_VERSION, mode: 'auto' }],
      [`${P}trial:ok`, { ...stored, id: 'ok', state: {}, order: 0 }],
      [
        `${P}trial:broken`,
        { ...stored, id: 'broken', state: { bad: true }, title: 'Mine', order: 1 },
      ],
    ]);
    const picky: Instrument = {
      ...stub,
      deserialize: (data) => {
        if ((data as { bad?: boolean }).bad) throw new Error('unreadable state');
        return data as object;
      },
    };
    const records = createCatch();
    renderWithIcons(
      <Lab instruments={[picky]} storageKey="bad" storage={createMemoryAdapter(backing)}>
        <CatchRecords into={records} />
      </Lab>,
    );
    await screen.findByTestId('stub-content');
    const list = screen.getByRole('list', { name: 'Stored records that failed to load' });
    expect(list).toHaveTextContent(
      'Trial "Mine" (Stub) failed to load and is left out: unreadable state',
    );
    expect(backing.has(`${P}trial:broken`)).toBe(true);

    await act(async () =>
      screen.getByRole('button', { name: 'Discard Trial "Mine" (Stub)' }).click(),
    );
    expect(screen.queryByRole('list', { name: 'Stored records that failed to load' })).toBeNull();
    await flushCaught(records);
    expect(backing.has(`${P}trial:broken`)).toBe(false);
    expect(backing.has(`${P}trial:ok`)).toBe(true);
  });

  it('opens in the mode it was last switched to over its `mode` prop', async () => {
    const P = labPrefix('kept-mode');
    const backing = new Map<string, unknown>([
      [`${P}meta`, { version: CURRENT_DOCUMENT_VERSION, mode: 'dark' }],
    ]);
    const storage = createMemoryAdapter(backing);
    const { container } = renderWithIcons(
      <Lab instruments={[stub]} storageKey="kept-mode" storage={storage} mode="light" />,
    );
    await screen.findByTestId('stub-content');
    await act(async () => {});
    expect(container.querySelector('.lk-lab')?.getAttribute('data-wzl-mode')).toBe('dark');
    expect(backing.get(`${P}meta`)).toMatchObject({ mode: 'dark' });
  });

  it('switches to a `mode` prop that changes after mount', async () => {
    const storage = createMemoryAdapter();
    const view = renderWithIcons(
      <Lab instruments={[stub]} storageKey="moved-mode" storage={storage} mode="light" />,
    );
    await screen.findByTestId('stub-content');
    view.rerender(
      <Lab instruments={[stub]} storageKey="moved-mode" storage={storage} mode="dark" />,
    );
    const root = view.container.querySelector('.lk-lab');
    await waitFor(() => expect(root?.getAttribute('data-wzl-mode')).toBe('dark'));
  });

  it('switches to a `mode` prop that changes while the lab loads', async () => {
    const { storage, release } = gated();
    const view = renderWithIcons(
      <Lab instruments={[stub]} storageKey="loading-mode" storage={storage} mode="light" />,
    );
    view.rerender(
      <Lab instruments={[stub]} storageKey="loading-mode" storage={storage} mode="dark" />,
    );
    await act(async () => release());
    await screen.findByTestId('stub-content');
    const root = view.container.querySelector('.lk-lab');
    await waitFor(() => expect(root?.getAttribute('data-wzl-mode')).toBe('dark'));
  });

  it('opens the clock it mounted with when `clock` changes while the lab loads', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { storage, release } = gated();
    let clocks: ClockRegistry | null = null;
    const capture = (
      <ClockRegistryContext.Consumer>
        {(value) => {
          clocks = value;
          return null;
        }}
      </ClockRegistryContext.Consumer>
    );
    const view = renderWithIcons(
      <Lab
        instruments={[stub]}
        storageKey="loading-clock"
        storage={storage}
        clock={{ duration: 1000 }}
      >
        {capture}
      </Lab>,
    );
    view.rerender(
      <Lab instruments={[stub]} storageKey="loading-clock" storage={storage}>
        {capture}
      </Lab>,
    );
    await act(async () => release());
    await screen.findByTestId('stub-content');
    expect((clocks as ClockRegistry | null)?.shared).toBeTruthy();
  });

  it('closes the lab on unmount, sending what was queued', async () => {
    const backing = new Map<string, unknown>();
    const view = renderWithIcons(
      <Lab instruments={[stub]} storageKey="close" storage={createMemoryAdapter(backing)}>
        <CaptureLab />
      </Lab>,
    );
    await screen.findByTestId('stub-content');
    act(() => labRef?.setMode('dark'));
    view.unmount();
    await waitFor(() =>
      expect(backing.get(`${labPrefix('close')}meta`)).toMatchObject({ mode: 'dark' }),
    );
  });
});
