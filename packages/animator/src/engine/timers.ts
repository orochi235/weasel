import { kit, mix, patch, type Handle, type Mix } from '@msb235/blits';

/** What a timer wakes: anything with a place in the order a frame ticks in. */
export interface Timed {
  /** Its timer, cued the first time it waits and kept until it leaves. */
  timer?: Handle<unknown>;
  /** Orders two woken in one frame: the lower first. */
  seq: number;
}

/** Things waiting for their own clocks, each on a silent blits voice whose `due` mark is the time
 *  its wait ends: blits' timer, its clock the waiting thing's less what it waits for. */
export interface Timers<T extends Timed> {
  /** Wakes `t` once its clock has run `left` more ms at `rate`, above 0; at once for `left` 0. */
  arm(t: T, left: number, rate: number): void;
  /** `t` waits for nothing until armed again. */
  disarm(t: T): void;
  /** Takes `t`'s timer out of blits: it has left. */
  drop(t: T): void;
  /** Everything armed whose `due` has come since the last call, in `seq` order, disarmed. */
  due(): T[];
  clear(): void;
}

type Silent = Record<string, never>;

/** Writes nothing and never ends: a voice that only carries a clock and the mark on it. */
const silent = patch<unknown, Silent>(0, () => ({}), { writes: [] });

/** `now` answers the clock the timers run on, which only goes forward. */
export function createTimers<T extends Timed>(now: () => number): Timers<T> {
  let m: Mix<unknown, Silent> | null = null;
  /** Where the last `due` read up to. */
  let last = 0;
  /** By timer voice id. A mark of one not here is stale: woken already, or waiting for nothing. */
  const armed = new Map<number, T>();
  /** Everything holding a timer, armed or not. */
  const held = new Set<T>();

  /** The mix, synced to `t`: a timer armed or read off it counts from there. */
  const syncedTo = (t: number): Mix<unknown, Silent> => {
    if (!m) {
      m = mix<unknown, Silent>(kit<Silent>({}));
      last = t;
    }
    m.sync(t);
    return m;
  };

  return {
    arm(t, left, rate) {
      const at = syncedTo(now());
      const timer = t.timer ??= at.cue({ patch: silent, marks: { due: 0 } });
      held.add(t);
      timer.rate = rate;
      timer.seek(-Math.max(0, left));
      armed.set(timer.id, t);
    },
    disarm(t) {
      if (t.timer) armed.delete(t.timer.id);
    },
    drop(t) {
      const timer = t.timer;
      if (!timer) return;
      armed.delete(timer.id);
      held.delete(t);
      timer.fade({ over: 0 });
      t.timer = undefined;
    },
    due() {
      const out: T[] = [];
      if (armed.size === 0) {
        last = now();
        return out;
      }
      const t = now();
      const at = syncedTo(t);
      // From `last` itself: a timer armed in the frame that read up to it may fall there.
      for (const k of at.marks(last, t)) {
        if (k.mark !== 'due') continue;
        const w = armed.get(k.voice!);
        if (!w) continue;
        armed.delete(k.voice!);
        out.push(w);
      }
      last = t;
      if (out.length > 1) out.sort((a, b) => a.seq - b.seq);
      return out;
    },
    clear() {
      for (const t of held) t.timer = undefined;
      held.clear();
      armed.clear();
      m = null;
    },
  };
}
