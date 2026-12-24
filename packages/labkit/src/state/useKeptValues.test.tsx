import { act, render, waitFor } from '@testing-library/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { expect, it } from 'vitest';
import { TrialIdContext } from './context';
import { Persistence } from './Persistence';
import { type KeptValues, useKeptValues } from './useKeptValues';
import { usePersistedState } from './usePersistedState';

it('reads and updates a kept value after its component unmounts, and makes none where there is none', async () => {
  let kept: KeptValues | null = null;
  let set: (n: number) => void = () => {};
  let seen = 0;
  function Writer() {
    kept = useKeptValues();
    [, set] = usePersistedState('n', 0);
    return null;
  }
  function Reader() {
    [seen] = usePersistedState('n', 0);
    return null;
  }
  const tree = (writer: boolean) => (
    <Persistence storageKey="kept" storage={createMemoryAdapter()}>
      <TrialIdContext.Provider value="t1">
        {writer ? <Writer /> : null}
        <Reader />
      </TrialIdContext.Provider>
    </Persistence>
  );
  const { rerender } = render(tree(true));
  await waitFor(() => expect(kept).not.toBeNull());
  const values = kept as unknown as KeptValues;
  expect(values.update<number>('n', (n) => n + 1)).toBe(false);
  expect(values.read('n')).toBeUndefined();

  act(() => set(1));
  rerender(tree(false));
  act(() => expect(values.update<number>('n', (n) => n + 1)).toBe(true));
  expect(values.read('n')).toBe(2);
  expect(seen).toBe(2);
});

it('is null with nothing above it to keep values', () => {
  let kept: KeptValues | null | undefined;
  function Probe() {
    kept = useKeptValues();
    return null;
  }
  render(<Probe />);
  expect(kept).toBeNull();
});
