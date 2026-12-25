import { act, fireEvent, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { useContext } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { Instrument } from '../instrument/types';
import { Lab } from '../lab/Lab';
import { type LabContextValue, useLabContext } from '../lab/LabContext';
import { LabStoreContext } from '../state/context';
import type { LabStore } from '../state/store';
import { requireAt, requireValue } from '../testing/require';
import { useTrialClock } from './hooks';

const released = vi.hoisted(() => ({ count: 0 }));

vi.mock('@weasel-js/clock', async (original) => {
  const clock = await original<typeof import('@weasel-js/clock')>();
  return {
    ...clock,
    holdPosition: (...args: Parameters<typeof clock.holdPosition>) => {
      const hold = clock.holdPosition(...args);
      return {
        ...hold,
        release: () => {
          released.count++;
          hold.release();
        },
      };
    },
  };
});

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
  it("lets go of a trial's load hold when the trial closes", async () => {
    await renderSettled(<Lab instruments={[timed]} />, {
      wrapper: withIcons,
    });
    const trialId = requireAt(requireLab().trials, 0).id;
    act(() => requireLab().saveSnapshot(trialId, 'held'));
    act(() => requireLab().loadSnapshot(trialId, requireAt(requireLab().savedSnapshots, 0).id));
    act(() => requireLab().addTrial('Timed'));
    const before = released.count;
    act(() => requireLab().closeTrial(trialId));
    expect(requireLab().trials.map((t) => t.id)).not.toContain(trialId);
    expect(released.count).toBe(before + 1);
  });
});
