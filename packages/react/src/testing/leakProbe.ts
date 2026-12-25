/**
 * Counts what a mounted tree registers with something that outlives it — listeners, timers, frames, observers,
 * media-query listeners — so a teardown test can mount, unmount and check that the count went back down.
 *
 * A registration counts while its target is reachable without the component: a window still open, a document with
 * a window (or the ambient one), a node still in its document, or a media query list (the document keeps one alive
 * while it has listeners). A listener on an element the unmount took out of the document goes with that element, so
 * it is not one. Targets are told apart by shape, not by `instanceof`, so a window, document or node from another
 * realm counts as one from this realm does.
 *
 * The ambient global scope is always watched. A same-origin frame or popout a test mounts into is watched too when
 * the test names its window, to `installLeakProbe({ windows })` or later to `watch`: its listeners, timers, frames,
 * observers and media lists are counted as the ambient ones are.
 */
import { act } from '@testing-library/react';
import { mediaList, type MediaSubscription } from './mediaList';

export type LeakKind = 'listener' | 'timeout' | 'interval' | 'frame' | 'resize' | 'intersection' | 'mutation' | 'media';

export const LEAK_KINDS: readonly LeakKind[] = ['listener', 'timeout', 'interval', 'frame', 'resize', 'intersection', 'mutation', 'media'];

/** One registration still live: its kind, what it was made on, and where. */
export interface Live {
  kind: LeakKind;
  what: string;
  /** Where it was made. Formatted only when asked: formatting every registration's stack costs more than the tests. */
  stack(): string;
  /** Whether its target is still reachable without the tree that made it. */
  held(): boolean;
}

export interface LeakProbe {
  /** Every live registration whose target is reachable. */
  live(): Live[];
  /** Runs every timeout and frame callback pending, then the ones those queue, up to `rounds` deep. */
  flush(rounds?: number): void;
  /** Watches another window, such as a frame or popout opened after the probe was installed. `restore` undoes it. */
  watch(win: Window): void;
  /** Puts back everything the probe replaced, in every window it watches. */
  restore(): void;
}

export interface LeakProbeOptions {
  /** Windows to watch beside the ambient global scope: same-origin frames or popouts the test mounts into. */
  windows?: readonly Window[];
}

type Scope = typeof globalThis & Record<string, unknown>;

const stackHere = (): (() => string) => {
  const at = new Error();
  return () =>
    (at.stack ?? '')
      .split('\n')
      .slice(2)
      .filter((line) => !line.includes('node_modules') && !line.includes('leakProbe'))
      .slice(0, 6)
      .join('\n');
};

/** The target each registration made on one is held by, weakly: the probe keeps no element alive. */
const targetOf = new WeakMap<Live, WeakRef<object>>();

/** A registration on `target`, held while the target is alive and reachable. */
function onTarget(rec: Omit<Live, 'held'>, target: object): Live {
  const ref = new WeakRef(target);
  const live: Live = {
    ...rec,
    held: () => {
      const t = ref.deref();
      return t !== undefined && reachable(t);
    },
  };
  targetOf.set(live, ref);
  return live;
}

/** Whether `rec`'s target has been collected, so nothing can ever reach it again. */
const collected = (rec: Live): boolean => targetOf.get(rec)?.deref() === undefined && targetOf.has(rec);

/** The fields that tell a window, a document and a node apart, whichever realm made them. */
interface Shaped {
  window?: unknown;
  closed?: boolean;
  nodeType?: unknown;
  defaultView?: unknown;
  isConnected?: boolean;
  tagName?: unknown;
  className?: unknown;
}

const isWindow = (t: Shaped): boolean => t.window === t;
const ambient = (key: 'window' | 'document'): unknown => (globalThis as Record<string, unknown>)[key];

function nameOf(target: unknown): string {
  if (typeof target === 'object' && target !== null) {
    const t = target as Shaped;
    if (isWindow(t)) return target === ambient('window') ? 'window' : 'window (frame)';
    if (t.nodeType === 9) return target === ambient('document') ? 'document' : 'document (frame)';
    if (t.nodeType === 1 && typeof t.tagName === 'string') {
      const cls = typeof t.className === 'string' && t.className ? `.${t.className.split(' ')[0]}` : '';
      return `<${t.tagName.toLowerCase()}${cls}>`;
    }
  }
  return Object.prototype.toString.call(target);
}

