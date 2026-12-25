import { describe, expect, it } from 'vitest';
import { createClock } from './clock';
import { emptyMix } from './pbt.fixture';

const LOOP = { duration: 400, loop: true, seekable: false, step: 30 } as const;
const place = ({ clock }: ReturnType<typeof createClock>) => ({ elapsed: clock.elapsed, pass: clock.pass, phase: clock.phase });

describe('ClockHandle.runTo', () => {
  it("stands at the start of the later pass on a pass's line, and at the end of the earlier with 'end'", () => {
    for (const mix of [undefined, emptyMix]) {
      const start = createClock({ ...LOOP, ...(mix ? { mix } : {}) });
      start.runTo(800);
      expect(place(start)).toEqual({ elapsed: 800, pass: 2, phase: 0 });
      const end = createClock({ ...LOOP, ...(mix ? { mix } : {}) });
      end.runTo(800, { line: 'end' });
      expect(place(end)).toEqual({ elapsed: 800, pass: 1, phase: 1 });
    }
  });

  it('reports the last frame where it stands, in steps no longer than asked', () => {
    const h = createClock(LOOP);
    const frames: [number, number][] = [];
    h.onFrame((elapsed, pass) => frames.push([elapsed, pass]));
    h.runTo(400, { line: 'end', step: 150 });
    expect(frames).toEqual([[0, 0], [150, 0], [300, 0], [400, 0]]);
  });

  it('moves a clock already on the line to the other side of it', () => {
    const h = createClock({ ...LOOP, start: 400 });
    let heard = 0;
    h.clock.subscribe(() => { heard++; });
    h.runTo(400, { line: 'end' });
    expect(place(h)).toEqual({ elapsed: 400, pass: 0, phase: 1 });
    expect(heard).toBe(1);
    h.runTo(400, { line: 'end' });
    expect(heard).toBe(1);
  });

  it('plays on from the end of a pass into the next', () => {
    const h = createClock(LOOP);
    h.runTo(400, { line: 'end' });
    h.clock.rate = 1;
    h.clock.sync(5000);
    h.clock.sync(5100);
    expect(place(h)).toEqual({ elapsed: 500, pass: 1, phase: 0.25 });
  });

  it('lands exactly, whatever its steps sum to', () => {
    const duration = 1000 / 60;
    const h = createClock({ duration, loop: true, seekable: false, speed: 3 });
    h.runTo(7 * duration, { step: 0.7 });
    expect(place(h)).toEqual({ elapsed: 7 * duration, pass: 7, phase: 0 });
  });

  it('pauses a clock already past the time, and leaves it there', () => {
    const h = createClock({ ...LOOP, rate: 1, start: 500 });
    h.runTo(200);
    expect(h.clock.elapsed).toBe(500);
    expect(h.clock.rate).toBe(0);
  });

  it('takes a time before the run as its start, as seek does', () => {
    const passed = createClock({ ...LOOP, rate: 1, start: 500 });
    passed.runTo(Number.NEGATIVE_INFINITY);
    expect(passed.clock.elapsed).toBe(500);
    expect(passed.clock.rate).toBe(0);
    const fresh = createClock({ ...LOOP });
    let heard = 0;
    fresh.clock.subscribe(() => { heard++; });
    fresh.runTo(-20);
    expect(place(fresh)).toEqual({ elapsed: 0, pass: 0, phase: 0 });
    expect(heard).toBe(0);
  });

  describe('counts the next real sync from nothing on every way out', () => {
    /** A playing clock synced through 100 ms, run to `to` (which it has reached), resumed, and synced 50 ms on. */
    function resumedAfter(to: (elapsed: number) => number, line?: 'end', inListener = false) {
      const h = createClock({ ...LOOP, rate: 1, loop: 3 });
      h.clock.sync(0);
      h.clock.sync(100);
      const at = h.clock.elapsed;
      if (inListener) {
        const off = h.clock.subscribe(() => { off(); h.clock.rate = 1; });
        h.runTo(to(at), line ? { line } : {});
      } else {
        h.runTo(to(at), line ? { line } : {});
        h.clock.rate = 1;
      }
      h.clock.sync(150);
      return { at, h };
    }

    it('at the time it stands at', () => {
      const { at, h } = resumedAfter((e) => e);
      expect(h.clock.elapsed).toBe(at);
    });

    it('at a time already passed', () => {
      const { at, h } = resumedAfter((e) => e - 50);
      expect(h.clock.elapsed).toBe(at);
    });

    it('for a subscriber that resumes the clock when it hears the pause', () => {
      const { at, h } = resumedAfter((e) => e, undefined, true);
      expect(h.clock.elapsed).toBe(at);
    });

    it('moving it across a pass line it stands on', () => {
      const h = createClock({ ...LOOP, rate: 1, loop: 3 });
      h.clock.sync(0);
      h.clock.sync(400);
      expect(place(h)).toEqual({ elapsed: 400, pass: 1, phase: 0 });
      const off = h.clock.subscribe(() => { off(); h.clock.rate = 1; });
      h.runTo(400, { line: 'end' });
      h.clock.sync(450);
      expect(h.clock.elapsed).toBe(400);
    });
  });

  it('stops at the end of a run that ends', () => {
    const h = createClock({ ...LOOP, loop: 2 });
    h.runTo(Number.POSITIVE_INFINITY);
    expect(h.clock.elapsed).toBe(800);
    expect(h.clock.ended).toBe(true);
  });

  it('steps by the step the handle shows, which is the opening declaration\'s and cannot be written', () => {
    const stepped = createClock({ ...LOOP, step: 150 });
    expect(stepped.step).toBe(150);
    const frames: number[] = [];
    stepped.onFrame((elapsed) => frames.push(elapsed));
    stepped.runTo(300);
    expect(frames).toEqual([0, 150, 300]);
    stepped.declare({ duration: 400, loop: true, seekable: false, step: 30 });
    expect(stepped.step).toBe(150);
    const bare = createClock({ duration: 400, loop: true, rate: 1 });
    expect(bare.step).toBeUndefined();
    expect(() => {
      // @ts-expect-error `ClockHandle.step` is read-only: a new step is a new clock
      bare.step = 16;
    }).toThrow(TypeError);
    expect(bare.step).toBeUndefined();
    expect(() => bare.runTo(100)).toThrow(RangeError);
  });

  it('refuses a step that is not positive, and a time the run never reaches, leaving the clock alone', () => {
    const bare = createClock({ duration: 400, loop: true, rate: 1 });
    expect(() => bare.runTo(100)).toThrow(RangeError);
    expect(() => bare.runTo(100, { step: 0 })).toThrow(RangeError);
    expect(() => bare.runTo(Number.POSITIVE_INFINITY, { step: 10 })).toThrow(RangeError);
    expect(() => bare.runTo(Number.NaN, { step: 10 })).toThrow(RangeError);
    expect(bare.clock.rate).toBe(1);
  });
});
