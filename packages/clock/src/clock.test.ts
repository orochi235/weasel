import { describe, expect, it, vi } from 'vitest';
import { clockPosition, createClock } from './clock';

/** A clock already synced once at t=0, so the next sync advances it. */
function started(...args: Parameters<typeof createClock>) {
  const c = createClock(...args);
  c.clock.sync(0);
  return c;
}

describe('createClock', () => {
  it('opens paused at 0, and inert', () => {
    const { clock } = createClock({});
    expect(clock.elapsed).toBe(0);
    expect(clock.rate).toBe(0);
    expect(clock.inert).toBe(true);
  });

  it('wakes and notifies nobody for a rate, loop or seek that leaves it where it stands', () => {
    const { clock } = started({ duration: 1000, rate: 1, loop: 2 });
    clock.sync(100);
    clock.seek(1000);
    const heard = vi.fn();
    const woke = vi.fn();
    clock.subscribe(heard);
    clock.onWake(woke);
    clock.rate = 1;
    clock.loop = 2;
    clock.seek(1000);
    expect(heard).not.toHaveBeenCalled();
    expect(woke).not.toHaveBeenCalled();
    clock.seek(1000, 'end');
    clock.ramp(2, 100);
    clock.rate = 1;
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it('takes a reversed rate of 0 as no change, and never reads -0', () => {
    const { clock } = started({ duration: 1000 });
    const heard = vi.fn();
    const woke = vi.fn();
    clock.subscribe(heard);
    clock.onWake(woke);
    clock.rate = -clock.rate;
    expect(heard).not.toHaveBeenCalled();
    expect(woke).not.toHaveBeenCalled();
    expect(Object.is(clock.rate, 0)).toBe(true);
    clock.rate = 1;
    clock.rate = -0;
    expect(Object.is(clock.rate, 0)).toBe(true);
  });

  it('opens at the declared rate', () => {
    const { clock } = createClock({ rate: 2 });
    expect(clock.rate).toBe(2);
    expect(clock.inert).toBe(false);
  });

  it('says how long a pass runs and whether it seeks', () => {
    expect(createClock({ duration: 800 }).clock.duration).toBe(800);
    expect(createClock({}).clock.duration).toBe(Number.POSITIVE_INFINITY);
    expect(createClock({}).clock.seekable).toBe(true);
    expect(createClock({ seekable: false }).clock.seekable).toBe(false);
  });

  it('has ended once a finite run plays to its end, and not before', () => {
    const { clock } = started({ duration: 100, loop: 2, rate: 1 });
    clock.sync(150);
    expect(clock.ended).toBe(false);
    clock.sync(250);
    expect(clock.ended).toBe(true);
    clock.seek(50);
    expect(clock.ended).toBe(false);
    clock.seek(200);
    clock.loop = true;
    expect(clock.ended).toBe(false);
  });

  it('advances by rate times real time', () => {
    const { clock } = started({ rate: 2 });
    clock.sync(100);
    expect(clock.elapsed).toBe(200);
  });

  it('records the time on its first sync without advancing', () => {
    const { clock } = createClock({ rate: 1 });
    clock.sync(5000);
    expect(clock.elapsed).toBe(0);
    clock.sync(5016);
    expect(clock.elapsed).toBe(16);
  });

  it('refuses a sync to a time that is not finite and keeps its place', () => {
    const { clock } = started({ rate: 1 });
    clock.sync(10);
    expect(() => clock.sync(Number.NaN)).toThrow(RangeError);
    expect(() => clock.sync(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(clock.elapsed).toBe(10);
    clock.sync(20);
    expect(clock.elapsed).toBe(20);
  });

  it('plays backward at a negative rate', () => {
    const { clock } = started({ rate: -1 }, { elapsed: 500, rate: -1 });
    clock.sync(200);
    expect(clock.elapsed).toBe(300);
  });

  it('does not charge a sleep to the clock when it wakes', () => {
    const { clock } = started({ rate: 1 });
    clock.sync(10);
    expect(clock.elapsed).toBe(10);
    clock.rate = 0;
    clock.sync(20);
    expect(clock.inert).toBe(true);
    clock.rate = 1;
    clock.sync(100_000);
    expect(clock.elapsed).toBe(10);
    clock.sync(100_016);
    expect(clock.elapsed).toBe(26);
  });

  it('drops the time between a rebase and the next sync', () => {
    const { clock } = started({ rate: 1 });
    clock.sync(100);
    clock.rebase();
    clock.sync(60_000);
    expect(clock.elapsed).toBe(100);
    clock.sync(60_010);
    expect(clock.elapsed).toBe(110);
  });

  describe('ends', () => {
    it('holds at the end of a run and pauses', () => {
      const listener = vi.fn();
      const { clock } = started({ duration: 1000, rate: 1 });
      clock.subscribe(listener);
      clock.sync(1500);
      expect(clock.elapsed).toBe(1000);
      expect(clock.rate).toBe(0);
      expect(listener).toHaveBeenCalled();
    });

    it('holds at 0 playing backward and pauses', () => {
      const { clock } = started({ duration: 1000 }, { elapsed: 100, rate: -1 });
      clock.sync(500);
      expect(clock.elapsed).toBe(0);
      expect(clock.rate).toBe(0);
    });

    it('never ends with no duration', () => {
      const { clock } = started({ rate: 1 });
      clock.sync(1e9);
      expect(clock.elapsed).toBe(1e9);
      expect(clock.rate).toBe(1);
    });

    it('runs n passes when loop is n, counting them', () => {
      const { clock } = started({ duration: 100, loop: 3, rate: 1 });
      clock.sync(250);
      expect(clock.pass).toBe(2);
      expect(clock.phase).toBeCloseTo(0.5);
      clock.sync(400);
      expect(clock.elapsed).toBe(300);
      expect(clock.pass).toBe(2);
      expect(clock.phase).toBe(1);
      expect(clock.rate).toBe(0);
    });

    it('counts a fractional loop in whole passes, ending partway through the last', () => {
      const { clock } = started({ duration: 100, loop: 2.5, rate: 1 });
      clock.sync(400);
      expect(clock.elapsed).toBe(250);
      expect(clock.ended).toBe(true);
      expect(clock.pass).toBe(2);
      expect(clock.phase).toBeCloseTo(0.5);
      clock.seek(1000);
      expect(clock.pass).toBe(2);
    });

    it('loops forever on loop: true, the phase wrapping both ways', () => {
      const { clock } = started({ duration: 100, loop: true, rate: 1 });
      clock.sync(1050);
      expect(clock.pass).toBe(10);
      expect(clock.phase).toBeCloseTo(0.5);
      clock.rate = -1;
      clock.sync(1050);
      clock.sync(1150);
      expect(clock.pass).toBe(9);
      expect(clock.phase).toBeCloseTo(0.5);
    });
  });

  describe('seek', () => {
    it('is absolute, across passes', () => {
      const { clock } = createClock({ duration: 100, loop: true });
      clock.seek(250);
      expect(clock.elapsed).toBe(250);
      expect(clock.pass).toBe(2);
    });

    it("stands at the end of the earlier pass on the line between two, given 'end'", () => {
      const { clock } = started({ duration: 100, loop: true });
      clock.seek(200);
      expect([clock.pass, clock.phase]).toEqual([2, 0]);
      clock.seek(200, 'end');
      expect(clock.elapsed).toBe(200);
      expect([clock.pass, clock.phase]).toEqual([1, 1]);
      expect(clock.ended).toBe(false);
      clock.seek(250, 'end');
      expect(clock.pass).toBe(2);
      expect(clock.phase).toBeCloseTo(0.5);
      clock.seek(0, 'end');
      expect([clock.pass, clock.phase]).toEqual([0, 0]);
    });

    it('plays on from the end of a pass into the next, and back into the same one', () => {
      const { clock } = started({ duration: 100, loop: true });
      clock.seek(200, 'end');
      clock.rate = 1;
      clock.sync(0);
      clock.sync(10);
      expect(clock.pass).toBe(2);
      expect(clock.phase).toBeCloseTo(0.1);
      clock.seek(200, 'end');
      clock.rate = -1;
      clock.sync(10);
      clock.sync(20);
      expect(clock.pass).toBe(1);
      expect(clock.phase).toBeCloseTo(0.9);
    });

    it('keeps the end of a pass through a duration change and a reopen', () => {
      const { clock } = createClock({ duration: 100, loop: true });
      clock.seek(200, 'end');
      clock.duration = 300;
      expect(clock.elapsed).toBe(600);
      expect([clock.pass, clock.phase]).toEqual([1, 1]);
      const position = clockPosition(clock, 100, 0, true);
      expect(position).toEqual({
        elapsed: 600,
        rate: 0,
        duration: 300,
        measured: 300,
        pass: 1,
        shownOrigin: 0,
        passEnd: true,
      });
      const reopened = createClock({ duration: 100, loop: true }, position).clock;
      expect([reopened.pass, reopened.phase]).toEqual([1, 1]);
    });

    it('clamps to the run', () => {
      const { clock } = createClock({ duration: 100, loop: 2 });
      clock.seek(-5);
      expect(clock.elapsed).toBe(0);
      clock.seek(999);
      expect(clock.elapsed).toBe(200);
    });

    it('refuses a time that is no number, or past the end of a run that never ends', () => {
      const { clock } = createClock({});
      clock.seek(40);
      expect(() => clock.seek(Number.NaN)).toThrow(RangeError);
      expect(() => clock.seek(Number.POSITIVE_INFINITY)).toThrow(RangeError);
      expect(clock.elapsed).toBe(40);
      clock.seek(Number.NEGATIVE_INFINITY);
      expect(clock.elapsed).toBe(0);
    });

    it('refuses a loop that is NaN, declared or set', () => {
      expect(() => createClock({ duration: 100, loop: Number.NaN })).toThrow(RangeError);
      const handle = createClock({ duration: 100, loop: 2 });
      expect(() => { handle.clock.loop = Number.NaN; }).toThrow(RangeError);
      expect(() => handle.declare({ duration: 100, loop: Number.NaN })).toThrow(RangeError);
      expect(handle.clock.loop).toBe(2);
    });

    it('wakes a paused clock for one frame', () => {
      const wake = vi.fn();
      const { clock } = started({});
      clock.onWake(wake);
      clock.seek(50);
      expect(wake).toHaveBeenCalledTimes(1);
      expect(clock.inert).toBe(false);
      clock.sync(16);
      expect(clock.inert).toBe(true);
    });
  });

  describe('seekable: false', () => {
    it('throws on any seek', () => {
      const { clock } = createClock({ seekable: false });
      expect(() => clock.seek(0)).toThrow();
      expect(() => clock.seek(10)).toThrow();
    });

    it('throws on a negative rate, set or ramped', () => {
      const { clock } = createClock({ seekable: false });
      expect(() => {
        clock.rate = -1;
      }).toThrow();
      expect(() => clock.ramp(-1, 100)).toThrow();
    });

    it('still resets to 0 at its declared rate', () => {
      const c = started({ seekable: false, rate: 1 });
      c.clock.sync(500);
      c.clock.rate = 3;
      c.reset();
      expect(c.clock.elapsed).toBe(0);
      expect(c.clock.rate).toBe(1);
    });
  });

  describe('ramp', () => {
    it('moves rate linearly and integrates position', () => {
      const { clock } = started({ rate: 0 });
      clock.ramp(2, 100);
      clock.sync(10); // woken: records the time
      clock.sync(110);
      expect(clock.rate).toBe(2);
      expect(clock.elapsed).toBeCloseTo(100);
      clock.sync(160);
      expect(clock.elapsed).toBeCloseTo(200);
    });

    it('finishes mid-frame and runs on at the new rate', () => {
      const { clock } = started({ rate: 1 });
      clock.ramp(3, 100);
      clock.sync(200);
      expect(clock.rate).toBe(3);
      expect(clock.elapsed).toBeCloseTo(200 + 300);
    });

    it('ends the run where a ramp reaches its end and turns back within one frame', () => {
      const { clock } = started({ rate: 1, duration: 1000 });
      clock.seek(999);
      clock.sync(0);
      clock.ramp(-1, 100);
      clock.sync(60);
      expect(clock.elapsed).toBe(1000);
      expect(clock.ended).toBe(true);
      expect(clock.rate).toBe(0);
    });

    it('stops at the start where a ramp reaches it and turns forward within one frame', () => {
      const { clock } = started({ rate: -1, duration: 1000 });
      clock.seek(1);
      clock.sync(0);
      clock.ramp(1, 100);
      clock.sync(60);
      expect(clock.elapsed).toBe(0);
      expect(clock.rate).toBe(0);
    });

    it('refuses a ramp over a time that is not finite', () => {
      const { clock } = started({ rate: 1 });
      expect(() => clock.ramp(2, Number.POSITIVE_INFINITY)).toThrow(RangeError);
      expect(() => clock.ramp(2, Number.NaN)).toThrow(RangeError);
      expect(clock.rate).toBe(1);
      clock.rate = 0;
      clock.sync(0);
      expect(clock.inert).toBe(true);
    });

    it('is replaced by a rate write', () => {
      const { clock } = started({ rate: 1 });
      clock.ramp(5, 1000);
      clock.rate = 0;
      clock.sync(500);
      expect(clock.elapsed).toBe(0);
    });
  });

  describe('notifications', () => {
    it('subscribe fires on rate, seek and loop changes, not per frame', () => {
      const listener = vi.fn();
      const { clock } = started({ rate: 1, duration: 1000 });
      clock.subscribe(listener);
      clock.sync(16);
      clock.sync(32);
      expect(listener).not.toHaveBeenCalled();
      clock.rate = 2;
      clock.seek(10);
      clock.loop = true;
      expect(listener).toHaveBeenCalledTimes(3);
    });

    it('onWake fires once until the next sync', () => {
      const wake = vi.fn();
      const { clock } = started({});
      clock.onWake(wake);
      clock.rate = 1;
      clock.rate = 2;
      expect(wake).toHaveBeenCalledTimes(1);
      clock.sync(16);
      clock.rate = 0;
      expect(wake).toHaveBeenCalledTimes(2);
    });

    it('onFrame fires after a sync that moved the clock, with elapsed and pass', () => {
      const frame = vi.fn();
      const c = started({ rate: 1, duration: 100, loop: true });
      c.onFrame(frame);
      c.clock.sync(150);
      expect(frame).toHaveBeenCalledWith(150, 1);
      c.clock.rate = 0;
      c.clock.sync(160);
      frame.mockClear();
      c.clock.sync(170);
      expect(frame).not.toHaveBeenCalled();
    });

    it('counts the first frame of a run restarted from onFrame as it ends, as from subscribe', () => {
      for (const via of ['frame', 'subscribe'] as const) {
        const h = started({ duration: 100, rate: 1 });
        let restarted = false;
        const again = (): void => {
          if (!h.clock.ended || restarted) return;
          restarted = true;
          h.restart();
        };
        if (via === 'frame') h.onFrame(again);
        else h.clock.subscribe(again);
        h.clock.sync(120);
        expect(restarted).toBe(true);
        h.clock.sync(136);
        expect(h.clock.elapsed).toBe(16);
      }
    });

    it('onFrame fires once after a seek, though paused', () => {
      const frame = vi.fn();
      const c = started({});
      c.onFrame(frame);
      c.clock.seek(40);
      c.clock.sync(16);
      expect(frame).toHaveBeenCalledWith(40, 0);
    });
  });

  it('rejects a rate that is not a finite number', () => {
    const { clock } = createClock({});
    expect(() => {
      clock.rate = Number.NaN;
    }).toThrow();
    expect(() => {
      clock.rate = Number.POSITIVE_INFINITY;
    }).toThrow();
  });

  describe('duration', () => {
    it('keeps pass and phase when it changes', () => {
      const { clock } = createClock({ duration: 100, loop: 3 });
      clock.seek(150);
      clock.duration = 400;
      expect(clock.pass).toBe(1);
      expect(clock.phase).toBeCloseTo(0.5);
      expect(clock.elapsed).toBeCloseTo(600);
    });

    it('keeps an ended run ended', () => {
      const { clock } = createClock({ duration: 100, start: 'end' });
      clock.duration = 250;
      expect(clock.ended).toBe(true);
      expect(clock.elapsed).toBe(250);
    });

    it('notifies, and wakes the frame loop', () => {
      const { clock } = createClock({ duration: 100 });
      const sub = vi.fn();
      const wake = vi.fn();
      clock.subscribe(sub);
      clock.onWake(wake);
      clock.duration = 200;
      expect(sub).toHaveBeenCalledTimes(1);
      expect(wake).toHaveBeenCalledTimes(1);
    });

    it('rejects a duration that is not positive', () => {
      const { clock } = createClock({ duration: 100 });
      expect(() => {
        clock.duration = 0;
      }).toThrow(RangeError);
      expect(() => createClock({ duration: -1 })).toThrow(RangeError);
    });

    it('reopens at the duration it was changed to', () => {
      const { clock } = createClock({ duration: 100 });
      clock.duration = 300;
      clock.seek(150);
      const position = clockPosition(clock, 100);
      expect(position).toEqual({ elapsed: 150, rate: 0, duration: 300, measured: 300, pass: 0, shownOrigin: 0 });
      const reopened = createClock({ duration: 100 }, position).clock;
      expect(reopened.duration).toBe(300);
      expect(reopened.phase).toBeCloseTo(0.5);
      expect(clockPosition(createClock({ duration: 100 }).clock, 100)).toEqual({
        elapsed: 0,
        rate: 0,
        measured: 100,
        pass: 0,
        shownOrigin: 0,
      });
    });

    it('records an origin other than the declared one', () => {
      const h = createClock({ duration: 100, origin: -20 });
      expect(clockPosition(h.clock, 100, -20)).toEqual({ elapsed: 0, rate: 0, measured: 100, pass: 0, shownOrigin: -20 });
      h.override({ origin: -50 });
      expect(clockPosition(h.clock, 100, -20)).toEqual({
        elapsed: 30,
        rate: 0,
        measured: 100,
        pass: 0,
        shownOrigin: -50,
        origin: -50,
      });
    });
  });

  describe('start', () => {
    it('opens where it is told, clamped to the run', () => {
      expect(createClock({ duration: 100, start: 40 }).clock.elapsed).toBe(40);
      expect(createClock({ duration: 100, start: 400 }).clock.elapsed).toBe(100);
      const end = createClock({ duration: 100, loop: 2, start: 'end' }).clock;
      expect(end.elapsed).toBe(200);
      expect(end.ended).toBe(true);
    });

    it("has no 'end' for a run that never ends", () => {
      expect(() => createClock({ start: 'end' })).toThrow(RangeError);
      expect(() => createClock({ duration: 100, loop: true, start: 'end' })).toThrow(RangeError);
    });

    it("has no 'end' for a run that never ends, reopened from a position", () => {
      expect(() => createClock({ start: 'end' }, { elapsed: 500, rate: 0 })).toThrow(RangeError);
      expect(() => createClock({ start: 'end' }, { elapsed: 50, rate: 0, duration: 100 })).toThrow(RangeError);
    });

    it('is where Reset goes, and gives way to a reopened position', () => {
      const c = createClock({ duration: 100, start: 'end' });
      c.clock.seek(10);
      c.reset();
      expect(c.clock.elapsed).toBe(100);
      expect(
        createClock({ duration: 100, start: 'end' }, { elapsed: 30, rate: 0 }).clock.elapsed,
      ).toBe(30);
    });
  });

  it('checks a reopened position as it checks a seek and a rate', () => {
    expect(() => createClock({ duration: 100 }, { elapsed: Number.NaN, rate: 0 })).toThrow(RangeError);
    expect(() => createClock({ duration: 100 }, { elapsed: 10, rate: Number.NaN })).toThrow(RangeError);
    expect(() => createClock({ seekable: false }, { elapsed: 10, rate: -1 })).toThrow(RangeError);
  });

  describe('speeds', () => {
    it('offers the transport defaults unless told otherwise, sorted', () => {
      expect(createClock({}).clock.speeds).toEqual([0.25, 0.5, 1, 2, 4]);
      expect(createClock({ speeds: [1, 0.125, 0.5] }).clock.speeds).toEqual([0.125, 0.5, 1]);
    });

    it('rejects an empty list or a rate that is not positive', () => {
      expect(() => createClock({ speeds: [] })).toThrow(RangeError);
      expect(() => createClock({ speeds: [1, 0] })).toThrow(RangeError);
    });
  });
});

describe('a subscriber that throws', () => {
  it('does not stop the subscribers after it', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { clock } = createClock({ duration: 100 });
    const heard = vi.fn();
    clock.subscribe(() => {
      throw new Error('boom');
    });
    clock.subscribe(heard);
    expect(() => {
      clock.rate = 1;
    }).not.toThrow();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledTimes(1);
    logged.mockRestore();
  });
});

describe('duration writes through an endless pass', () => {
  it('drop the pass end a seek left, as a declare does', () => {
    const h = createClock({ duration: 100, loop: 3 });
    h.clock.seek(100, 'end');
    expect([h.clock.pass, h.clock.phase]).toEqual([0, 1]);
    h.clock.duration = Number.POSITIVE_INFINITY;
    h.clock.duration = 50;
    expect([h.clock.pass, h.clock.phase]).toEqual([2, 0]);
  });
});

describe("Reset on a clock that opens at its 'end'", () => {
  it('goes to the declared end once a loop toggle makes the run endless', () => {
    const h = createClock({ duration: 1000, start: 'end' });
    h.clock.loop = true;
    h.clock.seek(300);
    h.reset();
    expect([h.clock.elapsed, h.clock.pass, h.clock.phase]).toEqual([1000, 0, 1]);
  });
  it('goes to the declared end under an endless duration write or override', () => {
    const h = createClock({ duration: 1000, loop: 2, start: 'end' });
    h.clock.duration = Number.POSITIVE_INFINITY;
    h.reset();
    expect(h.clock.elapsed).toBe(2000);
    h.clock.duration = 1000;
    h.override({ duration: Number.POSITIVE_INFINITY });
    h.reset();
    expect(h.clock.elapsed).toBe(2000);
  });
  it('refuses a declaration that leaves it no end, and keeps the last one', () => {
    const h = createClock({ duration: 1000, start: 'end' });
    expect(() => h.declare({})).toThrow(RangeError);
    expect(() => h.declare({ duration: 1000, loop: true })).toThrow(RangeError);
    expect(h.clock.duration).toBe(1000);
    h.reset();
    expect(h.clock.elapsed).toBe(1000);
  });
});

describe('a subscriber reacting to a sync', () => {
  it('keeps the end of a pass it seeks to when the run ends', () => {
    const { clock } = started({ duration: 1000, loop: 2, rate: 1 });
    clock.subscribe(() => {
      if (clock.ended) clock.seek(1000, 'end');
    });
    clock.sync(2500);
    expect(clock.elapsed).toBe(1000);
    expect(clock.pass).toBe(0);
    expect(clock.phase).toBe(1);
    expect(clock.inert).toBe(false);
  });

  it('keeps a seek it makes when a ramp settles, and owes it a frame', () => {
    const { clock } = started({ duration: 10_000, rate: 1 });
    clock.ramp(0, 300);
    clock.subscribe(() => {
      if (!clock.ramping) clock.seek(100);
    });
    clock.sync(500);
    expect(clock.elapsed).toBe(100);
    expect(clock.inert).toBe(false);
  });
});

describe('a ramp that turns the clock back within one frame', () => {
  it('ends the run at the end it reaches before turning', () => {
    const { clock } = started({ duration: 1000, rate: 2 });
    clock.sync(450);
    clock.ramp(-2, 400);
    clock.sync(850);
    expect(clock.ended).toBe(true);
    expect(clock.elapsed).toBe(1000);
    expect(clock.rate).toBe(0);
  });

  it('stops at the start it reaches before turning forward', () => {
    const { clock } = started({ duration: 1000, rate: 1 });
    clock.seek(100);
    clock.rate = -2;
    clock.sync(0);
    clock.ramp(2, 400);
    clock.sync(400);
    expect(clock.elapsed).toBe(0);
    expect(clock.rate).toBe(0);
  });
});

describe('a ramp that turns on an end of the run', () => {
  /** A 100 ms run at `from`, moving at `rate`, ramped to `-rate` over 100 ms: it turns at 50 ms, exactly on an end. */
  function turning(from: number, rate: number) {
    const { clock } = started({ duration: 100, rate });
    clock.seek(from);
    clock.sync(0);
    clock.ramp(-rate, 100);
    return clock;
  }

  it.each([
    ['the end', 75, 1, 100],
    ['the start', 25, -1, 0],
  ])('stops on %s whether a frame lands on the turn or passes it', (_, from, rate, end) => {
    const onTurn = turning(from, rate);
    onTurn.sync(50);
    const across = turning(from, rate);
    across.sync(100);
    for (const clock of [onTurn, across]) {
      expect(clock.elapsed).toBe(end);
      expect(clock.rate).toBe(0);
      expect(clock.ramping).toBe(false);
    }
  });
});

describe('clockPosition and a loop set since the declaration', () => {
  it('reopens the run with that loop, in the pass it stood in', () => {
    const spec = { duration: 1000 };
    const { clock } = started({ ...spec, rate: 1 });
    clock.loop = true;
    clock.sync(3500);
    const at = clockPosition(clock, spec.duration, 0, false);
    expect(at.loop).toBe(true);
    const again = createClock(spec, at);
    expect(again.clock.loop).toBe(true);
    expect(again.clock.elapsed).toBe(3500);
    expect(again.clock.pass).toBe(3);
    expect(again.clock.ended).toBe(false);
  });

  it('records no loop for a clock still making its declared passes', () => {
    const { clock } = started({ duration: 1000, loop: 2 });
    expect(clockPosition(clock, 1000, 0, 2).loop).toBeUndefined();
  });
});

describe('clockPosition of a run made endless, through JSON', () => {
  const throughJson = (at: ReturnType<typeof clockPosition>) => JSON.parse(JSON.stringify(at));

  it('reopens endless after a duration write', () => {
    const spec = { duration: 1000 };
    const { clock } = createClock(spec);
    clock.duration = Number.POSITIVE_INFINITY;
    clock.seek(5000);
    const at = throughJson(clockPosition(clock, spec.duration));
    expect(at.duration).toBeNull();
    const back = createClock(spec, at);
    expect([back.clock.duration, back.clock.elapsed]).toEqual([Number.POSITIVE_INFINITY, 5000]);
  });

  it('reopens endless after an override', () => {
    const spec = { duration: 1000 };
    const h = createClock(spec);
    h.override({ duration: Number.POSITIVE_INFINITY });
    h.clock.seek(5000);
    const back = createClock(spec, throughJson(clockPosition(h.clock, spec.duration)));
    expect([back.clock.duration, back.clock.elapsed]).toEqual([Number.POSITIVE_INFINITY, 5000]);
  });

  it('reopens an endless loop', () => {
    const spec = { duration: 1000 };
    const { clock } = createClock(spec);
    clock.loop = Number.POSITIVE_INFINITY;
    clock.seek(5500);
    const at = throughJson(clockPosition(clock, spec.duration));
    expect(at.loop).toBe(true);
    const back = createClock(spec, at);
    expect([back.clock.elapsed, back.clock.pass, back.clock.ended]).toEqual([5500, 5, false]);
  });

  it('still takes a numeric Infinity from a store that keeps one', () => {
    const back = createClock({ duration: 1000 }, { elapsed: 5000, rate: 0, duration: Number.POSITIVE_INFINITY });
    expect(back.clock.elapsed).toBe(5000);
  });
});

describe('clockPosition partway through a ramp', () => {
  it('reopens the ramp, which carries the rate on to its target', () => {
    const { clock } = started({ duration: 10_000 });
    clock.ramp(1, 2000);
    clock.sync(500);
    const at = clockPosition(clock, 10_000);
    expect(at.ramp?.to).toBe(1);
    const again = createClock({ duration: 10_000 }, at).clock;
    expect(again.ramping).toBe(true);
    expect(again.rate).toBe(clock.rate);
    again.sync(0);
    again.sync(2000);
    expect(again.rate).toBe(1);
    expect(again.ramping).toBe(false);
  });
});

describe('a numeric start past every run', () => {
  it('refuses a declaration that leaves it no end, and keeps the last one', () => {
    const h = createClock({ duration: 1000, start: Number.POSITIVE_INFINITY });
    expect(h.clock.elapsed).toBe(1000);
    expect(() => h.declare({})).toThrow(RangeError);
    expect(h.clock.duration).toBe(1000);
    h.reset();
    expect(h.clock.elapsed).toBe(1000);
    h.declare({ duration: 500 });
    h.reset();
    expect(h.clock.elapsed).toBe(500);
  });
});

describe('reset after the run was made longer', () => {
  it('opens a start past the declared end where the clock first opened', () => {
    const h = createClock({ duration: 1000, start: 5000 });
    expect(h.clock.elapsed).toBe(1000);
    h.clock.loop = true;
    h.reset();
    expect(h.clock.elapsed).toBe(1000);
    const endless = createClock({ duration: 1000, start: Number.POSITIVE_INFINITY });
    endless.clock.duration = Number.POSITIVE_INFINITY;
    endless.reset();
    expect(endless.clock.elapsed).toBe(1000);
  });
});

describe('the end of a fractional loop', () => {
  it('reads the phase where the last, partial pass ends', () => {
    const { clock } = started({ duration: 1000, loop: 2.5, rate: 1 });
    clock.sync(5000);
    expect(clock.ended).toBe(true);
    expect([clock.pass, clock.phase]).toEqual([2, 0.5]);
  });
});

describe('restart and the opening rate', () => {
  it('plays a run that opens at its end backward again from its end', () => {
    const h = started({ duration: 1000, start: 'end', rate: -1 });
    h.clock.sync(1200);
    expect(h.clock.ended).toBe(false);
    expect(h.clock.elapsed).toBe(0);
    h.restart();
    expect([h.clock.elapsed, h.clock.rate]).toEqual([1000, -1]);
    // The sync after a stop only records the time.
    h.clock.sync(1300);
    h.clock.sync(1400);
    expect(h.clock.elapsed).toBe(900);
  });

  it('plays a run that opens at 0 backward again from its end', () => {
    const h = started({ duration: 1000, rate: -1 });
    h.restart();
    expect([h.clock.elapsed, h.clock.rate]).toEqual([1000, -1]);
  });

  it.each([
    ['0', 0, 0],
    ['partway', 400, 400],
    ['its end', 'end' as const, 0],
  ])('plays a run declared backward and opened at %s forward when asked to', (_, start, from) => {
    const h = started({ duration: 1000, start, rate: -2 });
    h.restart(1);
    expect([h.clock.elapsed, h.clock.rate]).toEqual([from, 2]);
  });

  it('refuses to restart backward a clock that is not seekable', () => {
    const h = started({ duration: 1000, seekable: false });
    expect(() => h.restart(-1)).toThrow(RangeError);
  });

  it('still plays a forward run that opens at its end from 0', () => {
    const h = started({ duration: 1000, start: 'end', rate: 1 });
    h.restart();
    expect([h.clock.elapsed, h.clock.rate]).toEqual([0, 1]);
  });
});

it('resets a numeric start clamped to the declared end on the end side of the pass', () => {
  const h = createClock({ duration: 1000, start: 5000 });
  h.clock.loop = true;
  h.reset();
  expect(h.clock.elapsed).toBe(1000);
  expect(h.clock.pass).toBe(0);
  expect(h.clock.phase).toBe(1);
});
