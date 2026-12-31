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

it('gives every component of a trial one object, which sets a value and hears one change or go', async () => {
  const kept: (KeptValues | null)[] = [];
  function Probe({ at }: { at: number }) {
    kept[at] = useKeptValues();
    return null;
  }
  render(
    <Persistence storageKey="kept-shared" storage={createMemoryAdapter()}>
      <TrialIdContext.Provider value="t1">
        <Probe at={0} />
        <Probe at={1} />
      </TrialIdContext.Provider>
      <TrialIdContext.Provider value="t2">
        <Probe at={2} />
      </TrialIdContext.Provider>
    </Persistence>,
  );
  await waitFor(() => expect(kept).toHaveLength(3));
  const [values, same, other] = kept as [KeptValues, KeptValues, KeptValues];
  expect(same).toBe(values);
  expect(other).not.toBe(values);

  let heard = 0;
  const stop = values.subscribe('n', () => (heard += 1));
  other.set('n', 5);
  values.set('m', 5);
  expect(heard).toBe(0);
  values.set('n', 1);
  expect(values.read('n')).toBe(1);
  expect(heard).toBe(1);
  stop();
  values.set('n', 2);
  expect(heard).toBe(1);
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

it.each(['@labkit/undefined', '@labkit/escaped'])(
  'round-trips a value shaped like %s through both hooks',
  async (key) => {
    let kept: KeptValues | null = null;
    let set: (value: unknown) => void = () => {};
    let seen: unknown;
    function Probe() {
      kept = useKeptValues();
      [seen, set] = usePersistedState<unknown>('value', 1);
      return null;
    }
    render(
      <Persistence storageKey="value-codec" storage={createMemoryAdapter()}>
        <Probe />
      </Persistence>,
    );
    await waitFor(() => expect(kept).not.toBeNull());
    const values = kept as unknown as KeptValues;
    const tagged = { [key]: true };
    act(() => set(tagged));
    expect(values.read('value')).toEqual(tagged);
    expect(seen).toEqual(tagged);
    act(() => expect(values.update('value', () => undefined)).toBe(true));
    expect(seen).toBeUndefined();
    act(() => values.set('value', tagged));
    expect(seen).toEqual(tagged);
  },
);
