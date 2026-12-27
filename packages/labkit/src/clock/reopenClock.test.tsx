import { kit, mix as makeMix, type Transport } from '@msb235/blits';
import { act } from '@testing-library/react';
import type { ClockHandle } from '@weasel-js/clock';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { useContext } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from '../lab/Lab';
import { type LabContextValue, useLabContext } from '../lab/LabContext';
import { LabStoreContext } from '../state/context';
import type { LabStore } from '../state/store';
import { useTrialClockHandle, useTrialMix } from './hooks';
import { transportControl } from './transportControl';
import { transportHoldOf } from './transportHold';
import type { ClockCapability, ClockPosition } from './trialClock';

let lab: LabContextValue | null = null;
let store: LabStore | null = null;
let handle: ClockHandle | null = null;
let mixed: unknown = null;
let setN: (n: number) => void = () => {};

function Probe() {
  lab = useLabContext();
  store = useContext(LabStoreContext)?.store ?? null;
  handle = useTrialClockHandle();
  mixed = useTrialMix();
  return null;
}

const make = (declare: (n: number) => ClockCapability | null) =>
  defineInstrument({
    name: 'Reopened clock',
    config: f.schema({ n: f.number(0).range(0, 100).step(1) }),
    initialState: () => ({}),
    clock: (c) => declare(c.n),
    render: (ctx) => {
      setN = (n) => ctx.setConfig('n', n);
      return <Probe />;
    },
  });

/** Mounts a lab whose one trial declares `declare(n)`, its config's `n` starting at 0. */
const mount = (declare: (n: number) => ClockCapability | null) =>
  renderSettled(<Lab title="T" instruments={[make(declare)]} />, { wrapper: withIcons });

const config = (n: number) =>
  act(async () => {
    setN(n);
  });

const trialId = () => lab?.trials[0]?.id as string;
const stored = () => store?.getState().trials[0]?.clock;
const clockOf = () => {
  if (!handle) throw new Error('the trial made no clock');
  return handle.clock;
};

/** Replaces the trial with a clone of it that reopens from `at`. */
async function reopenAt(at: ClockPosition): Promise<void> {
  const first = trialId();
  await act(async () => {
    store?.getState().updateTrialClock(first, at);
    lab?.cloneTrial(first);
  });
  await act(async () => {
    lab?.closeTrial(first);
  });
}

const emptyMix = () => vi.fn((transport: Transport) => makeMix(kit({}), { transport }));

describe('a trial clock reopened for a change of what it opens with', () => {
  it('takes up a mix declared after it opened without one', async () => {
    const mix = emptyMix();
    await mount((n) => ({ duration: 1000, ...(n > 0 ? { mix } : {}) }));
    expect(mixed).toBeNull();
    await config(1);
    expect(mixed).not.toBeNull();
  });

  it('opens again for a new `keep`, where it stood', async () => {
    const mix = emptyMix();
    await mount((n) => ({ duration: 10_000, mix, keep: n > 0 ? 5000 : 1000 }));
    act(() => clockOf().seek(1500));
    const was = handle;
    await config(1);
    expect(handle).not.toBe(was);
    expect(clockOf().elapsed).toBe(1500);
    expect(mix).toHaveBeenCalledTimes(2);
  });
});

describe('a trial clock redeclared from config', () => {
  it('resets to the rate its current declaration opens at', async () => {
    await mount((n) => ({ duration: 600_000, rate: n > 0 ? 0 : 1, speed: 1 }));
    const was = handle;
    await config(1);
    expect(handle).toBe(was);
    expect(clockOf().rate).toBe(1);
    act(() => handle?.reset());
    expect(clockOf().rate).toBe(0);
  });
});

describe('a trial clock reopened from a stored position', () => {
  it('opens fresh and usable from a position its declaration refuses', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await mount(() => ({ duration: 1000 }));
    await reopenAt({ rate: 0 } as unknown as ClockPosition);
    expect(clockOf().elapsed).toBe(0);
    act(() => clockOf().seek(500));
    expect(clockOf().elapsed).toBe(500);
    warn.mockRestore();
  });
});

describe('a trial clock holding a stored position its span cannot reach', () => {
  it('lets a later span move it once it has come back to the position', async () => {
    await mount((n) => ({ duration: n > 0 ? n * 1000 : 1000 }));
    await reopenAt({ elapsed: 3000, rate: 0 });
    expect(clockOf().elapsed).toBe(1000);
    await config(6);
    expect(clockOf().elapsed).toBe(3000);
    await config(12);
    expect(clockOf().elapsed).toBe(3000);
    act(() => {
      clockOf().duration = 24_000;
    });
    expect(clockOf().elapsed).toBe(6000);
  });
});

