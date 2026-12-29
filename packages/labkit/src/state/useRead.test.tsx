import { act, render, screen, waitFor } from '@testing-library/react';
import { createMemoryAdapter, type StorageAdapter } from '@weasel-js/storage';
import { Activity } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { labPrefix } from './labRecords';
import { holdRecords } from './labStorage';
import { Persistence } from './Persistence';
import { SingletonExperimentProvider } from './SingletonExperiment';

afterEach(() => vi.restoreAllMocks());

it.each(['Persistence', 'SingletonExperimentProvider'] as const)(
  '%s waits for a fresh holder after reopening during an outage',
  async (provider) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const memory = createMemoryAdapter();
    let available = false;
    const list = vi.fn(async (prefix: string) => {
      if (!available) throw new Error('storage is away');
      return memory.list(prefix);
    });
    const storage: StorageAdapter = { ...memory, list };
    const props = { storageKey: 'reopen', storage, fallback: <p>loading</p> };
    const content = <p>loaded</p>;
    const tree = (mode: 'hidden' | 'visible') => (
      <Activity mode={mode}>
        {provider === 'Persistence' ? (
          <Persistence {...props}>{content}</Persistence>
        ) : (
          <SingletonExperimentProvider {...props} id="trial" initialConfig={{}} initialState={{}}>
            {content}
          </SingletonExperimentProvider>
        )}
      </Activity>
    );
    const { rerender } = render(tree('visible'));
    await waitFor(() => expect(list).toHaveBeenCalled());
    expect(screen.getByText('loading')).toBeVisible();
    const holder = await holdRecords(storage, labPrefix('reopen'));
    available = true;
    await act(async () => {
      await holder.read();
      await holder.close();
    });
    expect(await screen.findByText('loaded')).toBeVisible();
    await act(async () => rerender(tree('hidden')));

    available = false;
    list.mockClear();
    await act(async () => rerender(tree('visible')));
    await waitFor(() => expect(list).toHaveBeenCalled());
    expect(screen.getByText('loading')).toBeVisible();
    expect(screen.queryByText('loaded')).not.toBeInTheDocument();
  },
);