function reachable(target: unknown): boolean {
  if (typeof target !== 'object' || target === null) return false;
  const t = target as Shaped;
  if (isWindow(t)) return !t.closed;
  if (t.nodeType === 9) return target === ambient('document') || t.defaultView != null;
  if (typeof t.nodeType === 'number') return t.isConnected === true;
  return false;
}

type Replace = <T extends object, K extends keyof T>(obj: T, key: K, value: T[K]) => void;

/**
 * What each part of the probe patches through: the global scope, the live set, a replacer `restore` undoes, and
 * `teardown`, which takes what a part must undo of its own before the patches come off.
 */
interface Patch {
  scope: Scope;
  records: Set<Live>;
  replace: Replace;
  teardown: (undo: () => void) => void;
}

/** A timer or frame callback still pending, kept so `flush` can run it now rather than wait out its delay. */
interface Pending {
  rec: Live;
  run: () => void;
  clear: () => void;
}

const always = () => true;

function watchListeners({ scope, records, replace, teardown }: Patch): void {
  type Add = EventTarget['addEventListener'];
  type Remove = EventTarget['removeEventListener'];
  type Entry = {
    rec: Live;
    type: string;
    cb: EventListenerOrEventListenerObject;
    capture: boolean;
    /** Takes off everything the probe itself added for this entry: its once helper and its abort handler. */
    off: () => void;
    ref?: WeakRef<Entry>;
  };
  // By target, held weakly: a story's elements come and go by the thousand, and none of them is the probe's to keep.
  const byTarget = new WeakMap<EventTarget, Entry[]>();
  // Every entry still standing, for `restore` to take its helpers off. Weakly: an entry's closures hold its target.
  const standing = new Set<WeakRef<Entry>>();
  let pruneAt = 1024;
  // While set, the probe is registering its own helpers, which an outer probe may count but this one does not.
  let quiet = false;
  const ownCall = (fn: () => void): void => {
    quiet = true;
    try {
      fn();
    } finally {
      quiet = false;
    }
  };
  const captureOf = (o?: boolean | EventListenerOptions): boolean => (typeof o === 'boolean' ? o : !!o?.capture);
  const find = (target: EventTarget, type: string, cb: EventListenerOrEventListenerObject, capture: boolean) =>
    byTarget.get(target)?.find((e) => e.type === type && e.cb === cb && e.capture === capture);
  const drop = (target: EventTarget, e: Entry): void => {
    const list = byTarget.get(target);
    const at = list?.indexOf(e) ?? -1;
    if (at >= 0) list!.splice(at, 1);
    records.delete(e.rec);
    if (e.ref) standing.delete(e.ref);
    e.off();
  };
  // What a registration is made on: the receiver for the prototype's methods, the global window for an unbound call
  // or for the global scope's own bound copies, which ignore their receiver.
  type TargetOf = (receiver: EventTarget | undefined) => EventTarget;
  const globalTarget = (scope.window ?? scope) as unknown as EventTarget;
  const receiverOr: TargetOf = (receiver) => receiver ?? globalTarget;
  const boundTo: TargetOf = () => globalTarget;
  const watching = (add: Add, remove: Remove, targetOf: TargetOf): Add =>
    function (this: EventTarget | undefined, type, cb, options) {
      const target = targetOf(this);
      const opts = typeof options === 'object' ? options : undefined;
      const capture = captureOf(options);
      // An aborted signal adds nothing, and a listener already added is not added again.
      if (quiet || !cb || opts?.signal?.aborted || find(target, type, cb, capture)) {
        add.call(target, type, cb, options);
        return;
      }
      const offs: (() => void)[] = [];
      const entry: Entry = {
        rec: onTarget({ kind: 'listener', what: `${nameOf(target)} ${type}`, stack: stackHere() }, target),
        type, cb, capture,
        off: () => {
          while (offs.length) offs.pop()!();
        },
      };
      // Ahead of the listener, so one that stops the event's propagation still lets this see it fire.
      if (opts?.once) {
        const helper = () => drop(target, entry);
        ownCall(() => add.call(target, type, helper, { once: true, capture }));
        offs.push(() => ownCall(() => remove.call(target, type, helper, capture)));
      }
      add.call(target, type, cb, options);
      const list = byTarget.get(target) ?? [];
      byTarget.set(target, list);
      list.push(entry);
      records.add(entry.rec);
      entry.ref = new WeakRef(entry);
      standing.add(entry.ref);
      if (standing.size >= pruneAt) {
        for (const ref of standing) if (!ref.deref()) standing.delete(ref);
        pruneAt = Math.max(1024, standing.size * 2);
      }
      // Through the signal's own methods: a test environment's `AbortSignal` can come from another realm than its
      // `EventTarget`, whose methods would refuse it.
      const signal = opts?.signal;
      if (signal) {
        const onAbort = () => drop(target, entry);
        ownCall(() => signal.addEventListener('abort', onAbort, { once: true }));
        offs.push(() => ownCall(() => signal.removeEventListener('abort', onAbort)));
      }
    };
  const unwatching = (remove: Remove, targetOf: TargetOf): Remove =>
    function (this: EventTarget | undefined, type, cb, options) {
      const target = targetOf(this);
      remove.call(target, type, cb, options);
      if (quiet || !cb) return;
      const entry = find(target, type, cb, captureOf(options));
      if (entry) drop(target, entry);
    };
  const proto = (scope.EventTarget as typeof EventTarget).prototype;
  replace(proto, 'addEventListener', watching(proto.addEventListener, proto.removeEventListener, receiverOr));
  replace(proto, 'removeEventListener', unwatching(proto.removeEventListener, receiverOr));
  // jsdom test environments copy the window's methods onto the global scope, bound, where the prototype's patch misses them.
  const own = (key: string) => Object.prototype.hasOwnProperty.call(scope, key) && typeof scope[key] === 'function';
  if (own('addEventListener') && own('removeEventListener')) {
    const add = scope.addEventListener.bind(scope);
    const remove = scope.removeEventListener.bind(scope);
    replace(scope, 'addEventListener', watching(add as Add, remove as Remove, boundTo));
    replace(scope, 'removeEventListener', unwatching(remove as Remove, boundTo));
  }
  teardown(() => {
    for (const ref of standing) ref.deref()?.off();
    standing.clear();
  });
}

