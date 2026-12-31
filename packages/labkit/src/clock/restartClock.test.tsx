/** Where a mounted trial's clock stands after a snapshot load or a Reset, by the store's actions as by the lab's. */
import { act } from '@testing-library/react';
import type { ClockHandle } from '@weasel-js/clock';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { useContext } from 'react';
import { describe, expect, it } from 'vitest';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from '../lab/Lab';
import { type LabContextValue, useLabContext } from '../lab/LabContext';
import { LabStoreContext } from '../state/context';
import type { LabStore } from '../state/store';
import { requireAt, requireValue } from '../testing/require';
import { useTrialClockHandle } from './hooks';
import { transportHoldOf } from './transportHold';
import type { ClockCapability } from './trialClock';

/** Mounts a lab whose one trial declares `declare(n)`, its config's `n` opening at 0. */
async function mount(declare: (n: number) => ClockCapability | null) {
  let lab: LabContextValue | null = null;
  let store: LabStore | null = null;
  let handle: ClockHandle | null = null;
  let setN: (n: number) => void = () => {};
  function Probe() {
    lab = useLabContext();
    store = useContext(LabStoreContext)?.store ?? null;
    handle = useTrialClockHandle();
    return null;
  }
  const instrument = defineInstrument({
    name: 'Restarted',
    config: f.schema({ n: f.number(0).range(0, 100).step(1) }),
    initialState: () => ({}),
    clock: (c) => declare(c.n),
    render: (ctx) => {
      setN = (n) => ctx.setConfig('n', n);
      return <Probe />;
    },
  });
  const view = await renderSettled(<Lab title="T" instruments={[instrument]} />, {
    wrapper: withIcons,
  });
  const labNow = () => requireValue(lab as LabContextValue | null, 'the lab');
  const id = requireAt(labNow().trials, 0).id;
  return {
    unmount: () => view.unmount(),
    stored: () => requireValue(store as LabStore | null, 'the store').getState().trials[0]?.clock,
    handle: () => handle as ClockHandle | null,
    clock: () => requireValue(handle as ClockHandle | null, 'the clock').clock,
    config: (n: number) => act(async () => setN(n)),
    save: () => act(async () => labNow().saveSnapshot(id, 'saved')),
    load: () =>
      act(async () => {
        const state = requireValue(store as LabStore | null, 'the store').getState();
        state.loadSnapshot(requireAt(state.savedSnapshots, 0).id, id);
      }),
    /** Drops the trial's stored position, to see it written again. */
    forget: () =>
      requireValue(store as LabStore | null, 'the store').setState((s) => ({
        trials: s.trials.map(({ clock: _clock, ...trial }) => trial),
      })),
    reset: () => act(async () => labNow().resetTrial(id)),
  };
}

describe('a snapshot loaded through the store', () => {
  it('moves the mounted clock to where it was saved', async () => {
    const t = await mount(() => ({ duration: 3000 }));
    act(() => t.clock().seek(500));
    await t.save();
    act(() => t.clock().seek(2000));
    await t.load();
    expect(t.clock().elapsed).toBe(500);
  });

  it('is where the next clock opens when the loaded config declares none yet', async () => {
    let ready = true;
    const t = await mount(() => (ready ? { duration: 3000 } : null));
    act(() => t.clock().seek(500));
    await t.save();
    act(() => t.clock().seek(2000));
    ready = false;
    await t.load();
    expect(t.handle()).toBeNull();
    ready = true;
    await t.config(1);
    expect(t.clock().elapsed).toBe(500);
  });
});

/** Plays `clock` on by `ms`, ahead of the lab's own frames. From a whole time, so the two syncs are exactly `ms` apart. */
const play = (clock: ClockHandle['clock'], ms: number) =>
  act(() => {
    clock.rate = 1;
    const from = Math.ceil(performance.now()) + 60_000;
    clock.sync(from);
    clock.sync(from + ms);
  });

describe('a playing trial clock', () => {
  it('is recorded where it stands as its lab unmounts', async () => {
    const t = await mount(() => ({ duration: 600_000 }));
    const clock = t.clock();
    play(clock, 5000);
    t.unmount();
    expect(clock.elapsed).toBeGreaterThanOrEqual(5000);
    expect(t.stored()?.elapsed).toBe(clock.elapsed);
  });

  it('is recorded as the page goes while a ramp passes through 0', async () => {
    const t = await mount(() => ({ duration: 600_000 }));
    const clock = t.clock();
    act(() => clock.ramp(1, 600_000));
    expect(clock.rate).toBe(0);
    act(() => t.forget());
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(t.stored()).toMatchObject({ elapsed: clock.elapsed, ramp: { to: 1 } });
  });

  it('leaves the record of a snapshot loaded over it as loaded', async () => {
    const t = await mount(() => ({ duration: 600_000 }));
    act(() => t.clock().seek(500));
    await t.save();
    play(t.clock(), 5000);
    await t.load();
    expect(t.clock().elapsed).toBe(500);
    expect(t.stored()).toMatchObject({ elapsed: 500, rate: 0 });
  });
});

describe('a Reset', () => {
  it('opens the clock where the reset config says, with an opening option changed too', async () => {
    const t = await mount((n) => ({ duration: 3000, start: n > 0 ? 500 : 0 }));
    await t.config(1);
    act(() => {
      t.clock().seek(1500);
      transportHoldOf(t.clock()).set({ speed: 2, backward: false }, true);
    });
    await t.reset();
    expect(t.clock().elapsed).toBe(0);
    expect(transportHoldOf(t.clock()).get().speed).toBe(2);
  });

  it('opens the same clock at the end of the run the reset config declares', async () => {
    const t = await mount((n) => ({ duration: n > 0 ? 1000 : 3000, start: 'end' }));
    await t.config(1);
    const was = t.handle();
    act(() => t.clock().seek(200));
    await t.reset();
    expect(t.handle()).toBe(was);
    expect(t.clock().elapsed).toBe(3000);
  });
});
