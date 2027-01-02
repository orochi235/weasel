interface Sample { dx: number; dy: number; t: number }

/** Records recent deltas and reports the current velocity, averaged over its
 *  window (100ms unless it was made with another) — the throw speed a momentum decay starts from. */
export interface VelocityTracker {
  /** A delta of `dx, dy` covered since the sample before, arriving at time `t` in ms. The first
   *  sample marks where the motion starts, and its own delta counts for nothing. Use a monotonic clock. */
  record(dx: number, dy: number, t: number): void;
  /** The velocity, in units a millisecond, over the window before `now`, which defaults to the last
   *  sample's time. Pass the release's time, so a pointer that came to rest
   *  before it was let go reports none. Use the same monotonic clock as `record`. */
  getVelocity(now?: number): { vx: number; vy: number };
  reset(): void;
}

/** Options for {@link createVelocityTracker}. */
export interface VelocityTrackerOptions {
  /** How far back, in ms, the velocity is averaged. Default 100; anything not a positive finite number is refused. */
  windowMs?: number;
}

/** Hook-free velocity tracker. `useVelocityTracker` wraps one of these; the
 *  action layer builds its own, because an Action descriptor is a static
 *  object and cannot call hooks. */
export function createVelocityTracker(opts: VelocityTrackerOptions = {}): VelocityTracker {
  const window = opts.windowMs ?? 100;
  if (!(window > 0 && Number.isFinite(window))) {
    throw new RangeError(`createVelocityTracker: windowMs is a positive number of ms, not ${window}`);
  }
  // The samples within the window of the last, after the latest one older than that: the start of
  // the delta the first of them carries.
  let samples: Sample[] = [];
  return {
    record(dx, dy, t) {
      samples.push({ dx, dy, t });
      const first = samples.findIndex((s) => s.t >= t - window);
      samples = samples.slice(Math.max(0, first - 1));
    },
    getVelocity(now) {
      const last = samples[samples.length - 1];
      if (!last) return { vx: 0, vy: 0 };
      // Up to `now`, not the last sample: a pointer at rest fires no moves, so its pause has no sample.
      const end = Math.max(now ?? -Infinity, last.t);
      const cutoff = end - window;
      const dt = end - Math.max(cutoff, samples[0].t);
      if (dt <= 0) return { vx: 0, vy: 0 };
      let dx = 0;
      let dy = 0;
      // Each delta was covered since the sample before it, and counts by the share of that time in the window.
      for (let i = 1; i < samples.length; i++) {
        const { t } = samples[i];
        if (t <= cutoff) continue;
        const span = t - samples[i - 1].t;
        const share = span > 0 ? Math.min(1, (t - cutoff) / span) : 1;
        dx += samples[i].dx * share;
        dy += samples[i].dy * share;
      }
      return { vx: dx / dt, vy: dy / dt };
    },
    reset() { samples = []; },
  };
}
