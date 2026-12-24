import { each } from './engine/table';
import { isTarget, type Target } from './target';
import type { Supervisor, SupervisorFactory, WatchCompletion } from './supervisor';
import type {
  AnimationHandle,
  Animator,
  CancelOptions,
  StaggerBuilder,
  StaggerDelay,
  StaggerFactory,
  StaggerOptions,
  SpringOptions,
  StaggerPerItem,
  StaggerSpringOptions,
  StaggerTargetSpringOptions,
  StaggerTargetTweenOptions,
  StaggerTweenOptions,
  TweenOptions,
} from './types';

/** An item still waiting: `fire` starts it once the stagger's own virtual
 *  time reaches `at`. */
interface PendingEntry {
  at: number;
  fire: () => void;
}

/**
 * Composite handle returned by `createStagger`. Owns a list of in-flight
 * child handles and a list of items still waiting; cancel cancels both.
 * Pause/resume/setTimeScale propagate to in-flight children. The waiting
 * items are counted in the supervisor entry's virtual time, so whatever
 * holds or scales that entry holds or scales the delays with it.
 *
 * Registered with the animator via a supervisor so animator.cancel /
 * cancelKey / isActive all work for it.
 */
class CompositeHandle implements AnimationHandle {
  readonly id: number;
  private canceled = false;
  private paused_ = false;
  private timeScale_ = 1;
  private children: AnimationHandle[] = [];
  private pending: PendingEntry[] = [];
  private outstanding: number;
  /** Children started and not yet done. */
  private running = 0;
  private finished = false;
  /** While its first items start: neither one already done then nor a backward rate ends it. */
  private opening = true;
  private dispatching = false;

  constructor(
    private supervisor: Supervisor,
    totalItems: number,
  ) {
    this.id = supervisor.id;
    this.outstanding = totalItems;
    supervisor.setOnCancel((o) => this.handleSupervisorCancel(o));
    supervisor.setOnRate((paused, timeScale) => {
      if (paused) this.applyPause();
      else this.applyResume();
      this.applyTimeScale(timeScale);
    });
    supervisor.setOnFrame((virtualNow) => this.fireDue(virtualNow));
  }

  /** Invoked when the supervisor is canceled externally (animator.cancel /
   *  cancelKey) OR via this composite's own `cancel`. */
  private handleSupervisorCancel(opts: CancelOptions): void {
    if (this.canceled) return;
    this.canceled = true;
    this.pending = [];
    // Snapshot children first: child.cancel() may synchronously invoke our
    // own noteChildDone path via the animator's completion listener, which
    // would mutate this.children mid-iteration. Every child is canceled though one throws.
    const kids = this.children.slice();
    this.children = [];
    each(kids, (c) => c.cancel(opts));
  }

  noteChildDone(h: AnimationHandle): void {
    if (this.canceled || this.finished) return;
    const at = this.children.indexOf(h);
    if (at >= 0) this.children.splice(at, 1);
    this.supervisor.doneWith(h);
    this.outstanding -= 1;
    this.running -= 1;
    if (this.outstanding <= 0) this.finish();
    else if (!this.dispatching) this.rewound();
  }

  /** Its first items have started: from its next frame a backward run ends once none is running.
   *  Not at once, as whoever started it has yet to give it its time scale. */
  opened(): void {
    this.opening = false;
  }

  private finish(): void {
    this.finished = true;
    this.children = [];
    this.pending = [];
    this.supervisor.finish();
  }

  /** Played backward, it ends once every item running has run back to its start: the items
   *  still waiting are not reached going that way. */
  private rewound(): void {
    if (this.opening) return;
    if (this.running <= 0 && !(this.supervisor.atEnd && this.pending.length > 0) && this.supervisor.rate() < 0) this.finish();
  }

  /** Whether it has been canceled or has finished: it starts nothing more. */
  ended(): boolean {
    return this.canceled || this.finished;
  }

  addChild(h: AnimationHandle): void {
    if (this.canceled) {
      h.cancel();
      return;
    }
    this.running += 1;
    this.children.push(h);
    this.supervisor.waitOn(h);
    if (this.paused_) h.pause();
    if (this.timeScale_ !== 1) h.setTimeScale(this.timeScale_);
  }

  schedule(delayMs: number, fire: () => void): void {
    if (this.canceled) return;
    this.pending.push({ at: delayMs, fire });
  }

  fireDue(virtualNow: number): void {
    if (this.canceled || this.finished) return;
    const { atEnd } = this.supervisor;
    if (!atEnd || this.pending.length === 0) this.rewound();
    if (this.finished) return;
    const due = atEnd ? this.pending : this.pending.filter((p) => p.at <= virtualNow).sort((a, b) => a.at - b.at);
    this.pending = atEnd ? [] : this.pending.filter((p) => p.at > virtualNow);
    this.dispatching = true;
    try {
      this.startDue(due, virtualNow);
    } finally {
      this.dispatching = false;
    }
    if (this.pending.length === 0) this.rewound();
    this.waitFrom(virtualNow);
  }

