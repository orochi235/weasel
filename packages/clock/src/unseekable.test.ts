import { describe, expect, it } from 'vitest';
import { createClock } from './clock';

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
});