/** The global `eval` of `scope`, called indirectly so its code runs in the global scope, not this module's. */
const globalEval = (scope: Scope): ((code: string) => unknown) => {
  const own = scope.eval;
  return typeof own === 'function' ? (code) => own.call(undefined, code) : (code) => globalThis.eval.call(undefined, code);
};

function watchTimer(
  { scope, records, replace }: Patch,
  pending: Map<number, Pending>,
  kind: 'timeout' | 'interval',
  set: 'setTimeout' | 'setInterval',
  clear: 'clearTimeout' | 'clearInterval',
): void {
  const realSet = scope[set] as typeof setTimeout;
  const realClear = scope[clear] as typeof clearTimeout;
  replace(scope, set, ((cb: TimerHandler, ms?: number, ...args: unknown[]) => {
    const rec: Live = { kind, what: `${set}(${ms ?? 0})`, stack: stackHere(), held: always };
    const fire = () => {
      if (kind === 'timeout') {
        pending.delete(id);
        records.delete(rec);
      }
      if (typeof cb === 'function') (cb as (...a: unknown[]) => void)(...args);
      // A string handler runs as script in the global scope, as the timer it stands in for would run it.
      else globalEval(scope)(String(cb));
    };
    const id = realSet(fire, ms) as unknown as number;
    pending.set(id, { rec, run: fire, clear: () => realClear(id) });
    records.add(rec);
    return id;
  }) as never);
  replace(scope, clear, ((id?: number) => {
    realClear(id);
    const p = id === undefined ? undefined : pending.get(id);
    // One id pool: either clear function stops either kind of timer.
    if (p) {
      pending.delete(id!);
      records.delete(p.rec);
    }
  }) as never);
}