  private startDue(due: PendingEntry[], virtualNow: number): void {
    const { atEnd } = this.supervisor;
    for (let k = 0; k < due.length; k++) {
      if (this.ended()) return;
      const rate = this.supervisor.rate();
      if (rate === 0 || (!atEnd && rate < 0)) {
        this.pending = this.pending.concat(due.slice(k));
        break;
      }
      const p = due[k]!;
      this.supervisor.starting(atEnd, p.fire, atEnd ? 0 : virtualNow - p.at);
    }
  }

  /** Sleeps until the next item waiting is due, its clock at `virtualNow`: a frame between has
   *  nothing for it to start. With none waiting, the last child to finish ends it. */
  waitFrom(virtualNow: number): void {
    if (this.canceled || this.finished) return;
    let next = Infinity;
    for (const p of this.pending) next = Math.min(next, p.at);
    this.supervisor.sleep(next - virtualNow);
  }

  cancel(opts?: CancelOptions): void {
    // Route through the supervisor so the animator's id table is kept in
    // sync. The supervisor's onCancel forwards back to
    // handleSupervisorCancel which actually tears down children + waiting items.
    this.supervisor.cancel(opts);
  }

  pause(): void {
    this.supervisor.pause();
  }

  resume(): void {
    this.supervisor.resume();
  }

  setTimeScale(s: number): void {
    this.supervisor.setTimeScale(s);
  }

  private applyPause(): void {
    if (this.paused_) return;
    this.paused_ = true;
    for (const c of this.children) c.pause();
  }

  private applyResume(): void {
    if (!this.paused_) return;
    this.paused_ = false;
    for (const c of this.children) c.resume();
  }

  private applyTimeScale(s: number): void {
    if (s === this.timeScale_) return;
    this.timeScale_ = s;
    for (const c of this.children) c.setTimeScale(s);
  }

  timeScale(): number {
    return this.supervisor.timeScale();
  }

  isPaused(): boolean {
    return this.supervisor.isPaused();
  }
}

function delayFor(delay: StaggerDelay, i: number): number {
  return typeof delay === 'function' ? delay(i) : delay * i;
}

/**
 * Stagger primitive. With `factory`, returns the composite handle directly. A factory that
 * throws cancels the stagger, with every item it has started, and the throw goes on. Started
 * at its end, as a loop run back starts its earlier passes, it starts every item at its end at once.
 * Without `factory`, returns a `StaggerBuilder` whose `.each` runs the
 * stagger with a factory.
 */
export function createStagger<TItem>(
  animator: Animator,
  createSupervisor: SupervisorFactory,
  watchCompletion: WatchCompletion,
  items: readonly TItem[],
  delay: StaggerDelay,
  factory: StaggerFactory<TItem>,
  opts?: StaggerOptions,
): AnimationHandle;
export function createStagger<TItem>(
  animator: Animator,
  createSupervisor: SupervisorFactory,
  watchCompletion: WatchCompletion,
  items: readonly TItem[],
  delay: StaggerDelay,
): StaggerBuilder<TItem>;
export function createStagger<TItem>(
  animator: Animator,
  createSupervisor: SupervisorFactory,
  watchCompletion: WatchCompletion,
  items: readonly TItem[],
  delay: StaggerDelay,
  factory?: StaggerFactory<TItem>,
  opts?: StaggerOptions,
): AnimationHandle | StaggerBuilder<TItem> {
  if (factory) return runStagger(createSupervisor, watchCompletion, items, delay, factory, opts);
  return makeBuilder(animator, createSupervisor, watchCompletion, items, delay);
}

