import { describe, expect, it } from 'vitest';
import { clockPosition, createClock } from './clock';

/** A clock that is not seekable, played to `to` ms. */
function playedTo(to: number) {
  const spec = { duration: 1000, loop: true, seekable: false, rate: 1 } as const;
  const h = createClock(spec);
  h.clock.sync(0);
  h.clock.sync(to);
  return { h, spec };
}

describe('a clock that is not seekable', () => {
  it('keeps elapsed when a declaration moves its origin or duration', () => {
    const { h, spec } = playedTo(3000);
    h.declare({ ...spec, origin: 500 });
    expect(h.clock.elapsed).toBe(3000);
    h.declare({ ...spec, duration: 700 });
    expect(h.clock.elapsed).toBe(3000);
    h.override({ duration: 400, origin: 100 });
    expect(h.clock.elapsed).toBe(3000);
  });

  it('keeps elapsed when its duration is written', () => {
    const { h } = playedTo(3400);
    h.clock.duration = 300;
    expect(h.clock.elapsed).toBe(3400);
    h.clock.duration = 5000;
    expect(h.clock.elapsed).toBe(3400);
  });

  it('keeps elapsed when its loop is written, clamped to a run that now ends before it', () => {
    const { h } = playedTo(3400);
    h.clock.loop = 5;
    expect(h.clock.elapsed).toBe(3400);
    h.clock.loop = 2;
    expect(h.clock.elapsed).toBe(2000);
    expect(h.clock.ended).toBe(true);
  });

  it('keeps the pass end it stands at through a declaration or override that moves neither time nor duration', () => {
    const spec = { duration: 400, loop: true, seekable: false, step: 30 } as const;
    const h = createClock(spec);
    h.runTo(800, { line: 'end' });
    expect([h.clock.pass, h.clock.phase]).toEqual([1, 1]);
    h.declare({ ...spec, speed: 2 });
    expect([h.clock.pass, h.clock.phase]).toEqual([1, 1]);
    h.override({ origin: 50 });
    expect([h.clock.pass, h.clock.phase]).toEqual([1, 1]);
    h.declare({ ...spec, duration: 200 });
    expect([h.clock.elapsed, h.clock.pass, h.clock.phase]).toEqual([800, 4, 0]);
  });

  it.each<[string, (h: ReturnType<typeof createClock>) => void]>([
    ['a loop written', (h) => { h.clock.loop = 3; }],
    ['a declaration', (h) => h.declare({ duration: 1000, loop: 3, seekable: false })],
  ])('stays at the end of its last pass when %s gives it more passes, however it got there', (_, grow) => {
    for (const arrive of [
      (h: ReturnType<typeof createClock>) => { h.clock.rate = 1; h.clock.sync(0); h.clock.sync(2500); },
      (h: ReturnType<typeof createClock>) => h.runTo(2000),
      (h: ReturnType<typeof createClock>) => h.runTo(2000, { line: 'end' }),
    ]) {
      const h = createClock({ duration: 1000, loop: 2, seekable: false, step: 100 });
      arrive(h);
      grow(h);
      expect([h.clock.elapsed, h.clock.pass, h.clock.phase, h.clock.ended]).toEqual([2000, 1, 1, false]);
    }
  });
});

describe('a clock that is not seekable, reopened past its run', () => {
  const spec = { duration: 1000, seekable: false, step: 100 } as const;
  const reopened = () => createClock(spec, { elapsed: 2500, rate: 1, ramp: { to: 2, left: 100 } });

  it('stands paused at the end until a longer run reaches the time, and is moved by no span after', () => {
    const { clock } = reopened();
    expect([clock.elapsed, clock.rate, clock.ramping, clock.owed]).toEqual([1000, 0, false, 2500]);
    clock.duration = 2000;
    expect([clock.elapsed, clock.owed]).toEqual([2000, 2500]);
    clock.duration = 3000;
    expect([clock.elapsed, clock.rate, clock.owed]).toEqual([2500, 0, null]);
    clock.duration = 1500;
    clock.duration = 3000;
    expect(clock.elapsed).toBe(1500);
  });

  it.each<[string, (h: ReturnType<typeof createClock>) => void]>([
    ['a longer loop', (h) => { h.clock.loop = 3; }],
    ['a declaration', (h) => h.declare({ ...spec, duration: 4000 })],
    ['an override', (h) => h.override({ duration: 4000 })],
  ])('goes there on %s', (_, grow) => {
    const h = reopened();
    grow(h);
    expect([h.clock.elapsed, h.clock.owed]).toEqual([2500, null]);
  });

  it.each<[string, (h: ReturnType<typeof createClock>) => void]>([
    ['a loop written', (h) => { h.clock.loop = 4; }],
    ['a declaration', (h) => h.declare({ ...spec, loop: 4 })],
  ])('comes to the end of the pass it was recorded at when %s reaches it', (_, grow) => {
    const h = createClock(spec, { elapsed: 2000, rate: 0, measured: 1000, pass: 1, passEnd: true });
    grow(h);
    expect([h.clock.elapsed, h.clock.pass, h.clock.phase]).toEqual([2000, 1, 1]);
  });

  it.each<[string, (h: ReturnType<typeof createClock>) => void]>([
    ['a rate', (h) => { h.clock.rate = 1; }],
    ['a ramp', (h) => h.clock.ramp(1, 100)],
    ['a run to where it stands', (h) => h.runTo(1000)],
    ['a reset', (h) => h.reset()],
    ['a restart', (h) => h.restart()],
  ])('waits no longer after %s, which its subscribers hear', (_, work) => {
    const h = reopened();
    const heard: (number | null)[] = [];
    h.clock.subscribe(() => heard.push(h.clock.owed));
    work(h);
    expect(heard).toContain(null);
    h.clock.duration = 4000;
    expect(h.clock.elapsed).toBeLessThanOrEqual(1000);
  });

  it('records the time it waits for', () => {
    const at = clockPosition(reopened().clock, 1000);
    expect(at).toEqual({ elapsed: 2500, rate: 0, shownOrigin: 0 });
    expect(createClock({ ...spec, duration: 3000 }, at).clock.elapsed).toBe(2500);
  });
});
