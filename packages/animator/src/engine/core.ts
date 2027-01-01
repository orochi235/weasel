import type { ColorOverrideRegistry } from '../colorRegistry';
import type { TrimOverrideRegistry } from '../trimRegistry';
import { AnimatorEventHub } from '../observe';
import type { Behind, TargetState } from '../target';
import type { AnimationHandle, Animator } from '../types';
import { createAnimatorApi } from './animatorApi';
import { createCodec, type Codec } from './codec';
import type { ActiveAnimation, AnimationContext, AnimationSeed, Standing } from './context';
import { createFrame, type AnimatorClock } from './frame';
import { createHandoffs, type Handoffs } from './handoff/handoffs';
import { standingAxes, standingOf } from './offsets';
import { createTargetBook } from './targetBook';
import { createIds } from './ids';
import { createTable, each, type Table } from './table';
import { createUnshown } from './unshown';
import { createEmitter } from '@weasel-js/registry';

/** What {@link createAnimatorCore} needs of whoever hosts it: a clock and a frame loop. */
export interface CoreHost {
  /** Now, on the clock the frame loop's timestamps are on. */
  now(): number;
  requestFrame(): void;
  cancelFrame(): void;
  /** Whether `now` reads the clock `follow` is given, rather than the one `tick` is. Default: false. */
  nowFollows?(): boolean;
  /** True once the host has unmounted; logs the first time. */
  tripwire(): boolean;
  /** Now on the document timeline, which `Element.animate` runs on. Default: its current time,
   *  else `performance.now()`. */
  wall?(): number;
  colorOverrides: ColorOverrideRegistry;
  trimOverrides: TrimOverrideRegistry;
}

/** An animator apart from React: its table, clock, and codec, driven by the host's frames. */
export interface AnimatorCore {
  api: Animator;
  /** An id for a handle that a host refuses before registration. */
  nextId(): number;
  /** Runs one frame at timestamp `t`. */
  tick(t: number): void;
  /** Runs one frame at time `t` of an outside clock, which may have gone back since the last:
   *  the animations then play backward over the difference, as under a negative time scale.
   *  `rate` is the clock's, which sets the direction when it has not moved. `wall` is the
   *  frame's time on the document timeline, where the host has it. */
  follow(t: number, rate: number, wall?: number): void;
  /** Says the frame loop stops for time nobody will see, which is charged to no animation. */
  suspended(): void;
  /** Says the frame loop is back after time unseen, which is charged to no animation. */
  resumed(): void;
  /** Cancels everything as its host unmounts. Each animation commits where it stands, as
   *  `cancelAll` has it, but one no frame has shown leaves its target's committed value as it
   *  started it, so a remount that starts it again finds the value a single mount would. */
  cancelOnUnmount(): void;
}