function watchFrames({ scope, records, replace }: Patch, frames: Map<number, Pending>): void {
  const request = scope.requestAnimationFrame;
  if (typeof request !== 'function') return;
  const realRequest = request.bind(scope);
  const realCancel = scope.cancelAnimationFrame.bind(scope);
  replace(scope, 'requestAnimationFrame', (cb: FrameRequestCallback) => {
    const rec: Live = { kind: 'frame', what: 'animation frame', stack: stackHere(), held: always };
    const clock = (scope.performance as Performance | undefined) ?? performance;
    const run = (time = clock.now()) => {
      frames.delete(id);
      records.delete(rec);
      cb(time);
    };
    const id = realRequest(run);
    frames.set(id, { rec, run, clear: () => realCancel(id) });
    records.add(rec);
    return id;
  });
  replace(scope, 'cancelAnimationFrame', (id: number) => {
    realCancel(id);
    const p = frames.get(id);
    if (p) {
      frames.delete(id);
      records.delete(p.rec);
    }
  });
}

interface Observer {
  observe?(...a: unknown[]): void;
  unobserve?(target: Node): void;
  disconnect?(): void;
  takeRecords?(): unknown[];
}

/** `Base`, counting each target it observes until it unobserves it or disconnects. */
function countingObserver(records: Set<Live>, kind: 'resize' | 'intersection' | 'mutation', Base: new (...a: never[]) => object): never {
  const watched = new WeakMap<object, Map<Node, Live>>();
  const forget = (obs: object, target?: Node) => {
    const map = watched.get(obs);
    if (!map) return;
    for (const [node, rec] of map) {
      if (target && node !== target) continue;
      records.delete(rec);
      map.delete(node);
    }
  };
  return class extends (Base as new (...a: unknown[]) => Observer) {
    observe(target: Node, ...rest: unknown[]): void {
      super.observe?.(target, ...rest);
      const map = watched.get(this) ?? new Map<Node, Live>();
      watched.set(this, map);
      if (map.has(target)) return;
      const rec = onTarget({ kind, what: `${kind} observe ${nameOf(target)}`, stack: stackHere() }, target);
      map.set(target, rec);
      records.add(rec);
    }
    unobserve(target: Node): void {
      super.unobserve?.(target);
      forget(this, target);
    }
    disconnect(): void {
      super.disconnect?.();
      forget(this);
    }
    takeRecords(): unknown[] {
      return super.takeRecords?.() ?? [];
    }
  } as never;
}

/** jsdom has no ResizeObserver or IntersectionObserver; the stand-ins never call back. */
class Inert {
  constructor(_cb?: unknown, _opts?: unknown) {}
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): unknown[] {
    return [];
  }
}

function watchObservers({ scope, records, replace }: Patch): void {
  replace(scope, 'ResizeObserver', countingObserver(records, 'resize', Inert));
  replace(scope, 'IntersectionObserver', countingObserver(records, 'intersection', Inert));
  if (typeof scope.MutationObserver === 'function') {
    replace(scope, 'MutationObserver', countingObserver(records, 'mutation', scope.MutationObserver as never));
  }
}

/**
 * jsdom has no matchMedia; this one never matches and never changes. Its lists are `mediaList`'s, so a subscription
 * counts as a browser keeps one: by type, capture phase, `once`, `signal` and a set `onchange`.
 */
function watchMedia({ scope, records, replace }: Patch): void {
  replace(scope, 'matchMedia', (query: string) => {
    const held = new Map<MediaSubscription, Live>();
    return mediaList(query, () => false, (subscription, added) => {
      if (added) {
        const rec: Live = { kind: 'media', what: `matchMedia(${query})`, stack: stackHere(), held: always };
        held.set(subscription, rec);
        records.add(rec);
        return;
      }
      const rec = held.get(subscription);
      if (!rec) return;
      held.delete(subscription);
      records.delete(rec);
    }) as unknown as MediaQueryList;
  });
}

