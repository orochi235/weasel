import { describe, expect, it, vi } from 'vitest';
import { createScheduler } from './scheduler';

/**
 * Deterministic clock + timer pair. Every `setTimer` call is recorded, so a
 * test can tell a re-arm from a pass that ran off the previous arm.
 */
function harness(startMs = 0) {
  let nowMs = startMs;
  let nextHandle = 1;
  const arms: { cb: () => void; ms: number; handle: number }[] = [];
  const cleared: unknown[] = [];
  const scheduler = createScheduler({
    now: () => nowMs,
    setTimer: (cb, ms) => {
      const handle = nextHandle++;
      arms.push({ cb, ms, handle });
      return handle;
    },
    clearTimer: (handle) => { cleared.push(handle); },
    lookahead: 100,
    interval: 25,
  });
  const latest = () => arms[arms.length - 1];
  return {
    scheduler,
    advanceTo: (t: number) => { nowMs = t; },
    /** Run the most recently armed pass, as its timer would. */
    tick: () => { latest()?.cb(); },
    armCount: () => arms.length,
    armIntervals: () => arms.map((a) => a.ms),
    isStopped: () => cleared.includes(latest()?.handle),
  };
}

describe('createScheduler', () => {
  it('fires an event already due on the next pass', () => {
    const h = harness();
    const fire = vi.fn();
    h.scheduler.start();
    h.scheduler.schedule(0, fire);
    h.tick();
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it('fires an event inside the lookahead window early, with its true time', () => {
    const h = harness();
    const fire = vi.fn();
    h.scheduler.start();
    h.scheduler.schedule(80, fire);   // now=0, lookahead=100 → due
    h.tick();
    expect(fire).toHaveBeenCalledWith(80);
  });

  it('does not fire an event beyond the lookahead window', () => {
    const h = harness();
    const fire = vi.fn();
    h.scheduler.start();
    h.scheduler.schedule(500, fire);
    h.tick();
    expect(fire).not.toHaveBeenCalled();
  });

  it('fires it on a later pass once the window reaches it', () => {
    const h = harness();
    const fire = vi.fn();
    h.scheduler.start();
    h.scheduler.schedule(500, fire);
    h.tick();
    h.advanceTo(450);
    h.tick();
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it('never fires the same event twice', () => {
    const h = harness();
    const fire = vi.fn();
    h.scheduler.start();
    h.scheduler.schedule(10, fire);
    h.tick();
    h.advanceTo(200);
    h.tick();
    h.tick();
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it('fires due events in time order regardless of scheduling order', () => {
    const h = harness();
    const order: number[] = [];
    h.scheduler.start();
    h.scheduler.schedule(50, () => order.push(50));
    h.scheduler.schedule(10, () => order.push(10));
    h.scheduler.schedule(30, () => order.push(30));
    h.tick();
    expect(order).toEqual([10, 30, 50]);
  });

  it('leaves events beyond the horizon queued', () => {
    const h = harness();
    h.scheduler.start();
    h.scheduler.schedule(10, vi.fn());
    h.scheduler.schedule(500, vi.fn());
    h.tick();
    expect(h.scheduler.pending()).toBe(1);
  });

  it('cancels pending events by key without touching others', () => {
    const h = harness();
    const kept = vi.fn();
    const dropped = vi.fn();
    h.scheduler.start();
    h.scheduler.schedule(10, kept, 'keep');
    h.scheduler.schedule(10, dropped, 'drop');
    h.scheduler.cancelKey('drop');
    h.tick();
    expect(kept).toHaveBeenCalledTimes(1);
    expect(dropped).not.toHaveBeenCalled();
  });

  it('arms the timer once on start(), at the configured interval', () => {
    const h = harness();
    h.scheduler.start();
    expect(h.armIntervals()).toEqual([25]);
  });

  it('ignores a second start()', () => {
    const h = harness();
    h.scheduler.start();
    h.scheduler.start();
    expect(h.armCount()).toBe(1);
  });

  it('re-arms itself after every pass, at the configured interval', () => {
    const h = harness();
    h.scheduler.start();
    h.tick();
    h.tick();
    expect(h.armIntervals()).toEqual([25, 25, 25]);
  });

  it('stops the timer on stop()', () => {
    const h = harness();
    h.scheduler.start();
    h.scheduler.stop();
    expect(h.isStopped()).toBe(true);
  });

  it('does not re-arm when a pass already in flight runs after stop()', () => {
    const h = harness();
    h.scheduler.start();
    h.scheduler.stop();
    h.tick();
    expect(h.armCount()).toBe(1);
  });

  it('arms again on a start() after a stop()', () => {
    const h = harness();
    h.scheduler.start();
    h.scheduler.stop();
    h.scheduler.start();
    expect(h.armCount()).toBe(2);
  });

  it('counts queued events as pending', () => {
    const h = harness();
    h.scheduler.start();
    expect(h.scheduler.pending()).toBe(0);
    h.scheduler.schedule(500, vi.fn());
    h.scheduler.schedule(600, vi.fn());
    expect(h.scheduler.pending()).toBe(2);
  });

  it('drops fired events from the pending count', () => {
    const h = harness();
    h.scheduler.start();
    h.scheduler.schedule(10, vi.fn());
    h.tick();
    expect(h.scheduler.pending()).toBe(0);
  });

  it("counts a callback's unfired siblings as pending, less one it canceled", () => {
    const h = harness();
    const seen: number[] = [];
    h.scheduler.start();
    h.scheduler.schedule(10, () => {
      seen.push(h.scheduler.pending());
      h.scheduler.cancelKey('k');
      seen.push(h.scheduler.pending());
    });
    h.scheduler.schedule(10, vi.fn());
    h.scheduler.schedule(10, vi.fn(), 'k');
    h.tick();
    expect(seen).toEqual([2, 1]);
    expect(h.scheduler.pending()).toBe(0);
  });

  it('drops cancelled events from the pending count', () => {
    const h = harness();
    h.scheduler.schedule(500, vi.fn(), 'k');
    h.scheduler.cancelKey('k');
    expect(h.scheduler.pending()).toBe(0);
  });

  it('empties the queue on clear() without stopping the timer', () => {
    const h = harness();
    const fire = vi.fn();
    h.scheduler.start();
    h.scheduler.schedule(500, fire);
    h.scheduler.clear();
    expect(h.scheduler.pending()).toBe(0);
    h.advanceTo(500);
    h.tick();
    expect(fire).not.toHaveBeenCalled();
    expect(h.armCount()).toBe(2);
  });

  it('does not replay events missed while stopped, once cleared', () => {
    const h = harness();
    const fire = vi.fn();
    h.scheduler.start();
    h.scheduler.schedule(100, fire);
    h.scheduler.stop();
    h.advanceTo(5000);
    h.scheduler.clear();
    h.scheduler.start();
    h.tick();
    expect(fire).not.toHaveBeenCalled();
  });

  it('keeps running when one callback throws', () => {
    const h = harness();
    const after = vi.fn();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    h.scheduler.start();
    h.scheduler.schedule(10, () => { throw new Error('boom'); });
    h.scheduler.schedule(20, after);
    h.tick();
    expect(after).toHaveBeenCalledTimes(1);
  });

  it('reports an async callback that rejects as it reports one that throws, and fires the rest', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const h = harness();
    const after = vi.fn();
    const boom = new Error('load failed');
    h.scheduler.start();
    h.scheduler.schedule(0, async () => { throw boom; });
    h.scheduler.schedule(1, after);
    h.tick();
    expect(after).toHaveBeenCalled();
    await Promise.resolve();
    await Promise.resolve();
    expect(error).toHaveBeenCalledWith('@weasel-js/audio scheduler: callback rejected', boom);
    error.mockRestore();
  });

  it('reports an async onLate that rejects', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const boom = new Error('late');
    const clock = { now: 0, pass: (): void => {} };
    const scheduler = createScheduler({
      now: () => clock.now,
      setTimer: (cb) => { clock.pass = cb; return 1; },
      clearTimer: () => {},
      onLate: async () => { throw boom; },
    });
    const fired = vi.fn();
    scheduler.start();
    scheduler.schedule(500, fired);
    clock.now = 1000;
    clock.pass();
    expect(fired).toHaveBeenCalledWith(500);
    await Promise.resolve();
    await Promise.resolve();
    expect(error).toHaveBeenCalledWith('@weasel-js/audio scheduler: onLate rejected', boom);
    error.mockRestore();
  });

  it('re-arms even when a callback throws', () => {
    const h = harness();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    h.scheduler.start();
    h.scheduler.schedule(10, () => { throw new Error('boom'); });
    h.tick();
    expect(h.armCount()).toBe(2);
  });
  describe('an event already inside the window when scheduled', () => {
    const endOfTask = (): Promise<void> => Promise.resolve();

    it('fires at the end of the task, without waiting for a pass', async () => {
      const h = harness();
      const fire = vi.fn();
      h.scheduler.start();
      h.scheduler.schedule(10, fire);
      await endOfTask();
      expect(fire).toHaveBeenCalledWith(10);
    });

    it('fires everything scheduled in the same task in time order, as a pass would', async () => {
      const h = harness();
      const order: number[] = [];
      h.scheduler.start();
      h.scheduler.schedule(50, () => order.push(50));
      h.scheduler.schedule(10, () => order.push(10));
      h.scheduler.schedule(30, () => order.push(30));
      await endOfTask();
      expect(order).toEqual([10, 30, 50]);
    });

    it('fires an earlier event the window has reached since the last pass first', async () => {
      const h = harness();
      const order: number[] = [];
      h.scheduler.start();
      h.scheduler.schedule(110, () => order.push(110));
      h.tick();                          // horizon 100: not yet
      await endOfTask();
      expect(order).toEqual([]);
      h.advanceTo(20);
      h.scheduler.schedule(115, () => order.push(115));
      await endOfTask();
      expect(order).toEqual([110, 115]);
    });

    it('is not fired again by the next pass', async () => {
      const h = harness();
      const fire = vi.fn();
      h.scheduler.start();
      h.scheduler.schedule(10, fire);
      await endOfTask();
      h.tick();
      expect(fire).toHaveBeenCalledTimes(1);
      expect(h.scheduler.pending()).toBe(0);
    });

    it('leaves an event beyond the window for a pass', async () => {
      const h = harness();
      const fire = vi.fn();
      h.scheduler.start();
      h.scheduler.schedule(500, fire);
      await endOfTask();
      expect(fire).not.toHaveBeenCalled();
      expect(h.scheduler.pending()).toBe(1);
    });

    it('fires an event whose time has already passed', async () => {
      const h = harness(1000);
      const fire = vi.fn();
      h.scheduler.start();
      h.scheduler.schedule(200, fire);
      await endOfTask();
      expect(fire).toHaveBeenCalledWith(200);
    });

    it('does not fire what was cancelled later in the same task', async () => {
      const h = harness();
      const fire = vi.fn();
      h.scheduler.start();
      h.scheduler.schedule(10, fire, 'k');
      h.scheduler.cancelKey('k');
      await endOfTask();
      expect(fire).not.toHaveBeenCalled();
    });

    it('does not fire while the scheduler is stopped', async () => {
      const h = harness();
      const never = vi.fn();
      const stopped = vi.fn();
      h.scheduler.schedule(10, never);
      await endOfTask();
      h.scheduler.start();
      h.scheduler.schedule(10, stopped);
      h.scheduler.stop();
      await endOfTask();
      expect(never).not.toHaveBeenCalled();
      expect(stopped).not.toHaveBeenCalled();
      expect(h.scheduler.pending()).toBe(2);
    });

    it('queues one flush per task however many events are scheduled', () => {
      const spy = vi.spyOn(globalThis, 'queueMicrotask');
      const h = harness();
      h.scheduler.start();
      for (let i = 0; i < 5; i += 1) h.scheduler.schedule(i, vi.fn());
      expect(spy).toHaveBeenCalledTimes(1);
      spy.mockRestore();
    });

    it('fires an event a pass callback schedules without waiting for the next pass', async () => {
      const h = harness();
      const inner = vi.fn();
      h.scheduler.start();
      h.scheduler.schedule(10, () => h.scheduler.schedule(20, inner));
      h.tick();
      await endOfTask();
      expect(inner).toHaveBeenCalledWith(20);
    });
  });

  it('keeps one timer when a callback stops and starts it again', () => {
    const h = harness();
    h.scheduler.start();
    h.scheduler.schedule(0, () => { h.scheduler.stop(); h.scheduler.start(); });
    h.tick();
    // The restart armed the next pass; the pass it ran in must not arm another.
    expect(h.armCount()).toBe(2);
  });
});

describe('createScheduler stopping and clearing mid-batch', () => {
  it('a callback that stops the scheduler leaves its due siblings unfired, back in the queue', () => {
    const h = harness();
    const second = vi.fn();
    h.scheduler.start();
    h.scheduler.schedule(10, () => h.scheduler.stop());
    h.scheduler.schedule(20, second);
    h.tick();
    expect(second).not.toHaveBeenCalled();
    expect(h.scheduler.pending()).toBe(1);
    h.scheduler.start();
    h.tick();
    expect(second).toHaveBeenCalledWith(20);
  });

  it('keeps booking order among tied events across a stop from inside the batch', () => {
    const h = harness();
    const order: string[] = [];
    h.scheduler.start();
    h.scheduler.schedule(10, () => {
      order.push('A');
      h.scheduler.schedule(10, () => order.push('C'));
      h.scheduler.stop();
    });
    h.scheduler.schedule(10, () => order.push('B'));
    h.tick();
    h.scheduler.start();
    h.tick();
    expect(order).toEqual(['A', 'B', 'C']);
  });

  it('puts a batch of a few hundred thousand entries back whole when its first callback stops', () => {
    const h = harness();
    let fired = 0;
    const fire = (): void => { fired += 1; };
    const COUNT = 300_000;
    h.scheduler.start();
    h.scheduler.schedule(0, () => h.scheduler.stop());
    for (let i = 0; i < COUNT; i += 1) h.scheduler.schedule(1, fire, undefined, { reportLate: false });
    h.tick();
    expect(h.scheduler.pending()).toBe(COUNT);
    h.scheduler.start();
    // Fired in time linear in the batch: taking each from the front of an array this large is a copy per entry.
    h.tick();
    expect(fired).toBe(COUNT);
  });

  it('a callback that stops and clears fires nothing more, and a later start finds nothing', () => {
    const h = harness();
    const second = vi.fn();
    h.scheduler.start();
    h.scheduler.schedule(10, () => { h.scheduler.stop(); h.scheduler.clear(); });
    h.scheduler.schedule(20, second);
    h.tick();
    expect(h.scheduler.pending()).toBe(0);
    h.scheduler.start();
    h.tick();
    expect(second).not.toHaveBeenCalled();
  });

  it('a callback that clears drops its unfired siblings', () => {
    const h = harness();
    const second = vi.fn();
    h.scheduler.start();
    h.scheduler.schedule(10, () => h.scheduler.clear());
    h.scheduler.schedule(20, second);
    h.tick();
    expect(second).not.toHaveBeenCalled();
  });
});

describe('createScheduler canceling mid-batch', () => {
  it('a callback that cancels a key drops a sibling under it that came due alongside', () => {
    const h = harness();
    const second = vi.fn();
    const other = vi.fn();
    h.scheduler.start();
    h.scheduler.schedule(10, () => h.scheduler.cancelKey('k'));
    h.scheduler.schedule(20, second, 'k');
    h.scheduler.schedule(30, other, 'j');
    h.tick();
    expect(second).not.toHaveBeenCalled();
    expect(other).toHaveBeenCalledWith(30);
    expect(h.scheduler.pending()).toBe(0);
  });

  it("a callback that runs a sibling's own cancel keeps it from firing", () => {
    const h = harness();
    const second = vi.fn();
    h.scheduler.start();
    let cancelSecond = (): void => {};
    h.scheduler.schedule(10, () => cancelSecond());
    cancelSecond = h.scheduler.schedule(20, second);
    h.tick();
    expect(second).not.toHaveBeenCalled();
  });

  it('a canceled sibling is not put back in the queue by a stop that follows', () => {
    const h = harness();
    const second = vi.fn();
    h.scheduler.start();
    h.scheduler.schedule(10, () => { h.scheduler.cancelKey('k'); h.scheduler.stop(); });
    h.scheduler.schedule(20, second, 'k');
    h.tick();
    expect(h.scheduler.pending()).toBe(0);
    h.scheduler.start();
    h.tick();
    expect(second).not.toHaveBeenCalled();
  });

  it('an onLate that cancels the late event keeps it from firing', () => {
    const fired = vi.fn();
    const clock = { now: 0, pass: (): void => {} };
    let cancel = (): void => {};
    const scheduler = createScheduler({
      now: () => clock.now,
      setTimer: (cb) => { clock.pass = cb; return 1; },
      clearTimer: () => { clock.pass = () => {}; },
      onLate: () => cancel(),
    });
    scheduler.start();
    cancel = scheduler.schedule(500, fired);
    clock.now = 1000;
    clock.pass();
    expect(fired).not.toHaveBeenCalled();
  });
});

describe('createScheduler on a timer whose handle is null', () => {
  function nullTimer() {
    let armed: (() => void) | null = null;
    let arms = 0;
    const scheduler = createScheduler({
      now: () => 0,
      setTimer: (cb) => { armed = cb; arms += 1; return null; },
      clearTimer: (h) => { if (h === null) armed = null; },
    });
    return { scheduler, fire: () => armed?.(), arms: () => arms, isArmed: () => armed !== null };
  }

  it('stop clears the armed timer, so nothing fires while stopped', () => {
    const t = nullTimer();
    const fire = vi.fn();
    t.scheduler.start();
    t.scheduler.schedule(500, fire);
    t.scheduler.stop();
    expect(t.isArmed()).toBe(false);
  });

  it('a stale timer that survives a stop and start neither fires nor re-arms', () => {
    let stale: (() => void) | null = null;
    let arms = 0;
    const fire = vi.fn();
    const scheduler = createScheduler({
      now: () => 0,
      setTimer: (cb) => { arms += 1; if (arms === 1) stale = cb; return null; },
      clearTimer: () => {},
    });
    scheduler.start();
    scheduler.schedule(50, fire, undefined, { reportLate: false });
    scheduler.stop();
    scheduler.start();
    const armed = arms;
    stale!();
    expect(fire).not.toHaveBeenCalled();
    expect(arms).toBe(armed);
  });
});

describe('createScheduler yielding from a flush', () => {
  it('picks up a booking made from a nested flush in a new task, so a timer runs between them', async () => {
    const h = harness();
    const fired: number[] = [];
    h.scheduler.start();
    const book = (when: number): void => {
      h.scheduler.schedule(when, (w) => {
        fired.push(w);
        h.advanceTo(w);
        if (fired.length < 50) book(w + 10);
      });
    };
    book(10);
    for (let i = 0; i < 10; i++) await Promise.resolve();
    // A flush fired the first and a nested one the second; its booking waits for a zero-delay pass.
    expect(fired).toEqual([10, 20]);
    expect(h.armIntervals().at(-1)).toBe(0);
    h.tick();
    expect(fired).toEqual([10, 20, 30]);
  });

  it('arms the zero-delay pass once for several bookings from a nested flush, replacing the interval timer', async () => {
    const h = harness();
    h.scheduler.start();
    h.scheduler.schedule(10, () => {
      h.scheduler.schedule(15, () => {
        h.scheduler.schedule(20, vi.fn());
        h.scheduler.schedule(30, vi.fn());
      });
    });
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(h.armIntervals()).toEqual([25, 0]);
    expect(h.isStopped()).toBe(false);
  });
});

/** Let the microtasks queued so far run, as the end of the task would. */
const microtasks = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe('createScheduler flushing across a stop', () => {
  it('drops the flush a stop left queued, so a start in the same task waits for its first pass', async () => {
    const h = harness();
    const fire = vi.fn();
    h.scheduler.start();
    h.scheduler.schedule(0, fire);
    h.scheduler.stop();
    h.scheduler.start();
    await microtasks();
    expect(fire).not.toHaveBeenCalled();
    h.tick();
    expect(fire).toHaveBeenCalledWith(0);
  });

  it('still flushes a booking made after the restart', async () => {
    const h = harness();
    const fire = vi.fn();
    h.scheduler.start();
    h.scheduler.schedule(0, vi.fn());
    h.scheduler.stop();
    h.scheduler.start();
    h.scheduler.schedule(5, fire);
    await microtasks();
    expect(fire).toHaveBeenCalledWith(5);
  });
});

describe('createScheduler bounding flushes by task', () => {
  it('yields to a timer pass when an async callback keeps rebooking after an await', async () => {
    const h = harness();
    const fired: number[] = [];
    h.scheduler.start();
    const book = (when: number): void => {
      h.scheduler.schedule(when, async (w) => {
        fired.push(w);
        await Promise.resolve();
        if (fired.length < 50) book(w + 1);
      });
    };
    book(10);
    for (let i = 0; i < 40; i++) await Promise.resolve();
    expect(fired).toEqual([10, 11]);
    expect(h.armIntervals().at(-1)).toBe(0);
    h.tick();
    for (let i = 0; i < 40; i++) await Promise.resolve();
    expect(fired).toEqual([10, 11, 12, 13, 14]);
  });

  it('makes a third separate booking inside one interval wait for the zero-delay pass', async () => {
    const h = harness();
    const fired: number[] = [];
    h.scheduler.start();
    for (const when of [1, 2, 3]) {
      h.scheduler.schedule(when, (w) => fired.push(w));
      await microtasks();
    }
    expect(fired).toEqual([1, 2]);
    expect(h.armIntervals().at(-1)).toBe(0);
    h.tick();
    expect(fired).toEqual([1, 2, 3]);
  });
});

describe('createScheduler canFire', () => {
  function gated() {
    const gate = { open: true };
    let pass: () => void = () => {};
    const scheduler = createScheduler({
      now: () => 0,
      setTimer: (cb) => { pass = cb; return 1; },
      clearTimer: () => {},
      canFire: () => gate.open,
    });
    return { gate, scheduler, tick: () => pass() };
  }

  it('fires nothing while it refuses, and keeps every event queued', async () => {
    const g = gated();
    const fire = vi.fn();
    g.scheduler.start();
    g.scheduler.schedule(0, fire);
    g.gate.open = false;
    await microtasks();
    g.tick();
    expect(fire).not.toHaveBeenCalled();
    expect(g.scheduler.pending()).toBe(1);
  });

  it('stops a batch at the callback that closed it, leaving the rest queued in order', () => {
    const g = gated();
    const order: string[] = [];
    g.scheduler.start();
    g.scheduler.schedule(1, () => { order.push('A'); g.gate.open = false; });
    g.scheduler.schedule(2, () => order.push('B'));
    g.scheduler.schedule(2, () => order.push('C'));
    g.tick();
    expect(order).toEqual(['A']);
    expect(g.scheduler.pending()).toBe(2);
    g.gate.open = true;
    g.tick();
    expect(order).toEqual(['A', 'B', 'C']);
  });
});

describe('createScheduler timing', () => {
  it('refuses a lookahead or interval it could not run with', () => {
    const base = { now: () => 0, setTimer: () => 1, clearTimer: () => {} };
    for (const bad of [
      { lookahead: Number.NaN }, { lookahead: -1 }, { interval: 0 }, { interval: Number.NaN },
      { interval: Number.POSITIVE_INFINITY }, { interval: 2 ** 31 },
      { lookahead: 0 }, { lookahead: 20 }, { lookahead: 50, interval: 50 }, { interval: 100 },
    ]) {
      expect(() => createScheduler({ ...base, ...bad })).toThrow(RangeError);
    }
    expect(() => createScheduler({ ...base, lookahead: 2 ** 31, interval: 2 ** 31 - 1 })).not.toThrow();
    expect(() => createScheduler({ ...base, lookahead: 2, interval: 1 })).not.toThrow();
  });
});
