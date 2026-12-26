import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTickTimer } from './tickTimer';
import { stubWorkerGlobals } from './testing/fakeWorker';

// jsdom cannot throttle a timer, so nothing here shows a hidden tab being
// survived. These pin what wakes the callback and what teardown stops.

describe('createTickTimer without a Worker', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('falls back to setTimeout', () => {
    vi.useFakeTimers();
    const timer = createTickTimer();
    const cb = vi.fn();
    timer.setTimer(cb, 25);
    vi.advanceTimersByTime(24);
    expect(cb).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('clears a fallback timer', () => {
    vi.useFakeTimers();
    const timer = createTickTimer();
    const cb = vi.fn();
    timer.clearTimer(timer.setTimer(cb, 25));
    vi.advanceTimersByTime(100);
    expect(cb).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('leaves no timer live after dispose', () => {
    vi.useFakeTimers();
    const timer = createTickTimer();
    timer.setTimer(vi.fn(), 25);
    timer.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('createTickTimer with a Worker', () => {
  let env: ReturnType<typeof stubWorkerGlobals>;
  afterEach(() => { env.restore(); vi.useRealTimers(); });

  it('spawns one worker from a JavaScript blob', () => {
    env = stubWorkerGlobals();
    createTickTimer();
    expect(env.workers).toHaveLength(1);
    expect(env.workers[0].url).toBe('blob:fake/1');
    expect(env.scripts).toHaveLength(1);
  });

  it('books the delay in the worker, not on a main-thread timer', () => {
    env = stubWorkerGlobals();
    vi.useFakeTimers();
    const timer = createTickTimer();
    const before = performance.timeOrigin + performance.now();
    timer.setTimer(vi.fn(), 25);
    expect(env.workers[0].posted).toHaveLength(1);
    const { ms, at } = env.workers[0].posted[0] as { ms: number; at: number };
    expect(ms).toBe(25);
    expect(at).toBeGreaterThanOrEqual(before);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('runs the callback when the worker replies, once', () => {
    env = stubWorkerGlobals();
    const timer = createTickTimer();
    const cb = vi.fn();
    timer.setTimer(cb, 25);
    const worker = env.workers[0];
    const { id } = worker.posted[0] as { id: number; ms: number };
    expect(cb).not.toHaveBeenCalled();
    worker._reply(id);
    worker._reply(id);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('runs only the callback whose id came back', () => {
    env = stubWorkerGlobals();
    const timer = createTickTimer();
    const first = vi.fn();
    const second = vi.fn();
    timer.setTimer(first, 25);
    timer.setTimer(second, 50);
    const worker = env.workers[0];
    worker._reply((worker.posted[1] as { id: number }).id);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('ignores a reply that was already in flight when the timer was cleared', () => {
    env = stubWorkerGlobals();
    const timer = createTickTimer();
    const cb = vi.fn();
    const handle = timer.setTimer(cb, 25);
    const worker = env.workers[0];
    const { id } = worker.posted[0] as { id: number };
    timer.clearTimer(handle);
    worker._reply(id);
    expect(cb).not.toHaveBeenCalled();
  });

  it('tells the worker to drop a cleared timer', () => {
    env = stubWorkerGlobals();
    const timer = createTickTimer();
    const handle = timer.setTimer(vi.fn(), 25);
    timer.clearTimer(handle);
    const worker = env.workers[0];
    const { id } = worker.posted[0] as { id: number };
    expect(worker.posted[1]).toEqual({ id });
  });

  it('terminates the worker and revokes its URL on dispose', () => {
    env = stubWorkerGlobals();
    const timer = createTickTimer();
    const cb = vi.fn();
    timer.setTimer(cb, 25);
    const worker = env.workers[0];
    const { id } = worker.posted[0] as { id: number };
    timer.dispose();
    expect(worker.terminated).toBe(true);
    expect(env.revoked).toEqual([worker.url]);
    worker._reply(id);
    expect(cb).not.toHaveBeenCalled();
  });

  it('moves pending timers onto setTimeout when the worker fails to load', () => {
    env = stubWorkerGlobals();
    vi.useFakeTimers();
    const timer = createTickTimer();
    const cb = vi.fn();
    timer.setTimer(cb, 25);
    env.workers[0]._fail();
    expect(env.workers[0].terminated).toBe(true);
    vi.advanceTimersByTime(25);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('re-arms a failed worker\'s timers for the time they had left', () => {
    env = stubWorkerGlobals();
    vi.useFakeTimers();
    const timer = createTickTimer();
    const cb = vi.fn();
    timer.setTimer(cb, 25);
    vi.advanceTimersByTime(20);
    env.workers[0]._fail();
    vi.advanceTimersByTime(5);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('books later timers on setTimeout once the worker has failed', () => {
    env = stubWorkerGlobals();
    vi.useFakeTimers();
    const timer = createTickTimer();
    env.workers[0]._fail();
    const cb = vi.fn();
    timer.setTimer(cb, 25);
    expect(env.workers[0].posted).toHaveLength(0);
    vi.advanceTimersByTime(25);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('falls back to setTimeout when constructing the worker throws', () => {
    env = stubWorkerGlobals();
    vi.stubGlobal('Worker', function RefusedWorker() {
      throw new Error('SecurityError: refused by Content-Security-Policy');
    });
    vi.useFakeTimers();
    const timer = createTickTimer();
    const cb = vi.fn();
    timer.setTimer(cb, 25);
    vi.advanceTimersByTime(25);
    expect(cb).toHaveBeenCalledTimes(1);
    expect(env.revoked).toEqual(['blob:fake/1']);
  });
});

describe('the tick worker script', () => {
  let env: ReturnType<typeof stubWorkerGlobals>;
  afterEach(() => { env.restore(); vi.useRealTimers(); });

  /** Evaluates the script the timer actually ships, in a stand-in worker scope
   *  whose timers are vitest's. */
  function bootScript() {
    env = stubWorkerGlobals();
    createTickTimer();
    const self = {
      onmessage: null as ((e: { data: unknown }) => void) | null,
      postMessage: vi.fn(),
    };
    vi.useFakeTimers();
    new Function('self', env.scripts[0])(self);
    return { send: (data: unknown) => self.onmessage?.({ data }), replies: self.postMessage };
  }

  it('posts a timer id back once its delay has passed', () => {
    const w = bootScript();
    w.send({ id: 7, ms: 25 });
    vi.advanceTimersByTime(24);
    expect(w.replies).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(w.replies).toHaveBeenCalledWith(7);
    expect(w.replies).toHaveBeenCalledTimes(1);
  });

  it('waits only what is left of a delay its startup and the message already spent', () => {
    const w = bootScript();
    w.send({ id: 7, ms: 100, at: performance.timeOrigin + performance.now() - 60 });
    vi.advanceTimersByTime(25);
    expect(w.replies).not.toHaveBeenCalled();
    vi.advanceTimersByTime(20);
    expect(w.replies).toHaveBeenCalledWith(7);
    w.send({ id: 8, ms: 10, at: performance.timeOrigin + performance.now() - 500 });
    vi.advanceTimersByTime(0);
    expect(w.replies).toHaveBeenCalledWith(8);
  });

  it('never posts a cleared timer', () => {
    const w = bootScript();
    w.send({ id: 7, ms: 25 });
    w.send({ id: 7 });
    vi.advanceTimersByTime(100);
    expect(w.replies).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('createTickTimer delays past the timer limit', () => {
  const LIMIT = 2 ** 31 - 1;
  afterEach(() => { vi.useRealTimers(); });

  it.each([Infinity, LIMIT * 2])('never fires a fallback timer early for %s', (ms) => {
    vi.useFakeTimers();
    const cb = vi.fn();
    createTickTimer().setTimer(cb, ms);
    vi.advanceTimersByTime(LIMIT + 1);
    expect(cb).not.toHaveBeenCalled();
    if (ms !== Infinity) {
      vi.advanceTimersByTime(ms - LIMIT - 1);
      expect(cb).toHaveBeenCalledTimes(1);
    }
  });

  it.each([Infinity, LIMIT * 2])('never posts back early from the worker for %s', (ms) => {
    const env = stubWorkerGlobals();
    vi.useFakeTimers();
    try {
      createTickTimer();
      const replies: unknown[] = [];
      const self: { onmessage: ((e: { data: unknown }) => void) | null; postMessage(id: unknown): void } = {
        onmessage: null,
        postMessage: (id) => { replies.push(id); },
      };
      new Function('self', env.scripts[0])(self);
      self.onmessage!({ data: { id: 1, ms } });
      vi.advanceTimersByTime(LIMIT + 1);
      expect(replies).toEqual([]);
      if (ms !== Infinity) {
        vi.advanceTimersByTime(ms - LIMIT - 1);
        expect(replies).toEqual([1]);
      }
    } finally {
      env.restore();
    }
  });
});

describe('createTickTimer worker chunks that wake late', () => {
  it('posts back at once when a chunk wakes past the deadline, without waiting out the nominal rest', () => {
    const env = stubWorkerGlobals();
    try {
      createTickTimer();
      const LIMIT = 2 ** 31 - 1;
      const DAY = 86_400_000;
      const armed: { cb: () => void; ms: number }[] = [];
      const replies: unknown[] = [];
      const self = { onmessage: null as ((e: { data: unknown }) => void) | null, postMessage: (id: unknown) => { replies.push(id); } };
      const setTimer = (cb: () => void, ms: number) => { armed.push({ cb, ms }); return armed.length; };
      const clock = { timeOrigin: 0, ms: 0, now: () => clock.ms };
      new Function('self', 'setTimeout', 'clearTimeout', 'performance', env.scripts[0])(self, setTimer, () => {}, clock);
      self.onmessage!({ data: { id: 1, ms: 30 * DAY, at: 0 } });
      expect(armed.map((a) => a.ms)).toEqual([LIMIT]);
      // The first chunk's task could not run for days, and runs after the deadline.
      clock.ms = 31 * DAY;
      armed[0]!.cb();
      expect(replies).toEqual([1]);
      expect(armed).toHaveLength(1);
    } finally {
      env.restore();
    }
  });

  it('waits only what the clock says is left after a chunk that ran a little late', () => {
    const env = stubWorkerGlobals();
    try {
      createTickTimer();
      const LIMIT = 2 ** 31 - 1;
      const DAY = 86_400_000;
      const armed: { cb: () => void; ms: number }[] = [];
      const self = { onmessage: null as ((e: { data: unknown }) => void) | null, postMessage: vi.fn() };
      const setTimer = (cb: () => void, ms: number) => { armed.push({ cb, ms }); return armed.length; };
      const clock = { timeOrigin: 0, ms: 0, now: () => clock.ms };
      new Function('self', 'setTimeout', 'clearTimeout', 'performance', env.scripts[0])(self, setTimer, () => {}, clock);
      self.onmessage!({ data: { id: 1, ms: 30 * DAY, at: 0 } });
      clock.ms = LIMIT + DAY;
      armed[0]!.cb();
      expect(armed[1]!.ms).toBe(30 * DAY - LIMIT - DAY);
      expect(self.postMessage).not.toHaveBeenCalled();
    } finally {
      env.restore();
    }
  });
});

describe('createTickTimer rounding what is left of a delay', () => {
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

  it('rounds the fallback wait up, so a truncating timer cannot wake early', () => {
    const delays: number[] = [];
    vi.spyOn(globalThis, 'setTimeout').mockImplementation(((_: () => void, ms: number) => {
      delays.push(Math.trunc(ms));
      return 0;
    }) as never);
    const now = vi.spyOn(performance, 'now');
    now.mockReturnValueOnce(1000).mockReturnValueOnce(1000.2);
    createTickTimer().setTimer(vi.fn(), 25);
    // 24.8 ms were left; a browser would truncate that to 24 and wake 0.8 ms early.
    expect(delays).toEqual([25]);
  });

  it('rounds the worker wait up, so a truncating timer cannot wake early', () => {
    const env = stubWorkerGlobals();
    try {
      createTickTimer();
      const delays: number[] = [];
      const self = { onmessage: null as ((e: { data: unknown }) => void) | null, postMessage: vi.fn() };
      const truncating = (_: () => void, ms: number) => { delays.push(Math.trunc(ms)); return 0; };
      const clock = { timeOrigin: 0, now: () => 1000.2 };
      new Function('self', 'setTimeout', 'clearTimeout', 'performance', env.scripts[0])(self, truncating, () => {}, clock);
      self.onmessage!({ data: { id: 1, ms: 25, at: 1000 } });
      expect(delays).toEqual([25]);
    } finally {
      env.restore();
    }
  });
});

describe('createTickTimer after dispose', () => {
  let env: ReturnType<typeof stubWorkerGlobals> | undefined;
  afterEach(() => { env?.restore(); env = undefined; vi.useRealTimers(); });

  it('books nothing on the fallback and never runs the callback', () => {
    vi.useFakeTimers();
    const timer = createTickTimer();
    timer.dispose();
    const cb = vi.fn();
    const handle = timer.setTimer(cb, 25);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(100);
    expect(cb).not.toHaveBeenCalled();
    expect(() => timer.clearTimer(handle)).not.toThrow();
  });

  it('books nothing with a worker, and arms no main-thread timer', () => {
    env = stubWorkerGlobals();
    vi.useFakeTimers();
    const timer = createTickTimer();
    timer.dispose();
    const cb = vi.fn();
    timer.setTimer(cb, 25);
    expect(env.workers[0].posted).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(100);
    expect(cb).not.toHaveBeenCalled();
  });

  it('runs nothing a callback books after disposing the timer from inside itself', () => {
    env = stubWorkerGlobals();
    vi.useFakeTimers();
    const timer = createTickTimer();
    const late = vi.fn();
    timer.setTimer(() => {
      timer.dispose();
      timer.setTimer(late, 10);
    }, 25);
    const worker = env.workers[0];
    worker._reply((worker.posted[0] as { id: number }).id);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(100);
    expect(late).not.toHaveBeenCalled();
  });
});
