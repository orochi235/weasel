import { describe, expect, it } from 'vitest';
import { carryTransportHold, transportHoldOf } from './transportHold';
import { createTrialClock } from './trialClock';

describe('transportHoldOf', () => {
  it('notifies nobody for a write of the speed and direction it holds', () => {
    const hold = transportHoldOf(createTrialClock({ duration: 1000 }).clock);
    let calls = 0;
    hold.subscribe(() => {
      calls++;
    });
    hold.set({ speed: 0.5, backward: false });
    expect(calls).toBe(1);
    hold.set({ speed: 0.5, backward: false });
    hold.set({ ...hold.get() });
    expect(calls).toBe(1);
  });

  it("follows the clock's declared speed until a transport sets one", () => {
    const handle = createTrialClock({ duration: 1000 });
    const hold = transportHoldOf(handle.clock);
    handle.declare({ duration: 1000, speed: 2 });
    expect(hold.get().speed).toBe(2);
    hold.set({ speed: 0.5, backward: false }, true);
    handle.declare({ duration: 1000, speed: 4 });
    expect(hold.get().speed).toBe(0.5);
  });

  it('stops following once a transport sets the speed it already holds, but not for a direction alone', () => {
    const handle = createTrialClock({ duration: 1000 });
    const hold = transportHoldOf(handle.clock);
    hold.set({ speed: 1, backward: true });
    handle.declare({ duration: 1000, speed: 2 });
    expect(hold.get().speed).toBe(2);
    hold.set({ speed: 2, backward: true }, true);
    handle.declare({ duration: 1000, speed: 4 });
    expect(hold.get().speed).toBe(2);
  });

  it('keeps a direction set on it when it follows the speed', () => {
    const handle = createTrialClock({ duration: 1000 });
    const hold = transportHoldOf(handle.clock);
    hold.set({ speed: 1, backward: true });
    handle.declare({ duration: 1000, speed: 2 });
    expect(hold.get()).toMatchObject({ speed: 2, backward: true });
  });

  it('plays a playing clock at a speed a declaration gives it', () => {
    const handle = createTrialClock({ duration: 1000, rate: 1 });
    const hold = transportHoldOf(handle.clock);
    handle.declare({ duration: 1000, rate: 1, speed: 2 });
    expect(handle.clock.rate).toBe(2);
    expect(hold.get().speed).toBe(2);
  });

  it('takes the rate written to a playing clock', () => {
    const { clock } = createTrialClock({ duration: 1000, rate: 1 });
    const hold = transportHoldOf(clock);
    clock.rate = 3;
    expect(hold.get()).toMatchObject({ speed: 3, backward: false });
    clock.rate = -0.5;
    expect(hold.get()).toMatchObject({ speed: 0.5, backward: true });
    clock.rate = 0;
    expect(hold.get()).toMatchObject({ speed: 0.5, backward: true });
  });
});

describe('transportHoldOf over a ramping clock', () => {
  it('plays a declared speed the hold already follows when a ramp has moved the live rate', () => {
    const handle = createTrialClock({ duration: 10_000, rate: 2, speed: 1 });
    const { clock } = handle;
    const hold = transportHoldOf(clock);
    clock.sync(0);
    clock.ramp(4, 100);
    clock.sync(50);
    expect(clock.rate).not.toBe(2);
    expect(hold.get().speed).toBe(2);
    handle.declare({ duration: 10_000, rate: 2, speed: 2 });
    expect(clock.rate).toBe(2);
    expect(clock.ramping).toBe(false);
  });
});

describe('carryTransportHold', () => {
  it('gives a replacing clock the direction, the touch, and a picked speed of the one it replaces', () => {
    const was = createTrialClock({ duration: 1000 }).clock;
    const hold = transportHoldOf(was);
    hold.set({ speed: 2, backward: true }, true);
    hold.touch();
    const next = createTrialClock({ duration: 1000, speeds: [1, 2, 4] });
    carryTransportHold(was, next.clock);
    expect(transportHoldOf(next.clock).get()).toEqual({ speed: 2, backward: true, touched: true });
    next.declare({ duration: 1000, speed: 4 });
    expect(transportHoldOf(next.clock).get().speed).toBe(2);
  });

  it('holds a clock that cannot run backward forward, whatever the one it replaces did', () => {
    const was = createTrialClock({ duration: 1000 }).clock;
    transportHoldOf(was).set({ speed: 1, backward: true });
    const { clock } = createTrialClock({ duration: 1000, seekable: false });
    carryTransportHold(was, clock);
    expect(transportHoldOf(clock).get().backward).toBe(false);
    transportHoldOf(clock).set({ speed: 1, backward: true });
    expect(transportHoldOf(clock).get().backward).toBe(false);
  });

  it('leaves a replacing clock its own declared speed while no transport picked one', () => {
    const was = createTrialClock({ duration: 1000 }).clock;
    transportHoldOf(was).set({ speed: 1, backward: true });
    const next = createTrialClock({ duration: 1000, speed: 2 });
    carryTransportHold(was, next.clock);
    expect(transportHoldOf(next.clock).get()).toMatchObject({ speed: 2, backward: true });
  });
});
