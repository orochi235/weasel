import { act, fireEvent, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { useContext } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import type { Instrument } from '../instrument/types';
import { Lab } from '../lab/Lab';
import { type LabContextValue, useLabContext } from '../lab/LabContext';
import { LabStoreContext } from '../state/context';
import type { LabStore } from '../state/store';
import { requireAt, requireValue } from '../testing/require';
import { useTrialClock } from './hooks';

let lab: LabContextValue | null = null;
let store: LabStore | null = null;

function Probe() {
  lab = useLabContext();
  store = useContext(LabStoreContext)?.store ?? null;
  return null;
}

function requireLab(): LabContextValue {
  return requireValue(lab, 'the lab');
}

function Readout() {
  const clock = useTrialClock();
  return <output aria-label="clock">{clock ? String(clock.elapsed) : 'none'}</output>;
}

const timed: Instrument = {
  name: 'Timed',
  initialState: () => ({}),
  clock: { duration: 3000, start: 700 },
  render: (ctx) => (
    <>
      <Readout />
      <Probe />
      <button type="button" onClick={() => ctx.trial.clock?.seek(1200)}>
        seek
      </button>
      <button type="button" onClick={() => ctx.trial.clock?.seek(0)}>
        home
      </button>
    </>
  ),
};

const looped: Instrument = {
  ...timed,
  name: 'Looped',
  clock: { duration: 1000, loop: 3 },
  render: (ctx) => (
    <>
      <Readout />
      <Probe />
      <button type="button" onClick={() => ctx.trial.clock?.seek(2500)}>
        seek
      </button>
      <button type="button" onClick={() => ctx.trial.clock?.seek(0)}>
        home
      </button>
    </>
  ),
};

const setRate = (clock: { rate: number } | null | undefined, rate: number): void => {
  if (clock) clock.rate = rate;
};

const shown = () => screen.getByRole('status', { name: 'clock' }).textContent;

describe('a trial clock in a snapshot', () => {
  it('comes back where it stood when the snapshot is loaded', async () => {
    await renderSettled(<Lab instruments={[timed]} />, {
      wrapper: withIcons,
    });
    fireEvent.click(screen.getByRole('button', { name: 'seek' }));
    expect(shown()).toBe('1200');
    const trialId = requireAt(requireLab().trials, 0).id;
    act(() => requireLab().saveSnapshot(trialId, 'held'));
    fireEvent.click(screen.getByRole('button', { name: 'home' }));
    expect(shown()).toBe('0');
    const saved = requireAt(requireLab().savedSnapshots, 0);
    act(() => requireLab().loadSnapshot(trialId, saved.id));
    expect(shown()).toBe('1200');
  });
  it('comes back where it rested when saved before it ever moved', async () => {
    await renderSettled(<Lab instruments={[timed]} />, {
      wrapper: withIcons,
    });
    expect(shown()).toBe('700');
    const trialId = requireAt(requireLab().trials, 0).id;
    act(() => requireLab().saveSnapshot(trialId, 'rest'));
    fireEvent.click(screen.getByRole('button', { name: 'seek' }));
    expect(shown()).toBe('1200');
    act(() => requireLab().loadSnapshot(trialId, requireAt(requireLab().savedSnapshots, 0).id));
    expect(shown()).toBe('700');
  });
  it('comes back in the pass it stood in, for a clock of several passes', async () => {
    await renderSettled(<Lab instruments={[looped]} />, {
      wrapper: withIcons,
    });
    fireEvent.click(screen.getByRole('button', { name: 'seek' }));
    const trialId = requireAt(requireLab().trials, 0).id;
    act(() => requireLab().saveSnapshot(trialId, 'third pass'));
    fireEvent.click(screen.getByRole('button', { name: 'home' }));
    expect(shown()).toBe('0');
    act(() => requireLab().loadSnapshot(trialId, requireAt(requireLab().savedSnapshots, 0).id));
    expect(shown()).toBe('2500');
  });
  it('goes back to where its declaration opens when the snapshot was saved with no clock', async () => {
    await renderSettled(<Lab instruments={[timed]} />, {
      wrapper: withIcons,
    });
    const trialId = requireAt(requireLab().trials, 0).id;
    const labStore = requireValue(store, 'the store');
    // Saved through the store, which records no clock for a trial whose record holds none.
    act(() => labStore.getState().saveSnapshot(trialId, 'clockless'));
    expect(requireAt(requireLab().savedSnapshots, 0).clock).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: 'seek' }));
    expect(shown()).toBe('1200');
    act(() => requireLab().loadSnapshot(trialId, requireAt(requireLab().savedSnapshots, 0).id));
    expect(shown()).toBe('700');
    expect(labStore.getState().trials[0]?.clock?.elapsed ?? 700).toBe(700);
  });
  it('comes back where it stood for a clock that cannot seek', async () => {
    vi.useFakeTimers();
    try {
      const stepped: Instrument = {
        ...timed,
        name: 'Stepped',
        clock: { duration: 3000, seekable: false, step: 100 },
        render: (ctx) => (
          <>
            <Readout />
            <Probe />
            <button type="button" onClick={() => setRate(ctx.trial.clock, 1)}>
              play
            </button>
            <button type="button" onClick={() => setRate(ctx.trial.clock, 0)}>
              pause
            </button>
          </>
        ),
      };
      await renderSettled(<Lab instruments={[stepped]} />, { wrapper: withIcons });
      const run = async (ms: number) => {
        fireEvent.click(screen.getByRole('button', { name: 'play' }));
        await act(async () => vi.advanceTimersByTime(ms));
        fireEvent.click(screen.getByRole('button', { name: 'pause' }));
      };
      await run(500);
      const saved = shown();
      const trialId = requireAt(requireLab().trials, 0).id;
      act(() => requireLab().saveSnapshot(trialId, 'early'));
      await run(1000);
      expect(shown()).not.toBe(saved);
      act(() => requireLab().loadSnapshot(trialId, requireAt(requireLab().savedSnapshots, 0).id));
      expect(shown()).toBe(saved);
    } finally {
      vi.useRealTimers();
    }
  });

  it('comes back where it stood when the load changes how the clock opens', async () => {
    const stepping = defineInstrument({
      name: 'Stepping',
      config: f.schema({ step: f.number(100) }),
      initialState: () => ({}),
      clock: (config) => ({ duration: 3000, step: (config as { step: number }).step }),
      render: (ctx) => (
        <>
          <Readout />
          <Probe />
          <button type="button" onClick={() => ctx.trial.clock?.seek(1200)}>
            seek
          </button>
          <button type="button" onClick={() => ctx.trial.clock?.seek(0)}>
            home
          </button>
          <button type="button" onClick={() => ctx.setConfig('step', 50)}>
            finer
          </button>
        </>
      ),
    }) as unknown as Instrument;
    await renderSettled(<Lab instruments={[stepping]} />, { wrapper: withIcons });
    fireEvent.click(screen.getByRole('button', { name: 'seek' }));
    const trialId = requireAt(requireLab().trials, 0).id;
    act(() => requireLab().saveSnapshot(trialId, 'coarse'));
    fireEvent.click(screen.getByRole('button', { name: 'finer' }));
    fireEvent.click(screen.getByRole('button', { name: 'home' }));
    expect(shown()).toBe('0');
    act(() => requireLab().loadSnapshot(trialId, requireAt(requireLab().savedSnapshots, 0).id));
    expect(shown()).toBe('1200');
  });

  it('leaves no position behind when the snapshot had no clock', async () => {
    const switched = defineInstrument({
      name: 'Switched',
      config: f.schema({ on: f.boolean(false) }),
      initialState: () => ({}),
      clock: (config) => ((config as { on: boolean }).on ? { duration: 3000 } : null),
      render: (ctx) => (
        <>
          <Readout />
          <Probe />
          <button type="button" onClick={() => ctx.setConfig('on', true)}>
            on
          </button>
          <button type="button" onClick={() => ctx.trial.clock?.seek(1200)}>
            seek
          </button>
        </>
      ),
    }) as unknown as Instrument;
    await renderSettled(<Lab instruments={[switched]} />, { wrapper: withIcons });
    const trialId = requireAt(requireLab().trials, 0).id;
    act(() => requireLab().saveSnapshot(trialId, 'off'));
    fireEvent.click(screen.getByRole('button', { name: 'on' }));
    fireEvent.click(screen.getByRole('button', { name: 'seek' }));
    expect(shown()).toBe('1200');
    act(() => requireLab().loadSnapshot(trialId, requireAt(requireLab().savedSnapshots, 0).id));
    expect(shown()).toBe('none');
    expect(requireAt(requireLab().trials, 0).clock).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: 'on' }));
    expect(shown()).toBe('0');
  });

  it('records no override for a duration an auto setting declares', async () => {
    // Stored 1000, resolved 3000: the clock runs 3000, as the trial declares it.
    const auto = defineInstrument({
      name: 'AutoTimed',
      config: f.schema({
        ms: f
          .number(1000)
          .auto(() => 3000)
          .initial(AUTO),
      }),
      initialState: () => ({}),
      clock: (config) => ({ duration: (config as { ms?: number }).ms ?? 1000 }),
      render: () => (
        <>
          <Readout />
          <Probe />
        </>
      ),
    }) as unknown as Instrument;
    await renderSettled(<Lab instruments={[auto]} />, { wrapper: withIcons });
    const trialId = requireAt(requireLab().trials, 0).id;
    act(() => requireLab().saveSnapshot(trialId, 'auto'));
    const saved = requireAt(requireLab().savedSnapshots, 0);
    expect(saved.clock).toBeDefined();
    expect(saved.clock).not.toHaveProperty('duration');
  });
});
