import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { TrialClockContext } from './contexts';
import { transportHoldOf } from './transportHold';
import { createTrialClock, type TrialClockHandle } from './trialClock';
import { useTransportControl } from './useTransportControl';

const within = (handle: TrialClockHandle) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <TrialClockContext.Provider value={handle}>{children}</TrialClockContext.Provider>;
  };

describe('useTransportControl', () => {
  it("plays at a speed another transport set since this one's render", () => {
    const handle = createTrialClock({ duration: 1000 });
    const wrapper = within(handle);
    const first = renderHook(() => useTransportControl(), { wrapper });
    const second = renderHook(() => useTransportControl(), { wrapper });
    const [a, b] = [first.result.current, second.result.current];
    act(() => {
      a?.setSpeed(2);
      b?.play();
    });
    expect(handle.clock.rate).toBe(2);
  });

  it('marks the clock worked by hand when the speed it already plays at is chosen', () => {
    const handle = createTrialClock({ duration: 1000 });
    const { result } = renderHook(() => useTransportControl(), { wrapper: within(handle) });
    act(() => result.current?.setSpeed(1));
    expect(transportHoldOf(handle.clock).get().touched).toBe(true);
  });

  it('marks the clock worked by hand when a pause cancels a ramp from rest', () => {
    const handle = createTrialClock({ duration: 1000 });
    const { result } = renderHook(() => useTransportControl(), { wrapper: within(handle) });
    act(() => handle.clock.ramp(1, 500));
    act(() => result.current?.pause());
    expect(handle.clock.ramping).toBe(false);
    expect(transportHoldOf(handle.clock).get().touched).toBe(true);
  });
});