/**
 * Runs every pending callback in `map` but an interval's, and says how many ran. One canceled by a callback run
 * before it in the same pass is no longer in `map`, and does not run.
 */
function runAll(map: Map<number, Pending>): number {
  const due = [...map].filter(([, p]) => p.rec.kind !== 'interval');
  let ran = 0;
  for (const [id, p] of due) {
    if (map.get(id) !== p) continue;
    p.clear();
    p.run();
    ran++;
  }
  return ran;
}

/** The timers and frames one window has pending, by handle: a handle is unique only within its window. */
interface Clocks {
  pending: Map<number, Pending>;
  frames: Map<number, Pending>;
}

/**
 * Install the probe. Everything registered from here on is tracked, in the ambient global scope and in each of
 * `options.windows`; call `restore` when done.
 */
export function installLeakProbe(options: LeakProbeOptions = {}): LeakProbe {
  const records = new Set<Live>();
  const undo: (() => void)[] = [];
  const own: (() => void)[] = [];
  const replace: Replace = (obj, key, value) => {
    const had = Object.prototype.hasOwnProperty.call(obj, key);
    const prev = obj[key];
    obj[key] = value;
    undo.push(() => {
      if (had) obj[key] = prev;
      else delete obj[key];
    });
  };
  const clocks: Clocks[] = [];
  // The ambient scope and its window are one: a jsdom environment's global scope holds the window's methods bound,
  // and patching the window as well would count each registration twice.
  const watched = new Set<unknown>([globalThis, ambient('window')]);
  const watchScope = (scope: Scope): void => {
    const patch: Patch = { scope, records, replace, teardown: (fn) => own.push(fn) };
    const pending = new Map<number, Pending>();
    const frames = new Map<number, Pending>();
    clocks.push({ pending, frames });
    watchListeners(patch);
    watchTimer(patch, pending, 'timeout', 'setTimeout', 'clearTimeout');
    watchTimer(patch, pending, 'interval', 'setInterval', 'clearInterval');
    watchFrames(patch, frames);
    watchObservers(patch);
    watchMedia(patch);
  };
  const watch = (win: Window): void => {
    if (watched.has(win)) return;
    watched.add(win);
    watchScope(win as unknown as Scope);
  };
  watchScope(globalThis as Scope);
  for (const win of options.windows ?? []) watch(win);

  return {
    watch,
    live() {
      for (const r of records) if (collected(r)) records.delete(r);
      return [...records].filter((r) => r.held());
    },
    flush(rounds = 20) {
      for (let i = 0; i < rounds; i++) {
        let ran = 0;
        act(() => {
          for (const { pending, frames } of clocks) ran += runAll(pending) + runAll(frames);
        });
        if (ran === 0) return;
      }
    },
    restore() {
      // The probe's own registrations first, through methods still patched, so a probe installed around this one
      // hears them go; then the patches.
      while (own.length) own.pop()!();
      for (const { pending, frames } of clocks) {
        for (const p of [...pending.values(), ...frames.values()]) p.clear();
        pending.clear();
        frames.clear();
      }
      records.clear();
      while (undo.length) undo.pop()!();
    },
  };
}

/** Kinds that re-arm under a new registration each time they fire, so a chain kept for good is told by its count. */
const REARMED: ReadonlySet<LeakKind> = new Set(['timeout', 'frame']);

/**
 * The registrations live in `after` that `before` did not hold, as a line per kind: any new one, or for a timeout or a
 * frame, only a count that grew. A new listener standing in for one taken down is still a new one left behind.
 */
export function grownSince(before: readonly Live[], after: readonly Live[]): string[] {
  const out: string[] = [];
  const held = new Set(before);
  for (const kind of LEAK_KINDS) {
    const was = before.filter((r) => r.kind === kind).length;
    const now = after.filter((r) => r.kind === kind);
    const added = now.filter((r) => !held.has(r));
    if (REARMED.has(kind) ? now.length <= was : added.length === 0) continue;
    out.push(`${kind} ${was} → ${now.length}: ${added.map((r) => `${r.what}\n${r.stack()}`).join('\n')}`);
  }
  return out;
}
