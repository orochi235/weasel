import { kit, mix as makeMix, type Transport } from '@msb235/blits';
import { act, renderHook } from '@testing-library/react';
import type { RecordCache } from '@weasel-js/storage';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { valueRecord } from '../state/labRecords';
import type { ClockCapability } from './trialClock';
import { useLabClocks } from './useLabClocks';

function memoryRecords(): RecordCache & { values: Map<string, unknown> } {
  const values = new Map<string, unknown>();
  return {
    values,
    get: (name: string) => values.get(name),
    set: (name: string, value: unknown) => void values.set(name, value),
  } as unknown as RecordCache & { values: Map<string, unknown> };
}

describe('useLabClocks', () => {
  it("records the lab clock's position against the declaration it opened from", () => {
    const records = memoryRecords();
    const { result, rerender } = renderHook(
      ({ spec }: { spec: ClockCapability }) => useLabClocks(spec, records),
      { initialProps: { spec: { duration: 1000 } } },
    );
    rerender({ spec: { duration: 2000 } });
    act(() => result.current.shared?.clock.seek(500));
    const [position] = [...records.values.values()];
    expect(position).toEqual({ elapsed: 500, rate: 0, measured: 1000, pass: 0, shownOrigin: 0 });
  });

  it('comes back where its record stood once a shorter span grows to reach it', () => {
    const records = memoryRecords();
    records.values.set(valueRecord(null, 'lk-lab-clock'), { elapsed: 6000, rate: 0 });
    const { result } = renderHook(() => useLabClocks({ duration: 1000 }, records));
    const clock = result.current.shared?.clock;
    if (!clock) throw new Error('the lab made no clock');
    expect(clock.elapsed).toBe(1000);
    act(() => {
      clock.duration = 10_000;
    });
    expect(clock.elapsed).toBe(6000);
  });

  it('opens at the shown time its record stood at on another origin, and records that', () => {
    const records = memoryRecords();
    const key = valueRecord(null, 'lk-lab-clock');
    records.values.set(key, {
      elapsed: 2500,
      rate: 0,
      measured: 3000,
      pass: 0,
      shownOrigin: 0,
    });
    const spec = { duration: 2000, origin: 1000 };
    const { result } = renderHook(() => useLabClocks(spec, records));
    expect(result.current.shared?.clock.elapsed).toBe(1500);
    expect(records.values.get(key)).toMatchObject({ elapsed: 1500, shownOrigin: 1000 });
  });

  it('lets the span move the clock once it has come back to its record', () => {
    const records = memoryRecords();
    records.values.set(valueRecord(null, 'lk-lab-clock'), { elapsed: 3000, rate: 0 });
    const { result } = renderHook(() => useLabClocks({ duration: 1000 }, records));
    const clock = result.current.shared?.clock;
    if (!clock) throw new Error('the lab made no clock');
    act(() => {
      clock.duration = 6000;
    });
    expect(clock.elapsed).toBe(3000);
    act(() => {
      clock.duration = 12_000;
    });
    expect(clock.elapsed).toBe(6000);
  });

  it('keeps its record of a position it waits for while a longer span still falls short', () => {
    const records = memoryRecords();
    const key = valueRecord(null, 'lk-lab-clock');
    records.values.set(key, { elapsed: 3000, rate: 0 });
    const { result } = renderHook(() => useLabClocks({ duration: 1000 }, records));
    const clock = result.current.shared?.clock;
    if (!clock) throw new Error('the lab made no clock');
    act(() => {
      clock.duration = 2000;
    });
    expect(records.values.get(key)).toEqual({ elapsed: 3000, rate: 0 });
    act(() => clock.seek(500));
    expect(records.values.get(key)).toMatchObject({ elapsed: 500 });
  });

  it('keeps its record of a position a clock that cannot seek waits for', () => {
    const records = memoryRecords();
    const key = valueRecord(null, 'lk-lab-clock');
    records.values.set(key, { elapsed: 2500, rate: 0 });
    const { result } = renderHook(() => useLabClocks({ duration: 1000, seekable: false }, records));
    const clock = result.current.shared?.clock;
    if (!clock) throw new Error('the lab made no clock');
    act(() => {
      clock.duration = 2000;
    });
    expect(clock.elapsed).toBe(2000);
    expect(records.values.get(key)).toEqual({ elapsed: 2500, rate: 0 });
    act(() => {
      clock.duration = 3000;
    });
    expect(clock.elapsed).toBe(2500);
    expect(records.values.get(key)).toMatchObject({ elapsed: 2500, measured: 3000 });
  });

  it('opens fresh from a stored position its declaration refuses', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const records = memoryRecords();
    records.values.set(valueRecord(null, 'lk-lab-clock'), { elapsed: 500, rate: -1 });
    const { result } = renderHook(() => useLabClocks({ duration: 1000, seekable: false }, records));
    expect(result.current.shared?.clock.elapsed).toBe(0);
    expect(result.current.shared?.clock.rate).toBe(0);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it('stays usable after a stored position it refuses for a missing elapsed', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const records = memoryRecords();
    records.values.set(valueRecord(null, 'lk-lab-clock'), { rate: 0 });
    const { result } = renderHook(() => useLabClocks({ duration: 1000 }, records));
    const clock = result.current.shared?.clock;
    expect(clock?.elapsed).toBe(0);
    expect(records.values.get(valueRecord(null, 'lk-lab-clock'))).toMatchObject({ elapsed: 0 });
    act(() => clock?.seek(500));
    expect(clock?.elapsed).toBe(500);
    warn.mockRestore();
  });

  it('calls its mix factory once under StrictMode', () => {
    const mix = vi.fn((transport: Transport) => makeMix(kit({}), { transport }));
    renderHook(() => useLabClocks({ duration: 1000, mix }, memoryRecords()), {
      wrapper: StrictMode,
    });
    expect(mix).toHaveBeenCalledTimes(1);
  });

  /** A lab clock played for a second and a half from its first notification. */
  function played(ramp: boolean) {
    const records = memoryRecords();
    const { result, unmount } = renderHook(() => useLabClocks({ duration: 10_000 }, records));
    const clock = result.current.shared?.clock;
    if (!clock) throw new Error('the lab made no clock');
    act(() => {
      clock.rate = 1;
      // A whole number, so 1500 ms past it is exactly 1500 ms.
      const from = Math.ceil(performance.now());
      clock.sync(from);
      if (ramp) clock.ramp(-1, 3000);
      clock.sync(from + 1500);
    });
    const stored = () => records.values.get(valueRecord(null, 'lk-lab-clock'));
    return { clock, stored, unmount };
  }

  it('records where a playing clock stands as the lab unmounts', () => {
    const { clock, stored, unmount } = played(false);
    unmount();
    expect(clock.elapsed).toBe(1500);
    expect(stored()).toMatchObject({ elapsed: 1500, rate: 1 });
  });

  it('records a clock whose ramp is passing through 0 as the page goes', () => {
    const { clock, stored } = played(true);
    expect([clock.rate, clock.ramping]).toEqual([0, true]);
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(stored()).toMatchObject({ elapsed: clock.elapsed, ramp: { to: -1, left: 1500 } });
    expect(clock.elapsed).toBeGreaterThan(0);
  });

  it('records where a playing clock stands as the page goes', () => {
    const records = memoryRecords();
    const { result } = renderHook(() => useLabClocks({ duration: 10_000 }, records));
    const clock = result.current.shared?.clock;
    if (!clock) throw new Error('the lab made no clock');
    act(() => {
      clock.rate = 1;
      clock.sync(100);
      clock.sync(2100);
    });
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(records.values.get(valueRecord(null, 'lk-lab-clock'))).toEqual({
      elapsed: clock.elapsed,
      rate: 1,
      measured: 10_000,
      pass: 0,
      shownOrigin: 0,
    });
    expect(clock.elapsed).toBeGreaterThan(0);
  });
});
