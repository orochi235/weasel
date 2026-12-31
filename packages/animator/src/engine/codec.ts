import {
  cueQueued, endVoice, joinPath, joinSpring, joinTween, motionOf, ownOf, playAt, queuedStart, recueSpring, restart, springMotion, type Voice,
} from './codecVoice';
import { createLanes, type LaneColumns, type LanePlace, type Reader, type Slot } from './lanes';
import { createParks } from './parks';
import { createRewinds } from './rewinds';
import { createVoiceClocks } from './voiceClocks';

export type { Reader } from './lanes';

export interface TweenStart {
  id: number; ms: number; ease: (u: number) => number;
  /** Endpoints as axes. A tween whose caller blends its own values passes [0] and [1]. */
  from: number[]; to: number[];
  /** The subject the voice reaches, where several voices share one. Default: its own, `id`. */
  on?: unknown;
  /** Starts it at its end, to play backward. */
  atEnd?: boolean;
  /** Where in itself it starts, in ms, in place of its start or, `atEnd`, its end. */
  seek?: number;
  /** The clock it keeps time for, and plays at the rate of: an animation's, where several voices
   *  make one up. Default: its own, `id`. */
  clock?: number;
  /** The `cancelKey` its animation holds: a spring that {@link SpringStart.replaces} it takes
   *  over from this voice. */
  tag?: string;
  /** Indexes of its axes that are angles in radians, which blits takes the short way round.
   *  Every voice on one subject gives the same. */
  angles?: readonly number[];
  /** The first axis of each of its blocks of four that is a unit quaternion, which blits' `quat()`
   *  composes and slerps. Every voice on one subject gives the same. Its offset at rest is the
   *  identity there. */
  rotations?: readonly number[];
}
export interface SpringStart {
  id: number; axes: number;
  from: number[]; to: number[] | null; velocity: number[];
  stiffness: number; damping: number; mass: number;
  /** Where it lands: within this of `to` and this slow, each as a length over the axes, or with
   *  no `to`, once this slow, where it stands then: under it, so 0 never lands, though blits
   *  lands a coast at a standstill there. A coast with a rotation lands within this of where it
   *  would come to rest, and this slow. Default blits' own settle, per axis. */
  settle?: number;
  /** As {@link TweenStart.on}. */
  on?: unknown;
  /** As {@link TweenStart.clock}. */
  clock?: number;
  /** As {@link TweenStart.tag}. */
  tag?: string;
  /** As {@link TweenStart.angles}. */
  angles?: readonly number[];
  /** As {@link TweenStart.rotations}. */
  rotations?: readonly number[];
  /** A tag whose voices on its subject it takes over from as it is cued, starting at their
   *  velocity added to its own: blits' `replaces`. */
  replaces?: string;
}
export interface PathStart {
  id: number; ms: number; axes: number;
  /** The voice's axes at linear progress `u`, 0 to 1. */
  at(u: number): number[];
  /** As {@link TweenStart.on}. */
  on?: unknown;
  /** As {@link TweenStart.atEnd}. */
  atEnd?: boolean;
  /** As {@link TweenStart.clock}. */
  clock?: number;
  /** As {@link TweenStart.tag}. */
  tag?: string;
  /** As {@link TweenStart.angles}. */
  angles?: readonly number[];
  /** As {@link TweenStart.rotations}. */
  rotations?: readonly number[];
}
/** A voice's own value and velocity, apart from any other voice on its subject. */
export interface Own { value: number[]; velocity: number[] }
export interface SpringReader extends Reader {
  /** Position and velocity at the last `frame`, for a voice alone on its subject. */
  motion(): Own;
}
export interface Codec {
  /** Advances the codec's clock by `dtMs` of animator time, then reads every subject. */
  frame(dtMs: number): void;
  /** Lets go of the subjects whose last voice left since the last frame, as `frame` does. */
  sweep(): void;
  tween(s: TweenStart): Reader;
  spring(s: SpringStart): SpringReader;
  path(s: PathStart): Reader;
  retarget(id: number, to: number[] | null): void;
  /** Starts spring `id` over from `from` at `velocity`, toward `to` or coasting, landing by
   *  `settle` where given, else as it did. */
  recue(id: number, from: number[], velocity: number[], to: number[] | null, settle?: number): void;
  push(id: number, velocity: number[]): void;
  /** Plays the voices keeping clock `id`'s time at `rate` from where they are, without a jump,
   *  and any voice that joins it after. */
  rate(id: number, rate: number): void;
  /** Clock `id` now, in ms: its voices' time, read from them. Undefined where no voice has kept
   *  it, or once it is released. */
  clockOf(id: number): number | undefined;
  /** Sets clock `id` to read `at` from here: where the animation it times starts. */
  seat(id: number, at: number): void;
  /** Moves every voice keeping clock `id`'s time `ms` further into itself, as though cued `ms` ago. */
  ahead(id: number, ms: number): void;
  /** Forgets clock `id`, whose animation has left. */
  release(id: number): void;
  /** Whether `id`, played backward, has got back to its start: its subject shows its first
   *  frame from then until it stops. */
  rewound(id: number): boolean;
  stop(id: number): void;
  /** Stops every voice keeping clock `id`'s time, and forgets the clock: an animation that cued
   *  voices and then never started. */
  abandon(id: number): void;
  /** Holds back what each `stop` from here does to blits until `flush(by)`: an interrupt by `by`
   *  leaves the voices it stops playing, so `by` can take them over as it cues its own. */
  park(by: number): void;
  /** Ends the voices stopped since `park(by)`. The next `frame` ends any still parked. */
  flush(by: number): void;
  /** How fast the voices tagged `tag` move subject `on`, as blits read them at the last `frame`;
   *  null where none do. */
  velocity(on: unknown, tag: string): number[] | null;
  /** Whether `id` is one of the codec's voices. */
  has(id: number): boolean;
  /** Whether spring `id` has landed, as of the last `frame`: see {@link SpringStart.settle}. */
  landed(id: number): boolean;
  /** The fewest ms of spring `id`'s time after the last `frame` before it can have landed:
   *  0 where it may have, Infinity where it never will. */
  landsIn(id: number): number;
  /** Voice `id`'s own value and velocity as of the last `frame`. */
  own(id: number): Own | undefined;
  /** How many voices the codec is running; for tests and diagnostics. */
  voiceCount(): number;
  /** The lane of `group` as the last frame read it; null where it has none. */
  columns(group: object): LaneColumns | null;
}