export function createAnimatorCore(host: CoreHost): AnimatorCore {
  const clock: AnimatorClock = { frameT: null, readT: null, elapsed: 0, timeScale: 1, paused: false, drive: 1 };
  const hub = new AnimatorEventHub();
  /** Animations that threw outside their own ticks, retired by the frame reading them. */
  const faults: [number, unknown][] = [];
  const fail = (id: number, error: unknown): void => { faults.push([id, error]); if (!frame.framing()) host.requestFrame(); };
  const codec = createCodec((on) => {
    // A move behind a row's holds runs in its table's lane for moves; the rest of a row's voices
    // run in its table's lane.
    if ('move' in on) return (on as Behind).move?.place;
    const { row } = on as TargetState;
    return row ? { group: row.table, tag: row.index } : undefined;
  }, fail);
  const afterTicks: (() => void)[] = [];
  const subscribers = createEmitter();
  const ids = createIds();
  const begins = createBegins();
  const pacing = createPacing(clock, host.wall ?? defaultWall, host.now, () => !frame.framing() && !table.awake && handoffs.any());
  const { seedClock, frameOnto } = frameOrigin(clock, host, pacing.seeded);

  /** Targets whose holds a tick touched, folded again once the frame's ticks are done. */
  const touched = new Set<TargetState>();
  const refold = (s: TargetState): void => {
    if (s.holds) s.holds.store.refold(s.holds.row);
    // Between frames a table's `shown` is read apart for such a row; a frame's pass shows it.
    if (s.row && !frame.framing()) s.row.table.mark(s.row.index);
  };
  const refoldTouched = (): void => {
    for (const s of touched) refold(s);
    touched.clear();
  };
  const table = createTable({
    codec,
    hub,
    elapsed: () => pacing.host.elapsed(),
    direction: () => (clock.timeScale * clock.drive < 0 ? -1 : 1),
    ahead: begins.ahead,
    seedClock,
    showNow: (target) => targets.showNow(target),
    resting: () => targets.resting,
    framing: () => frame.framing(),
    requestFrame: host.requestFrame,
  });
  const targets = createTargetBook({
    // Every one of them, though one throws.
    stop: (s) => {
      const retires = [...table.on(s)].map((a) => () => table.retire(a.id));
      each([...retires, ...s.parts], (stop) => stop());
    },
    columns: (table) => codec.columns(table),
  });
  const unshown = createUnshown(table);
  const frame = createFrame({
    clock, table, codec, targets, hub, afterTicks, faults, subscribers, refold: refoldTouched,
    idle: () => { targets.releaseDeparted(); codec.sweep(); },
    afterShow: () => handoffs.frame(), keepsTime: () => handoffs.any(), requestFrame: host.requestFrame, tripwire: host.tripwire,
  });

  const ctx: AnimationContext = {
    codec,
    targets,
    nextId: ids.next,
    issued: ids.issued,
    ...begins,
    seedClock,
    ...createClaims(table, codec, unshown.add),
    has: (id) => table.animations.has(id),
    sleep: table.sleep,
    finish: table.finish,
    touch: (target, at) => {
      if (frame.framing() && !at) { touched.add(target); return; }
      touched.delete(target);
      refold(target);
      ctx.wake();
    },
    wake: () => { if (!frame.framing()) host.requestFrame(); },
    afterFrame: (cb) => queueAfter(afterTicks, cb, ctx.wake),
    paused: (id) => clock.paused || stands(table, id),
    tripwire: host.tripwire,
    fail,
  };

  const handoffs = createHandoffs({ ctx, table, ...pacing.host });
  const api = createAnimatorApi({
    ctx,
    handoffs,
    table,
    clock,
    hub,
    ticking: frame.ticking, framing: frame.framing,
    afterTicks: (cb) => { afterTicks.push(cb); },
    subscribers,
    colorOverrides: host.colorOverrides,
    trimOverrides: host.trimOverrides,
    halt: host.cancelFrame,
  });

  return {
    api,
    nextId: ids.next,
    // The animator's own frames only go forward, whichever way an outside clock last moved.
    tick(t) { checkFrame(t, 1); unshown.framed(); frameOnto('tick', t); pacing.outside.on = false; pacing.framed(t); driveTo(table, handoffs, clock, 1); frame.tick(t); },
    follow(t, rate, wall) {
      checkFrame(t, rate); unshown.framed(); frameOnto('follow', t); pacing.follow(rate, wall);
      const moved = clock.frameT == null ? 0 : t - clock.frameT;
      driveTo(table, handoffs, clock, moved < 0 || (moved === 0 && rate < 0) ? -1 : 1);
      frame.tick(t);
    },
    suspended: pacing.suspend,
    resumed() { pacing.resume(); handoffs.resumed(); if (handoffs.any()) host.requestFrame(); },
    cancelOnUnmount: () => unshown.cancelAll(api.cancelAll),
  };
}

/** Where an animation starting now starts: at its end, to play backward, or some ms into itself. */
function createBegins(): Pick<AnimationContext, 'atEnd' | 'ahead' | 'starting'> {
  let atEnd = false;
  let ahead = 0;
  return {
    atEnd: () => atEnd,
    ahead: () => ahead,
    starting: (end, start, late = 0) => {
      const wasEnd = atEnd;
      const wasAhead = ahead;
      atEnd = end;
      ahead = end ? 0 : late;
      try { return start(); } finally { atEnd = wasEnd; ahead = wasAhead; }
    },
  };
}

/** Whether animation `id`'s own clock runs at a rate of 0: it is paused, or gone. */
function stands(table: Pick<Table, 'animations' | 'rateOf'>, id: number): boolean {
  const a = table.animations.get(id);
  return a === undefined || table.rateOf(a) === 0;
}

/** Queues `cb` on the frame's after-tick list, asking for a frame by `wake`, and answers what
 *  takes it off again. */
function queueAfter(afterTicks: (() => void)[], cb: () => void, wake: () => void): () => void {
  afterTicks.push(cb);
  wake();
  return () => {
    const at = afterTicks.indexOf(cb);
    if (at >= 0) afterTicks.splice(at, 1);
  };
}

/** How a start registers and interrupts its key: the voices the interrupt stops play on until
 *  the start registers, having cued its own, which may take them over. */
function createClaims(table: Pick<Table, 'register' | 'cancelByKey' | 'under'>, codec: Pick<Codec, 'park' | 'flush'>, registered: (id: number) => void) {
  /** The interrupts the innermost `claim` running has made; null outside one. */
  let opened: number[] | null = null;
  return {
    claim<R>(start: () => R): R {
      const outer = opened;
      const mine: number[] = [];
      opened = mine;
      try {
        return start();
      } finally {
        opened = outer;
        // A start that threw between its interrupt and its registration leaves nothing parked.
        for (const id of mine) codec.flush(id);
      }
    },
    register(seed: AnimationSeed): AnimationHandle {
      let handle: AnimationHandle;
      try { handle = table.register(seed); } finally { codec.flush(seed.id); }
      registered(seed.id);
      return handle;
    },
    interrupt(key: string, by: AnimationSeed): void {
      codec.park(by.id);
      opened?.push(by.id);
      try {
        table.cancelByKey(key, by as ActiveAnimation);
      } catch (error) {
        codec.flush(by.id);
        throw error;
      }
    },
    standing(key: string, s: TargetState): number[] | null {
      let at: Standing | null = null;
      for (const a of table.under(key)) {
        at ??= standingOf(s);
        if (a.target === s && a.stopsAt) at = a.stopsAt(at);
      }
      return at && standingAxes(s.axes, at);
    },
  };
}

