import { kit, mix, sum } from '@msb235/blits';
import { shownInPass } from '@weasel-js/clock';
import { describe, expect, it } from 'vitest';
import { playedOut, type TransportControl, transportControl } from './transportControl';
import { transportHoldOf } from './transportHold';
import { createTrialClock } from './trialClock';

const held = { speed: 1, backward: false };

describe('transportControl over a clock with an origin', () => {
  const { clock } = createTrialClock({
    duration: 3000,
    origin: -1000,
    seekable: true,
  });
  const control = () => transportControl(clock, held, () => {});

  it('reads the playhead as shown time', () => {
    expect(control().start).toBe(-1000);
    expect(control().playhead).toBe(-1000);
    expect(control().length).toBe(3000);
  });

  it('seeks to shown time', () => {
    control().seek(0);
    expect(clock.elapsed).toBe(1000);
    expect(control().playhead).toBe(0);
    control().seek(2000);
    expect(clock.ended).toBe(true);
  });

  it('starts a paused clock at its own speed', () => {
    const slow = createTrialClock({ duration: 3000, speed: 0.5 }).clock;
    expect(transportControl(slow, { speed: slow.speed, backward: false }, () => {}).speed).toBe(
      0.5,
    );
  });
});

describe('transportControl over a loop of under one pass', () => {
  it('plays a run played out backward again from the end of its one pass', () => {
    const { clock } = createTrialClock({ duration: 1000, loop: 0.5 });
    transportControl(clock, { speed: 1, backward: true }, () => {}).play();
    expect(clock.elapsed).toBe(1000);
    expect(clock.rate).toBe(-1);
  });
});

describe('transportControl stepping its speed', () => {
  it('names the next offered speed each way, and none past either end', () => {
    const { clock } = createTrialClock({ duration: 1000, speeds: [0.5, 1, 2] });
    expect(transportControl(clock, { speed: 1, backward: false }, () => {}).speedStep(1)).toBe(2);
    expect(transportControl(clock, { speed: 1, backward: false }, () => {}).speedStep(-1)).toBe(
      0.5,
    );
    expect(
      transportControl(clock, { speed: 2, backward: false }, () => {}).speedStep(1),
    ).toBeUndefined();
    expect(
      transportControl(clock, { speed: 0.5, backward: false }, () => {}).speedStep(-1),
    ).toBeUndefined();
  });
});

describe('transportControl starting a played-out run over', () => {
  it('leaves paused a run that is not seekable and opens at its end, which cannot start over', () => {
    const handle = createTrialClock({ duration: 1000, seekable: false, start: 'end' });
    const control = transportControl(
      handle.clock,
      held,
      () => {},
      () => {},
      handle.restart,
    );
    control.play();
    expect(handle.clock.rate).toBe(0);
    expect(transportControl(handle.clock, held, () => {}).playing).toBe(false);
  });

  it('counts a run with no length played backward to 0 as played out, and leaves it there', () => {
    const { clock } = createTrialClock({ start: 1000 });
    expect(playedOut(clock, true)).toBe(false);
    clock.seek(0);
    expect(playedOut(clock, true)).toBe(true);
    transportControl(clock, { speed: 1, backward: true }, () => {}).play();
    expect(clock.rate).toBe(0);
    expect(clock.elapsed).toBe(0);
  });

  it('plays an endless loop played backward to its start again from the end of its first pass', () => {
    const { clock } = createTrialClock({ duration: 1000, loop: true });
    transportControl(clock, { speed: 1, backward: true }, () => {}).play();
    expect(clock.elapsed).toBe(1000);
    expect(clock.rate).toBe(-1);
  });

  it('replays a seekable run from where it opens, as a reset does', () => {
    const handle = createTrialClock({ duration: 2000, start: 500 });
    handle.clock.seek(2000);
    transportControl(
      handle.clock,
      held,
      () => {},
      () => {},
      handle.restart,
    ).play();
    expect(handle.clock.elapsed).toBe(500);
    expect(handle.clock.rate).toBe(1);
  });
});

describe('transportControl playing forward a run declared backward', () => {
  it.each([
    ['0', 0, 0],
    ['partway', 400, 400],
    ['its end', 'end' as const, 0],
  ])('starts one opened at %s over forward', (_, start, from) => {
    const handle = createTrialClock({ duration: 1000, rate: -1, start });
    const { clock } = handle;
    const hold = transportHoldOf(clock);
    const heard: boolean[] = [];
    const press = (act: (c: TransportControl) => void) =>
      act(transportControl(clock, hold.get(), hold.set, hold.touch, handle.restart));
    press((c) => c.pause());
    press((c) => c.setBackward(false));
    clock.seek(1000);
    hold.subscribe(() => heard.push(hold.get().backward));
    press((c) => c.play());
    expect([clock.elapsed, clock.rate]).toEqual([from, 1]);
    expect(hold.get().backward).toBe(false);
    expect(heard).not.toContain(true);
  });

  it('starts one whose mix kept too little history over at 0', () => {
    const handle = createTrialClock({
      duration: 10_000,
      keep: 1000,
      rate: -1,
      start: 'end',
      mix: (transport) =>
        mix<string, { x: number }>(kit<{ x: number }>({ x: sum() }), { transport }),
    });
    transportControl(handle.clock, held, () => {}, undefined, handle.restart).play();
    expect([handle.clock.elapsed, handle.clock.rate]).toEqual([0, 1]);
  });
});