describe('a trial clock waiting for a stored position', () => {
  it('keeps the position in its record until it gets there or is moved', async () => {
    await mount((n) => ({ duration: n > 0 ? n * 1000 : 1000 }));
    await reopenAt({ elapsed: 2500, rate: 0 });
    expect(clockOf().elapsed).toBe(1000);
    await config(2);
    expect(clockOf().elapsed).toBe(2000);
    expect(stored()).toMatchObject({ elapsed: 2500 });
    act(() => clockOf().seek(500));
    expect(stored()).toMatchObject({ elapsed: 500 });
  });
});

describe('a snapshot of a trial whose clock waits for a stored position', () => {
  it('holds that position', async () => {
    await mount(() => ({ duration: 1000 }));
    await reopenAt({ elapsed: 2500, rate: 0 });
    await act(async () => lab?.saveSnapshot(trialId(), 'waiting'));
    expect(store?.getState().savedSnapshots[0]?.clock).toMatchObject({ elapsed: 2500 });
    expect(stored()).toMatchObject({ elapsed: 2500 });
  });
});

describe('a trial clock that cannot seek, waiting for a stored position', () => {
  it('keeps the position in its record until its duration grows to it', async () => {
    await mount((n) => ({ duration: n > 0 ? n * 1000 : 1000, seekable: false }));
    await reopenAt({ elapsed: 2500, rate: 0 });
    expect(clockOf().elapsed).toBe(1000);
    await config(2);
    expect(clockOf().elapsed).toBe(2000);
    expect(stored()).toMatchObject({ elapsed: 2500 });
    await config(3);
    expect(clockOf().elapsed).toBe(2500);
    expect(stored()).toMatchObject({ elapsed: 2500, measured: 3000 });
  });
});

describe('a trial clock reopened while it waits for a stored position', () => {
  it('waits for the position on the clock that replaces it', async () => {
    await mount((n) => ({
      duration: n === 3 ? 3000 : 1000,
      ...(n > 0 ? { speeds: [1, 2] } : {}),
    }));
    await reopenAt({ elapsed: 2500, rate: 0 });
    expect(clockOf().elapsed).toBe(1000);
    const was = handle;
    await config(1);
    expect(handle).not.toBe(was);
    expect(clockOf().elapsed).toBe(1000);
    await config(3);
    expect(clockOf().elapsed).toBe(2500);
  });
});

describe('a trial clock replaced while it waits for a stored position', () => {
  it('goes by the span the position was recorded on, not one written since', async () => {
    await mount((n) => ({
      duration: n > 1 ? 1000 : 500,
      loop: 2,
      ...(n > 0 ? { speeds: [1, 2] } : {}),
    }));
    await reopenAt({ elapsed: 1750, rate: 0, measured: 1000, pass: 1, shownOrigin: 0 });
    act(() => {
      clockOf().duration = 600;
    });
    await config(1);
    expect(clockOf().duration).toBe(600);
    await config(2);
    expect(clockOf().elapsed).toBe(1750);
  });

  it('stays paused where the position held a ramp', async () => {
    await mount((n) => (n > 0 ? { duration: 1000, step: 50 } : { duration: 500, step: 100 }));
    await reopenAt({ elapsed: 800, rate: 1, measured: 1000, pass: 0, ramp: { to: 2, left: 500 } });
    expect(clockOf().elapsed).toBe(500);
    await config(1);
    expect([clockOf().elapsed, clockOf().rate, clockOf().ramping]).toEqual([800, 0, false]);
  });
});

describe('a trial clock reopened on another span than it was recorded on', () => {
  it('opens in the pass and at the time shown in it that the record stood at', async () => {
    await mount(() => ({ duration: 600, loop: 3 }));
    await reopenAt({ elapsed: 1500, rate: 0, measured: 1000, pass: 1, shownOrigin: 0 });
    expect([clockOf().elapsed, clockOf().pass]).toEqual([1100, 1]);
    expect(stored()).toMatchObject({ elapsed: 1100, measured: 600 });
  });

  it('goes to the shown time it waits for when it is replaced on a span that reaches it', async () => {
    await mount((n) =>
      n > 0 ? { duration: 3000, origin: 1000, step: 50 } : { duration: 1000, step: 100 },
    );
    await reopenAt({ elapsed: 2500, rate: 0, measured: 3000, pass: 0, shownOrigin: 0 });
    expect(clockOf().elapsed).toBe(1000);
    await config(1);
    expect(clockOf().elapsed).toBe(1500);
    expect(stored()).toMatchObject({ elapsed: 1500 });
  });
});