/** Where the frame clock starts: `seedClock` seeds it from idle, and `frameOnto` says which of the
 *  host's clocks the coming frame's time is on. */
function frameOrigin(clock: AnimatorClock, host: Pick<CoreHost, 'now' | 'nowFollows'>, seeded: () => void) {
  let frameOn: 'tick' | 'follow' = 'tick';
  let followedT = 0;
  return {
    seedClock(): void {
      if (clock.frameT != null) return;
      // Where `now` is not on the followed clock, the last followed frame is the nearest reading of it.
      const follows = host.nowFollows?.() ?? false;
      if (follows) frameOn = 'follow';
      clock.frameT = frameOn === 'follow' && !follows ? followedT : host.now();
      seeded();
    },
    /** A frame on the other clock than the last one's advances by nothing: the two need not share an origin. */
    frameOnto(on: 'tick' | 'follow', t: number): void {
      if (frameOn !== on && clock.frameT != null) clock.frameT = t;
      frameOn = on;
      if (on === 'follow') followedT = t;
    },
  };
}

/** Turns the way frames drive the clock, giving every animation its new rate. */
function driveTo(table: Pick<Table, 'turn'>, handoffs: Pick<Handoffs, 'turned'>, clock: AnimatorClock, drive: 1 | -1): void {
  if (drive === clock.drive) return;
  table.turn(() => { clock.drive = drive; });
  handoffs.turned();
}

/** Refused before the frame starts: a NaN time is kept as the last frame's, and every frame
 *  after it advances by NaN. */
function checkFrame(t: number, rate: number): void {
  if (!Number.isFinite(t) || !Number.isFinite(rate)) {
    throw new RangeError(`animator: a frame runs at a finite time and rate, not ${t} at ${rate}`);
  }
}

/** Where the animator's clock stands against the document timeline, by which a run handed to the
 *  compositor is placed: the wall time its clock reads at, and how fast it runs against the wall. */
function createPacing(clock: AnimatorClock, wallNow: () => number, now: () => number, asleep: () => boolean) {
  /** Whether an outside clock drives the frames, at what rate, and the wall time of its last. */
  const outside = { on: false, rate: 1, wall: 0 };
  /** Between `suspend` and `resume`, when the clock counts nothing. */
  let unseen = false;
  /** The document timeline less the frame clock, as the last frame found them: 0 in a browser,
   *  whose frame timestamps are on that timeline, and the gap to it for a host's own clock. */
  let toWall = 0;
  const pacing = {
    outside,
    /** The animator's clock now. Runs handed to the compositor ask for no frames, so while only
     *  they run (`asleep`), the time since the last frame is counted as it is read. */
    current(): number {
      if (clock.frameT == null || outside.on || unseen || !asleep()) return clock.elapsed;
      const t = now();
      if (t > clock.frameT) {
        clock.elapsed += (t - clock.frameT) * (clock.paused ? 0 : Math.abs(clock.timeScale));
        clock.frameT = t;
        clock.readT = t;
      }
      return clock.elapsed;
    },
    host: {
      pace: () => (clock.paused ? 0 : Math.abs(clock.timeScale) * (outside.on ? Math.abs(outside.rate) : 1)),
      wall: () => (outside.on ? outside.wall : clock.frameT == null ? wallNow() : clock.frameT + toWall),
      elapsed: (): number => pacing.current(),
    },
    follow(rate: number, wall: number | undefined): void {
      outside.on = true;
      outside.rate = rate;
      outside.wall = wall ?? wallNow();
    },
    /** A frame of the animator's own loop comes at `t`. */
    framed(t: number): void { toWall = wallNow() - t; },
    /** The clock was seeded from idle: from the host's `now` unless an outside clock drives it. */
    seeded(): void {
      if (outside.on) outside.wall = wallNow();
      else toWall = wallNow() - clock.frameT!;
    },
    /** The frame loop stops unseen. Runs on the compositor ask for no frames, so the clock has
     *  counted only to its last read. */
    suspend(): void {
      pacing.current();
      unseen = true;
    },
    /** An hour spent hidden is not an hour the animation ran: dropping the last frame's
     *  timestamp makes the resuming frame advance the clock by nothing. That frame has to be
     *  asked for where only runs on the compositor play, which ask for none. */
    resume(): void {
      unseen = false;
      clock.frameT = null;
    },
  };
  return pacing;
}

function defaultWall(): number {
  const doc = (globalThis as { document?: { timeline?: { currentTime?: unknown } } }).document;
  const t = doc?.timeline?.currentTime;
  return typeof t === 'number' ? t : performance.now();
}