describe('transportControl replaying a mix clock whose history does not reach its opening', () => {
  it('starts it at 0', () => {
    const handle = createTrialClock({
      duration: 10_000,
      keep: 1000,
      rate: 1,
      mix: (transport) =>
        mix<string, { x: number }>(kit<{ x: number }>({ x: sum() }), { transport }),
    });
    for (let t = 0; t <= 10_100; t += 100) handle.clock.sync(t);
    expect(handle.clock.ended).toBe(true);
    const control = transportControl(handle.clock, held, () => {}, undefined, handle.restart);
    control.play();
    expect(handle.clock.elapsed).toBe(0);
    expect(handle.clock.rate).toBe(1);
    expect(handle.mix?.now).toBe(0);
  });
});

describe('transportControl playing a mix clock backward past what its history keeps', () => {
  const opened = (spec: { duration: number; loop?: boolean; keep?: number }) =>
    createTrialClock({
      ...spec,
      rate: 1,
      mix: (transport) =>
        mix<string, { x: number }>(kit<{ x: number }>({ x: sum() }), { transport }),
    });

  it.each([
    ['a finite run', { duration: 10_000, keep: 1000 }, 10_100, 10_000],
    ['an endless loop several passes on', { duration: 1000, loop: true }, 5500, 1000],
  ])('starts %s over from its end', (_name, spec, played, end) => {
    const handle = opened(spec);
    const { clock } = handle;
    let t = 0;
    const run = (until: () => boolean) => {
      for (let i = 0; i < 2000 && !until(); i++) {
        t += 10;
        clock.sync(t);
      }
    };
    run(() => t >= played);
    clock.rate = -1;
    run(() => clock.rate === 0);
    expect(clock.elapsed).toBeGreaterThan(0);
    expect(playedOut(clock, true)).toBe(true);

    const back = { speed: 2, backward: true };
    transportControl(clock, back, () => {}, undefined, handle.restart).play();
    expect([clock.elapsed, clock.phase, clock.rate]).toEqual([end, 1, -2]);
    expect(handle.mix?.now).toBe(end);
    run(() => clock.elapsed < end - 50);
    expect(clock.rate).toBe(-2);
  });
});

describe('transportControl in the shorter last pass of a fractional loop', () => {
  it('ends the bar at the end of the run and seeks within it', () => {
    const { clock } = createTrialClock({ duration: 1000, loop: 2.5 });
    clock.seek(2200);
    const control = transportControl(clock, held, () => {});
    expect(control.length).toBe(500);
    control.seek(300);
    expect(clock.elapsed).toBe(2300);
    transportControl(clock, held, () => {}).seek(800);
    expect(clock.ended).toBe(true);
  });
});

describe('transportControl reading its playhead', () => {
  it('reads the time the clock shows within its pass', () => {
    const { clock } = createTrialClock({ duration: 0.1, loop: true, origin: 3 });
    clock.seek(123456.7);
    expect(transportControl(clock, held, () => {}).playhead).toBe(shownInPass(clock));
  });
});

describe('transportControl called twice before a fresh one is made', () => {
  it('undoes a toggle with a second toggle', () => {
    const { clock } = createTrialClock({ duration: 1000 });
    const control = transportControl(clock, held, () => {});
    control.toggle();
    expect(clock.rate).toBe(1);
    control.toggle();
    expect(clock.rate).toBe(0);
  });

  it('keeps a speed set when the direction is set next', () => {
    const { clock } = createTrialClock({ duration: 1000, rate: 1 });
    let kept = held;
    const control = transportControl(clock, held, (next) => {
      kept = { ...kept, ...next };
    });
    control.setSpeed(2);
    control.setBackward(true);
    expect(kept).toMatchObject({ speed: 2, backward: true });
    expect(clock.rate).toBe(-2);
  });
});