describe('a trial clock reopened with a new span', () => {
  it('stays in its pass, as a redeclared span keeps it', async () => {
    await mount((n) => ({
      duration: n > 0 ? 2000 : 1000,
      loop: 3,
      ...(n > 0 ? { speeds: [1, 2] } : {}),
    }));
    act(() => clockOf().seek(1500));
    expect(clockOf().pass).toBe(1);
    const was = handle;
    await config(1);
    expect(handle).not.toBe(was);
    expect(clockOf().elapsed).toBe(2500);
    expect(clockOf().pass).toBe(1);
  });

  it('keeps its elapsed on a clock that cannot seek, as a redeclared span keeps it', async () => {
    await mount((n) => ({
      duration: n > 0 ? 2000 : 1000,
      loop: true,
      seekable: false,
      step: n > 0 ? 50 : 100,
    }));
    const was = handle;
    act(() => was?.runTo(1500));
    await config(1);
    expect(handle).not.toBe(was);
    expect([clockOf().elapsed, clockOf().pass]).toEqual([1500, 0]);
  });

  it.each([
    ['keeps its elapsed when one that cannot seek is replaced by one that can', false, 1500],
    ['stays in its pass when one that can seek is replaced by one that cannot', true, 2500],
  ])('%s', async (_name, seekable, elapsed) => {
    await mount((n) => ({
      duration: n > 0 ? 2000 : 1000,
      loop: 3,
      seekable: n > 0 ? !seekable : seekable,
      step: 100,
    }));
    act(() => (seekable ? clockOf().seek(1500) : handle?.runTo(1500)));
    await config(1);
    expect(clockOf().seekable).toBe(!seekable);
    expect(clockOf().elapsed).toBe(elapsed);
  });

  it('keeps a loop the transport set when the declaration keeps its own', async () => {
    await mount((n) => ({ duration: 1000, ...(n > 0 ? { speeds: [1, 2] } : {}) }));
    act(() => {
      clockOf().loop = true;
      clockOf().seek(2500);
    });
    await config(1);
    expect(clockOf().loop).toBe(true);
    expect(clockOf().elapsed).toBe(2500);
  });
});

describe('a paused trial clock reopened from config', () => {
  it('plays at the speed and in the direction its transport chose', async () => {
    await mount((n) => ({ duration: 10_000, speeds: n > 0 ? [1, 2, 4] : [1, 2] }));
    act(() => clockOf().seek(5000));
    const control = transportControl(
      clockOf(),
      transportHoldOf(clockOf()).get(),
      transportHoldOf(clockOf()).set,
    );
    act(() => {
      control.setSpeed(2);
      control.setBackward(true);
    });
    await config(1);
    const hold = transportHoldOf(clockOf());
    act(() => transportControl(clockOf(), hold.get(), hold.set).play());
    expect(clockOf().rate).toBe(-2);
  });
});

describe('a trial clock reopened as one that cannot run backward', () => {
  it('keeps its place and its rate, and drops a ramp to a backward one', async () => {
    await mount((n) => ({ duration: 600_000, start: 5000, rate: 1, seekable: n === 0 }));
    act(() => clockOf().ramp(-1, 600_000));
    await config(1);
    expect(clockOf().seekable).toBe(false);
    expect(clockOf().elapsed).toBeGreaterThanOrEqual(5000);
    expect(clockOf().rate).toBeGreaterThan(0);
    expect(clockOf().ramping).toBe(false);
  });
});

describe('a trial clock reopened and redeclared in one config change', () => {
  it('leaves the outgoing clock alone, which may refuse the new declaration', async () => {
    await mount((n) => (n > 0 ? { start: 0 } : { duration: 1000, start: 'end' }));
    await config(1);
    expect(clockOf().duration).toBe(Number.POSITIVE_INFINITY);
  });

  it("records the replacement's position, not the outgoing clock's", async () => {
    await mount((n) => ({
      duration: 10_000,
      origin: n > 0 ? 100 : 0,
      ...(n > 0 ? { speeds: [1, 2] } : {}),
    }));
    act(() => clockOf().seek(500));
    const was = handle;
    await config(1);
    expect(handle).not.toBe(was);
    expect(stored()).toMatchObject({ elapsed: clockOf().elapsed });
    expect(clockOf().origin + clockOf().elapsed).toBe(500);
  });
});

describe('a trial clock turned off and on again', () => {
  it('records the fresh clock, so a reload does not bring back the old one', async () => {
    await mount((n) => (n === 1 ? null : { duration: 4000 }));
    act(() => clockOf().seek(1500));
    expect(stored()).toMatchObject({ elapsed: 1500 });
    await config(1);
    await config(2);
    expect(clockOf().elapsed).toBe(0);
    expect(stored()).toMatchObject({ elapsed: 0 });
  });
});
