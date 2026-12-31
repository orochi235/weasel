import {
  patch as fnPatch, spring as springPatch, tween as tweenPatch,
  type Handle, type Mix, type Motion, type Patch,
} from '@msb235/blits';
import type { Lanes, Out, Slot } from './lanes';
import type { Own, PathStart, SpringStart, TweenStart } from './codec';
import type { Rewinds } from './rewinds';

/** One of the codec's voices: a patch cued on its subject's slot. */
export interface Voice {
  kind: 'tween' | 'spring' | 'path';
  slot: Slot;
  /** Absent while a tween is `queued`. */
  handle: Handle<unknown>;
  /** Where it started: what `own` answers until a frame has read it. */
  from: number[];
  /** The codec's own copy, kept at the voice's motion as of its last re-cue. */
  spring?: SpringStart;
  /** A tween's start, which it is cued again from where, played back past it, it plays forward. */
  tween?: TweenStart;
  /** A tween's start, until the next `frame` cues its voice. */
  queued?: TweenStart;
  /** A rate asked for while queued. */
  queuedRate?: number;
  /** A path's axes as its patch last answered. */
  last?: number[];
  /** A path's own start, and the linear progress its patch last read it at: none until a
   *  frame has, when it stands at rest as a queued tween does. */
  path?: PathStart;
  phase?: number;
  /** The clock it keeps time for: see {@link TweenStart.clock}. */
  clock?: number;
  /** A spring's place on its clock when it was last cued: where, played back past its start and
   *  forward again, it is cued afresh. */
  cuedAt?: number;
}

export const zeros = (n: number): number[] => new Array<number>(n).fill(0);
/** An offset of `n` axes that moves nothing: 0, and the identity on each of `rotations`. */
const restOf = (n: number, rotations: readonly number[] | undefined): number[] => {
  const z = zeros(n);
  for (const at of rotations ?? []) z[at + 3] = 1;
  return z;
};

/** A voice's motion as its patch last read it. Every codec voice moves `number[]` axes. */
export const motionOf = (v: Voice): Motion<number[]> | undefined =>
  v.handle.read(v.slot.key) as Motion<number[]> | undefined;

/** A spring voice's motion now: as its voice last read it, else where it was last placed. */
export const springMotion = (v: Voice): Own =>
  motionOf(v) ?? { value: v.spring!.from.slice(), velocity: v.spring!.velocity.slice() };

/** `tag` as a cue's tags: the one a voice's animation holds its `cancelKey` under. */
const tagged = (tag: string | undefined): { tags?: string[] } => (tag === undefined ? {} : { tags: [tag] });

/** Path `p`'s slope at linear progress `u`, in axis units per second of its own time: the path is
 *  any function, so its slope is read off it. Zero where `at` throws there. */
function slopeAt(p: PathStart, u: number): number[] {
  const { ms, at } = p;
  const du = Math.min(1, ms / 2) / ms;
  const a = Math.max(0, u - du);
  const b = Math.min(1, u + du);
  if (!(b > a)) return zeros(p.axes);
  try {
    const pa = at(a);
    const pb = at(b);
    return pa.map((x, i) => ((pb[i]! - x) * 1000) / ((b - a) * ms));
  } catch {
    return zeros(p.axes);
  }
}

/** Voice `v`'s own value and velocity as of the last frame; `rewound` says it has run back to its start. */
export function ownOf(v: Voice, rewound: boolean): Own {
  if (v.kind === 'spring') return springMotion(v);
  if (v.kind === 'path') {
    const u = v.phase;
    // Zero before a frame reads it, once it has ended, and played back to its start.
    const still = rewound || u === undefined || !(u < 1);
    return { value: rewound ? v.from : v.last ?? v.from, velocity: still ? zeros(v.from.length) : slopeAt(v.path!, u) };
  }
  return (!v.queued && motionOf(v))
    || { value: !rewound && v.tween?.atEnd ? v.tween.to : v.from, velocity: zeros(v.from.length) };
}

/** Takes `v` out of blits: its voice, and its share of its subject. */
export function endVoice(lanes: Pick<Lanes, 'leave'>, v: Voice): void {
  if (v.queued) v.queued = undefined;
  else v.handle.fade({ over: 0 });
  lanes.leave(v.slot);
}

/** Where in itself a queued tween starts: its `seek`, else its start or, `atEnd`, its end. */
export const queuedStart = (q: TweenStart): number => q.seek ?? (q.atEnd ? q.ms : 0);

/** Cues the tween `v` waits to start, its `ease` throwing to `fault` rather than out of the frame. */
export function cueQueued(v: Voice, fault: (id: number, error: unknown) => void): void {
  const q = v.queued;
  if (!q) return;
  v.queued = undefined;
  const key = v.slot.key;
  // A throw goes to the animation the voice keeps time for.
  const { ease } = q;
  const id = q.clock ?? q.id;
  const guarded = (u: number): number => {
    try { return ease(u); } catch (error) { fault(id, error); return u; }
  };
  // blits takes a finite length only; an endless tween is the largest double, which it never reaches.
  const ms = Math.min(q.ms, Number.MAX_VALUE);
  const patch = tweenPatch<unknown, Out, number[]>('v', { from: q.from.slice(), to: q.from.slice(), ms, ease: guarded });
  v.handle = v.slot.lane.mix.cue({ patch, subjects: [key], seek: Math.min(queuedStart(q), ms), ...tagged(q.tag) });
  v.handle.to(key, q.to.slice(), 0);
  if (v.queuedRate !== undefined) v.handle.rate = v.queuedRate;
}