describe('transportControl over the shared hold', () => {
  it('holds a speed picked at the value it already has against a later declaration', () => {
    const handle = createTrialClock({ duration: 1000 });
    const hold = transportHoldOf(handle.clock);
    transportControl(handle.clock, hold.get(), hold.set).setSpeed(1);
    handle.declare({ duration: 1000, speed: 2 });
    transportControl(handle.clock, hold.get(), hold.set).play();
    expect(handle.clock.rate).toBe(1);
  });

  it('keeps following declared speeds after a direction alone is set', () => {
    const handle = createTrialClock({ duration: 1000 });
    const hold = transportHoldOf(handle.clock);
    transportControl(handle.clock, hold.get(), hold.set).setBackward(true);
    handle.declare({ duration: 1000, speed: 2 });
    expect(hold.get()).toMatchObject({ speed: 2, backward: true });
  });
});

describe('transportControl.setSpeed', () => {
  it('refuses a speed that is not finite and positive, keeping the hold usable', () => {
    const { clock } = createTrialClock({ duration: 1000 });
    const hold = transportHoldOf(clock);
    for (const bad of [Number.POSITIVE_INFINITY, Number.NaN, 0, -1])
      expect(() => transportControl(clock, hold.get(), hold.set).setSpeed(bad)).toThrow(RangeError);
    expect(hold.get().speed).toBe(1);
    transportControl(clock, hold.get(), hold.set).play();
    expect(clock.rate).toBe(1);
  });
});

describe('transportControl over a clock partway along a ramp', () => {
  /** A clock halfway through a second's ramp from `from` to `to`, and a control made afresh for each press. */
  const ramping = (to: number, from = 1) => {
    const { clock } = createTrialClock({ duration: 60_000, rate: from, start: 30_000 });
    const hold = transportHoldOf(clock);
    clock.sync(0);
    clock.ramp(to, 1000);
    clock.sync(500);
    return { clock, press: () => transportControl(clock, hold.get(), hold.set, hold.touch) };
  };

  it.each([
    ['up', 1, 3],
    ['down', 4, 2],
    ['through 0, before it turns', 4, -1],
    ['through 0, once it has turned', 1, -4],
    ['up from rest', 0, 1],
    ['backward from rest', 0, -2],
    ['between backward rates', -1, -3],
  ])('comes back from a pause at the rate it was heading to: %s', (_name, from, to) => {
    const { clock, press } = ramping(to, from);
    press().pause();
    expect([clock.rate, clock.ramping]).toEqual([0, false]);
    expect(press().backward).toBe(to < 0);
    press().play();
    expect(clock.rate).toBe(to);
  });

  it('goes straight to the rate it was heading to on Play', () => {
    const { clock, press } = ramping(-4);
    expect(press().backward).toBe(true);
    press().play();
    expect([clock.rate, clock.ramping]).toEqual([-4, false]);
  });

  it.each([1, -2])('comes back at %s, the rate it had before a ramp to a stop', (from) => {
    const { clock, press } = ramping(0, from);
    press().pause();
    press().play();
    expect(clock.rate).toBe(from);
  });

  it('steps and turns from the rate it had reached', () => {
    const stepped = ramping(3);
    stepped.press().stepSpeed(1);
    expect(stepped.clock.rate).toBe(4);
    const turned = ramping(3);
    turned.press().setBackward(true);
    expect(turned.clock.rate).toBeCloseTo(-2, 9);
  });
});

describe('transportControl over a clock ramping up from a pause', () => {
  it('reads as playing, and pauses by ending the ramp', () => {
    const { clock } = createTrialClock({ duration: 1000 });
    clock.ramp(1, 500);
    const control = transportControl(clock, held, () => {});
    expect(control.playing).toBe(true);
    control.toggle();
    expect(clock.rate).toBe(0);
    expect(clock.ramping).toBe(false);
  });

  /** A clock held forward at 1, on its way backward from rest, before any frame has moved it. */
  const heading = () => {
    const { clock } = createTrialClock({ duration: 1000, start: 500 });
    const hold = transportHoldOf(clock);
    clock.ramp(-1, 500);
    return { clock, press: () => transportControl(clock, hold.get(), hold.set, hold.touch) };
  };

  it.each<[string, (c: TransportControl) => void, number]>([
    ['a chosen speed', (c) => c.setSpeed(2), -2],
    ['a stepped speed', (c) => c.stepSpeed(1), -2],
    ['play', (c) => c.play(), -1],
    ['a flipped direction', (c) => c.setBackward(!c.backward), 1],
  ])('goes the way the ramp heads on %s', (_name, act, rate) => {
    const { clock, press } = heading();
    act(press());
    expect(clock.rate).toBe(rate);
    expect(clock.ramping).toBe(false);
  });

  it('plays on the way the ramp headed after a pause', () => {
    const { clock, press } = heading();
    press().pause();
    expect(clock.rate).toBe(0);
    press().play();
    expect(clock.rate).toBe(-1);
  });
});
