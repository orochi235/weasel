import { renderHook } from '@testing-library/react';
import { type ClockHandle, type ClockRegistry, createClockRegistry } from '@weasel-js/clock';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { ClockRegistryContext, NO_CLOCK, PENDING_CLOCK, TrialClockContext } from './contexts';
import { useTrialClockHandle } from './hooks';
import { createTrialClock } from './trialClock';

type Around = ClockHandle | typeof PENDING_CLOCK | typeof NO_CLOCK | null;

/** A registry holding trial `a`'s clock, which counts its listeners. */
function counted(): { registry: ClockRegistry; a: ClockHandle; listeners: () => number } {
  const inner = createClockRegistry();
  const a = createTrialClock({ duration: 1000 });
  inner.register('a', a);
  let listeners = 0;
  const registry: ClockRegistry = {
    ...inner,
    subscribe(listener) {
      const off = inner.subscribe(listener);
      listeners += 1;
      return () => {
        listeners -= 1;
        off();
      };
    },
  };
  return { registry, a, listeners: () => listeners };
}

const within = (registry: ClockRegistry, trial: Around) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <ClockRegistryContext.Provider value={registry}>
        <TrialClockContext.Provider value={trial}>{children}</TrialClockContext.Provider>
      </ClockRegistryContext.Provider>
    );
  };

describe('useTrialClockHandle listening to the lab’s clocks', () => {
  const own = createTrialClock({ duration: 1000 });
  it.each<[string, string | null | undefined, Around, number]>([
    ['a trialId of null', null, null, 0],
    ['a trial with a clock of its own', undefined, own, 0],
    ['a trial whose clock is pending', undefined, PENDING_CLOCK, 0],
    ['a trial with no clock', undefined, NO_CLOCK, 0],
    ['a named trial', 'a', own, 1],
    ['a reader outside every trial', undefined, null, 1],
  ])('listens only where the lab answers: %s', (_, trialId, trial, count) => {
    const { registry, listeners } = counted();
    renderHook(() => useTrialClockHandle(trialId), { wrapper: within(registry, trial) });
    expect(listeners()).toBe(count);
  });

  it('finds and follows a trial named after it named none', () => {
    const { registry, a, listeners } = counted();
    const { result, rerender } = renderHook(
      ({ id }: { id: string | null }) => useTrialClockHandle(id),
      { wrapper: within(registry, own), initialProps: { id: null as string | null } },
    );
    expect(result.current).toBeNull();
    rerender({ id: 'a' });
    expect(result.current).toBe(a);
    expect(listeners()).toBe(1);
  });
});