/** What {@link cueSpring} reads of a spring's start. */
export type SpringCue = Pick<SpringStart, 'from' | 'to' | 'velocity' | 'stiffness' | 'damping' | 'mass' | 'settle' | 'tag' | 'rotations'>;

// A voice cued now reads voice time 0 at codec time `time`. Each patch starts its subject at `from`
// and its velocity, and the codec releases it toward a `to` timed at 0. With `replaces`, it takes
// over that tag's voices on its subject and adds their velocity to its own. With `start`, it waits
// until that codec time to start.
export function cueSpring(mix: Mix<unknown, Out>, key: unknown, sp: SpringCue, replaces?: string, start?: number): Handle<unknown> {
  // With no target the spring force is zero whatever the stiffness: a spring of stiffness 0 coasts.
  const patch: Patch<unknown, Out, void> = springPatch<unknown, Out, number[]>('v', {
    from: sp.from, to: sp.from, velocity: sp.velocity,
    stiffness: sp.to == null ? 0 : sp.stiffness, damping: sp.damping, mass: sp.mass,
    ...(sp.settle !== undefined && {
      settle: sp.settle, settleBy: 'length' as const,
      // blits refuses to land a rotation's coast on its speed alone.
      settleOn: sp.to == null && !sp.rotations?.length ? 'speed' as const : 'reach' as const,
    }),
  });
  const handle = mix.cue({
    patch, subjects: [key], ...tagged(sp.tag), ...(replaces !== undefined && { replaces }), ...(start !== undefined && { start }),
  });
  if (sp.to) handle.to(key, sp.to, 0);
  return handle;
}

/** A tween's voice, waiting for the next frame to cue it. */
export function joinTween(lanes: Lanes, s: TweenStart): Voice {
  if (s.to.length !== s.from.length) {
    throw new Error(`codec: tween ${s.id} goes from ${s.from.length} axes to ${s.to.length}`);
  }
  const shared = s.on !== undefined;
  const slot = lanes.join(s.from.length, shared ? s.on : s.id, shared ? restOf(s.from.length, s.rotations) : s.atEnd ? s.to : s.from, s.angles, s.rotations);
  return { kind: 'tween', slot, from: s.from, tween: s, queued: s } as Voice;
}

/** A spring's voice, cued on a copy of `s` the codec keeps. */
export function joinSpring(lanes: Lanes, s: SpringStart): Voice {
  const { replaces, ...start } = s;
  const sp = { ...start, from: s.from.slice(), to: s.to && s.to.slice(), velocity: s.velocity.slice() };
  const shared = s.on !== undefined;
  const slot = lanes.join(sp.axes, shared ? s.on : s.id, shared ? restOf(sp.axes, s.rotations) : sp.from, s.angles, s.rotations);
  try {
    return { kind: 'spring', slot, handle: cueSpring(slot.lane.mix, slot.key, sp, replaces), from: sp.from, spring: sp };
  } catch (error) {
    lanes.leave(slot);
    throw error;
  }
}

/** A path's voice, its `at` throwing to `fault` as {@link cueQueued}'s `ease` does. */
export function joinPath(lanes: Lanes, s: PathStart, fault: (id: number, error: unknown) => void): Voice {
  const shared = s.on !== undefined;
  const from = s.at(0);
  const last = s.atEnd ? s.at(1) : undefined;
  const slot = lanes.join(s.axes, shared ? s.on : s.id, shared ? restOf(s.axes, s.rotations) : last ?? from, s.angles, s.rotations);
  const v = { kind: 'path', slot, from, last, path: s } as Voice;
  cuePath(v, s.atEnd ? s.ms : 0, fault);
  return v;
}

/** Cues path voice `v` from `seek` ms into itself. */
function cuePath(v: Voice, seek: number, fault: (id: number, error: unknown) => void): void {
  const s = v.path!;
  const patch = fnPatch<unknown, Out>(s.ms, (phase) => {
    v.phase = phase;
    try { v.last = s.at(phase); } catch (error) { fault(s.clock ?? s.id, error); }
    return { v: v.last ?? v.from };
  }, { writes: ['v'], velocity: (phase) => ({ v: slopeAt(s, phase) }) });
  // Held at its end until the animator stops it, so a frame between the two reads the end.
  v.handle = v.slot.lane.mix.cue({
    patch, subjects: [v.slot.key], loop: false, freeze: 'after', seek, ...tagged(s.tag),
  });
}

/** Cues a tween's or a path's voice again at its start, to play at `rate`: one played back to there has left blits' mix. */
export function restart(rewinds: Rewinds<Voice>, v: Voice, rate: number, fault: (id: number, error: unknown) => void): void {
  if (v.kind === 'path') {
    cuePath(v, 0, fault);
    v.handle.rate = rate;
  } else {
    v.queued = { ...v.tween!, seek: 0 };
    v.queuedRate = rate;
    cueQueued(v, fault);
  }
  rewinds.recued(v);
}

/** Plays `v` at `rate` from where it is; one still queued takes it as it is cued. */
export function playAt(rewinds: Rewinds<Voice>, v: Voice, rate: number): void {
  rewinds.rate(v, rate);
  if (v.queued) v.queuedRate = rate;
  else v.handle.rate = rate;
}

/** Cues spring voice `v` afresh as `next`, at the rate it played at unless given one, from codec
 *  time `start` where given. */
export function recueSpring(rewinds: Rewinds<Voice>, v: Voice, next: SpringStart, rate = v.handle.rate, start?: number): void {
  v.handle.fade({ over: 0 });
  const handle = cueSpring(v.slot.lane.mix, v.slot.key, next, undefined, start);
  handle.rate = rate;
  v.handle = handle;
  v.spring = next;
  rewinds.recued(v);
}