/** Voice `id`, refused where the codec has none. */
function requireVoice(voices: ReadonlyMap<number, Voice>, id: number): Voice {
  const v = voices.get(id);
  if (!v) throw new Error(`codec: no subject ${id}`);
  return v;
}

/** `placeOf` answers where a shared subject's voices run, for one kept in a lane of its own.
 *  `fault` hears a throw from a voice's own `ease` or `at` as a frame reads it, which then reads
 *  on as linear progress or where the voice last stood; by default the throw goes on. */
export function createCodec(
  placeOf?: (on: object) => LanePlace | undefined,
  fault: (id: number, error: unknown) => void = (_, error) => { throw error; },
): Codec {
  const lanes = createLanes(placeOf);
  const voices = new Map<number, Voice>();
  // Tweens are cued together at the next frame, not one by one as they start: a burst of starts then
  // keeps the caller's objects together rather than each a voice apart, which the frame loop reads.
  const queue = new Set<Voice>();
  const rewinds = createRewinds<Voice>({
    on: (v) => [...voices.values()].filter((u) => u.slot === v.slot),
    shows: (u) => (u.queued ? undefined : u.kind === 'path' ? u.last : motionOf(u)?.value),
  });
  const clocks = createVoiceClocks();
  let time = 0;

  const play = (v: Voice, rate: number): void => playAt(rewinds, v, rate);
  /** Puts `v` on its clock, at the clock's rate. */
  const keep = (v: Voice, id: number, clock: number | undefined): void => {
    voices.set(id, v);
    const rate = clocks.join(clock ?? id, v);
    if (v.kind === 'spring') v.cuedAt = clocks.read(clock ?? id);
    if (rate !== 1) play(v, rate);
  };

  const get = (id: number): Voice => requireVoice(voices, id);

  const respring = (v: Voice, next: SpringStart): void => {
    clocks.recue(v, () => recueSpring(rewinds, v, next));
    if (v.clock !== undefined) v.cuedAt = clocks.read(v.clock);
  };

  /** Cues `v`, played back past its start, afresh from its first frame once its clock runs forward: a tween or a path
   *  at once, as its clock stood still at its start, and a spring once its clock gets to where it was cued, as far in as the clock has passed that; one whose clock passes
   *  there partway through the next `dtMs` starts there. */
  const replay = (v: Voice, dtMs: number): void => {
    if (v.clock === undefined) return;
    const now = clocks.read(v.clock);
    const rate = clocks.rateOf(v.clock);
    if (now === undefined || !(rate > 0)) return;
    if (v.kind !== 'spring') {
      clocks.recue(v, () => restart(rewinds, v, rate, fault));
      return;
    }
    if (v.cuedAt === undefined) return;
    const over = now - v.cuedAt;
    const wait = -over / rate;
    if (wait > 0) {
      if (wait < dtMs) clocks.recue(v, () => recueSpring(rewinds, v, v.spring!, rate, time + wait));
      return;
    }
    clocks.recue(v, () => {
      recueSpring(rewinds, v, v.spring!, rate);
      if (over > 0) v.handle.seek(over);
    });
  };

  const parks = createParks<Voice>((v) => endVoice(lanes, v));

  function stop(id: number): void {
    const v = voices.get(id);
    if (!v) return;
    // Ahead of the voice going: the clock reads where it stood.
    clocks.leave(v);
    rewinds.remove(v);
    voices.delete(id);
    queue.delete(v);
    parks.end(v);
  }

  return {
    frame(dtMs) {
      parks.flushAll();
      for (const v of queue) cueQueued(v, fault);
      queue.clear();
      for (const v of rewinds.waiting()) replay(v, dtMs);
      time = Math.min(Number.MAX_VALUE, time + dtMs);
      lanes.frame(time);
      rewinds.frame();
    },
    sweep: () => lanes.sweep(),
    tween(s) {
      const v = joinTween(lanes, s);
      keep(v, s.id, s.clock);
      if (s.rotations?.length) cueQueued(v, fault);
      else queue.add(v);
      return v.slot;
    },
    spring(s) {
      const v = joinSpring(lanes, s);
      keep(v, s.id, s.clock);
      const reader = v.slot as Slot & SpringReader;
      if (s.on === undefined) reader.motion = () => springMotion(v);
      return reader;
    },
    path(s) {
      const v = joinPath(lanes, s, fault);
      keep(v, s.id, s.clock);
      return v.slot;
    },
    retarget(id, to) {
      const v = get(id);
      if (v.kind !== 'spring') throw new Error(`codec: subject ${id} is a ${v.kind}; ${v.kind}s are not retargeted`);
      const sp = v.spring!;
      if ((to == null) === (sp.to == null)) {
        if (!to) return;
        sp.to = to.slice();
        v.handle.to(v.slot.key, sp.to);
        return;
      }
      // Held and free run different patches, so the voice is re-cued from where it is.
      const now = springMotion(v);
      respring(v, { ...sp, to: to && to.slice(), from: now.value, velocity: now.velocity });
    },
    recue(id, from, velocity, to, settle) {
      const v = get(id);
      if (v.kind !== 'spring') throw new Error(`codec: subject ${id} is a ${v.kind}; only springs are re-cued`);
      respring(v, {
        ...v.spring!, from: from.slice(), velocity: velocity.slice(), to: to && to.slice(), ...(settle !== undefined && { settle }),
      });
    },
    push(id, velocity) {
      const v = get(id);
      if (v.kind !== 'spring') return;
      if (!motionOf(v)) v.spring!.velocity = velocity.slice();
      v.handle.push(v.slot.key, velocity);
    },
    rate(id, rate) {
      for (const v of clocks.rate(id, rate)) play(v, rate);
    },
    clockOf: (id) => clocks.read(id),
    seat(id, at) {
      // Its voices' places on it move with it.
      const was = clocks.read(id);
      clocks.seat(id, at);
      if (was === undefined) return;
      for (const v of clocks.voices(id)) if (v.cuedAt !== undefined) v.cuedAt += at - was;
    },
    ahead(id, ms) {
      for (const v of clocks.voices(id)) {
        if (v.queued) v.queued = { ...v.queued, seek: queuedStart(v.queued) + ms };
        else v.handle.seek(v.handle.elapsed + ms);
      }
    },
    release: (id) => clocks.release(id),
    rewound: (id) => { const v = voices.get(id); return v !== undefined && rewinds.has(v); },
    stop,
    abandon(id) {
      for (const [vid, v] of [...voices]) if ((v.clock ?? vid) === id) stop(vid);
      clocks.release(id);
    },
    park: parks.park,
    flush: parks.flush,
    velocity: (on, tag) => lanes.velocity(on, tag),
    has: (id) => voices.has(id),
    landed(id) {
      const v = voices.get(id);
      return v !== undefined && !v.queued && v.spring?.settle !== 0 && v.handle.landed;
    },
    own(id) {
      const v = voices.get(id);
      return v && ownOf(v, rewinds.has(v));
    },
    landsIn(id) {
      const v = voices.get(id);
      if (v === undefined || v.queued) return 0;
      return v.spring?.settle === 0 ? Number.POSITIVE_INFINITY : v.handle.landsIn;
    },
    voiceCount: () => voices.size,
    columns: (group) => lanes.columns(group),
  };
}