function runStagger<TItem>(
  createSupervisor: SupervisorFactory,
  watchCompletion: WatchCompletion,
  items: readonly TItem[],
  delay: StaggerDelay,
  factory: StaggerFactory<TItem>,
  opts?: StaggerOptions,
): AnimationHandle {
  // Read before any item starts, so a factory that changes the array changes nothing here. A
  // sparse array's holes are no items. An item whose delay is never reached keeps the stagger open for good.
  const entries: { item: TItem; i: number; ms: number }[] = [];
  items.forEach((item, i) => { entries.push({ item, i, ms: delayFor(delay, i) }); });
  const bad = entries.find(({ ms }) => !Number.isFinite(ms));
  if (bad) throw new RangeError(`animator.stagger: item ${bad.i}'s delay is a finite time, not ${bad.ms}`);
  const supervisor = createSupervisor({ kind: 'stagger', cancelKey: opts?.cancelKey, label: opts?.label });
  const composite = new CompositeHandle(supervisor, entries.length);
  if (entries.length === 0) {
    supervisor.finish();
    return composite;
  }
  // Started at its end, to play backward, every item starts at its end; else each at its start, once
  // due, and one already due as it started late as far in as it came due before.
  const { atEnd, ahead } = supervisor;
  entries.forEach(({ item, i, ms }) => {
    const fire = (): void => {
      if (composite.ended()) return;
      let child: AnimationHandle;
      try {
        child = supervisor.cancelStartsOnError(() => {
          const handle = factory(item, i);
          if (supervisor.closesRing(handle)) {
            throw new Error(`animator.stagger: item ${i}'s factory returned its own stagger, or one waiting on it`);
          }
          if (!supervisor.owns(handle)) {
            throw new Error(`animator.stagger: item ${i}'s factory returned another animator's animation; start each item on the stagger's own animator`);
          }
          return handle;
        });
      } catch (err) {
        // An item that cannot start ends the stagger, the items started before it with it: left
        // registered, it would wait on that item for good.
        try { composite.cancel(); } catch { /* Preserve the start's error. */ }
        throw err;
      }
      // Added before it is watched: a child that has already left is heard done at once.
      composite.addChild(child);
      watchCompletion(child.id, () => composite.noteChildDone(child));
    };
    composite.schedule(atEnd ? ahead : ms, fire);
  });
  composite.fireDue(ahead);
  composite.opened();
  return composite;
}

function resolvePerItem<T, TItem>(
  v: StaggerPerItem<T, TItem>,
  item: TItem,
  i: number,
): T {
  return typeof v === 'function'
    ? (v as (item: TItem, index: number) => T)(item, i)
    : v as T;
}

/** What `.tween` and `.spring` read of their options, whichever form those take. */
interface PerItemOptions<TItem> extends StaggerOptions {
  target?: StaggerPerItem<Target<unknown>, TItem>;
  from?: StaggerPerItem<unknown, TItem>;
  to: StaggerPerItem<unknown, TItem>;
  onTick?: (value: unknown, item: TItem, index: number) => void;
  onDone?: (item: TItem, index: number) => void;
}

/** One item's share of a builder method's options: its target, or null where its animation
 *  hands values to `onTick`, and the options every form of the animation takes. */
function perItem<TItem>(opts: PerItemOptions<TItem>, item: TItem, i: number) {
  const target = opts.target !== undefined ? resolvePerItem(opts.target, item, i) : isTarget(item) ? item : null;
  return {
    target,
    from: opts.from === undefined ? undefined : resolvePerItem(opts.from, item, i),
    to: resolvePerItem(opts.to, item, i),
    onTick: opts.onTick && ((v: unknown) => opts.onTick!(v, item, i)),
    onDone: opts.onDone && (() => opts.onDone!(item, i)),
  };
}

function makeBuilder<TItem>(
  animator: Animator,
  createSupervisor: SupervisorFactory,
  watchCompletion: WatchCompletion,
  items: readonly TItem[],
  delay: StaggerDelay,
): StaggerBuilder<TItem> {
  /** Runs `start` per item, once every item has a target to move or an `onTick` to tell. */
  const run = <O extends PerItemOptions<TItem>>(
    method: string,
    opts: O,
    start: (own: ReturnType<typeof perItem<TItem>>, item: TItem, i: number) => AnimationHandle,
  ): AnimationHandle => {
    if (opts.target === undefined && !opts.onTick && !items.every(isTarget)) {
      throw new Error(`animator.stagger: \`.${method}\` needs a \`target\`, items that are targets, or an \`onTick\``);
    }
    return runStagger(createSupervisor, watchCompletion, items, delay, (item, i) => start(perItem(opts, item, i), item, i), opts);
  };
  return {
    each: (factory, opts) =>
      runStagger(createSupervisor, watchCompletion, items, delay, factory, opts),
    tween: ((opts: StaggerTweenOptions<unknown, TItem> | StaggerTargetTweenOptions<unknown, TItem>) =>
      run('tween', opts, ({ target, ...own }, item, i) => {
        const shared = {
          ...own, ms: resolvePerItem(opts.ms, item, i),
          easing: opts.easing, interpolate: opts.interpolate, interpolator: opts.interpolator,
        };
        return target ? animator.tween({ ...shared, target }) : animator.tween(shared as TweenOptions<unknown>);
      })) as StaggerBuilder<TItem>['tween'],
    spring: ((opts: StaggerSpringOptions<unknown, TItem> | StaggerTargetSpringOptions<unknown, TItem>) =>
      run('spring', opts, ({ target, ...own }, item, i) => {
        const shared = {
          ...own, velocity: opts.velocity === undefined ? undefined : resolvePerItem(opts.velocity, item, i),
          preset: opts.preset, stiffness: opts.stiffness, damping: opts.damping, mass: opts.mass,
          restThreshold: opts.restThreshold,
        };
        if (target) return animator.spring({ ...shared, target });
        return animator.spring(shared as SpringOptions<unknown>);
      })) as StaggerBuilder<TItem>['spring'],
  };
}
