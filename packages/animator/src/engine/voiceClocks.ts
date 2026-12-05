import { queuedStart, type Voice } from './codecVoice';

/**
 * An animation's clock, kept by its voices. One of them leads: the clock runs on its voice clock,
 * so a voice's rate, its pauses and its turns backward move the clock with nothing integrated
 * here. When the lead leaves or is cued afresh, the clock stands where it read and runs on from
 * the next lead; with no voice left it stands still.
 */
interface Clock {
  voices: Voice[];
  /** What the clock read when `lead` took over, which its voice clock then read as `leadAt`. */
  base: number;
  lead: Voice | undefined;
  leadAt: number;
  rate: number;
}

export interface VoiceClocks {
  /** `v` keeps the time of clock `id`, which it starts where there is none. Answers the rate
   *  the clock plays its voices at. */
  join(id: number, v: Voice): number;
  /** `v` keeps no clock's time from here. */
  leave(v: Voice): void;
  /** Runs `swap`, which cues `v` afresh, with the clock reading on from where it stood. */
  recue(v: Voice, swap: () => void): void;
  /** Sets clock `id` to read `at` from here, as it starts. */
  seat(id: number, at: number): void;
  /** Sets the rate clock `id`'s voices play at, and any that joins it after; answers them. */
  rate(id: number, rate: number): readonly Voice[];
  /** The voices keeping clock `id`'s time. */
  voices(id: number): readonly Voice[];
  /** The rate clock `id` plays its voices at; 1 where it has none. */
  rateOf(id: number): number;
  /** Clock `id` now, in ms; undefined where no voice has kept it, or it was released. */
  read(id: number): number | undefined;
  release(id: number): void;
}

/** Where voice `v`'s own clock stands: a tween waiting to be cued reads where it will start, and
 *  one played back past its start, which blits has taken out of its mix, reads its start. */
function elapsedOf(v: Voice): number {
  if (v.queued) return queuedStart(v.queued);
  const e = v.handle.elapsed;
  return Number.isFinite(e) ? e : 0;
}

export function createVoiceClocks(): VoiceClocks {
  const clocks = new Map<number, Clock>();
  const readOf = (c: Clock): number => (c.lead ? c.base + (elapsedOf(c.lead) - c.leadAt) : c.base);
  const lead = (c: Clock, v: Voice | undefined): void => {
    c.base = readOf(c);
    c.lead = v;
    c.leadAt = v ? elapsedOf(v) : 0;
  };
  return {
    join(id, v) {
      let c = clocks.get(id);
      if (!c) clocks.set(id, c = { voices: [], base: 0, lead: undefined, leadAt: 0, rate: 1 });
      v.clock = id;
      c.voices.push(v);
      if (!c.lead) lead(c, v);
      return c.rate;
    },
    leave(v) {
      const c = v.clock === undefined ? undefined : clocks.get(v.clock);
      if (!c) return;
      const i = c.voices.indexOf(v);
      if (i >= 0) c.voices.splice(i, 1);
      if (c.lead === v) lead(c, c.voices[0]);
    },
    recue(v, swap) {
      const c = v.clock === undefined ? undefined : clocks.get(v.clock);
      if (!c || c.lead !== v) { swap(); return; }
      c.base = readOf(c);
      swap();
      c.leadAt = elapsedOf(v);
    },
    seat(id, at) {
      const c = clocks.get(id);
      if (!c) return;
      c.base = at;
      c.leadAt = c.lead ? elapsedOf(c.lead) : 0;
    },
    rate(id, rate) {
      const c = clocks.get(id);
      if (!c) return [];
      c.rate = rate;
      return c.voices;
    },
    voices: (id) => clocks.get(id)?.voices ?? [],
    rateOf: (id) => clocks.get(id)?.rate ?? 1,
    read(id) {
      const c = clocks.get(id);
      return c && readOf(c);
    },
    release: (id) => { clocks.delete(id); },
  };
}
