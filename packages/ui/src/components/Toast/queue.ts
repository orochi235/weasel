import { UNSTABLE_ToastQueue } from 'react-aria-components';
import { flushSync } from 'react-dom';
import { prefersReducedMotion } from '@weasel-js/react';
import { createPart, isDev, LONGEST_TIMER_MS } from '@weasel-js/registry';
import type { Grade } from '../appearance';

/** A button a toast carries beside its text, for the one thing there is to do about it. */
export interface ToastAction {
  label: string;
  /** Runs as the button is pressed, which also dismisses the toast. */
  onPress: () => void;
}

/** Kit-owned payload rendered inside each toast. */
export interface ToastContent {
  title: string;
  description?: string;
  /** How serious it is; sets the accent color. */
  grade: Grade;
  action?: ToastAction;
}

/** Options for a single toast. */
export interface ToastOptions {
  description?: string;
  /** A button in the toast. The toast still goes after `ttlMs`, so one that must be answered sets it to `null`. */
  action?: ToastAction;
  /**
   * Auto-dismiss delay in ms. Default: the `toast.ttlMs` kit setting a mounted `ToastRegion` sees, else 8000. `null` — sticky until dismissed.
   * Must be > 0: NaN, 0 or a negative delay throws a `RangeError`. `Infinity`, or a delay past the
   * longest a browser timer holds (2^31 − 1 ms, about 24.8 days), is sticky.
   */
  ttlMs?: number | null;
  /** Stable identity: re-adding with the same id replaces the earlier toast. */
  id?: string;
}

export const DEFAULT_TTL_MS = 8000;

// Tracks overlapping toast-triggered view transitions so the `:root`
// marker class survives until the *last* one settles.
let activeToastTransitions = 0;

/**
 * RAC's sanctioned toast-animation hook: wrap every queue mutation in a
 * view transition so entry, exit, and the surviving stack's reflow all
 * animate (choreography lives in `toastViewTransitions.css`). Falls back
 * to a plain synchronous update when the browser lacks the API or the
 * user prefers reduced motion — i.e. exactly the pre-animation behavior.
 * The jsdom test environment always takes the fallback path.
 */
function viewTransitionWrapUpdate(fn: () => void): void {
  if (typeof document === 'undefined' || !('startViewTransition' in document) || prefersReducedMotion()) {
    fn();
    return;
  }
  // The marker class scopes the CSS that un-names `:root` (keeps the rest
  // of the page live and interactive during the transition) to
  // toast-owned transitions only.
  const root = document.documentElement;
  activeToastTransitions++;
  root.classList.add('wzl-toast-vt');
  // flushSync: the DOM must reflect the queue change inside the
  // transition callback, before the browser snapshots the new state.
  const vt = document.startViewTransition(() => flushSync(fn));
  // `ready` rejects when the browser skips the transition — routine under
  // a rapid burst of toasts, where each new transition supersedes the
  // in-flight one. The DOM update has still applied by then, but an
  // untouched `ready` surfaces the rejection as a console error, so
  // consume it.
  vt.ready.catch(() => {});
  // `finished` rejects too when the update throws; that error is the update's to report, not this cleanup's.
  const settle = (): void => { if (--activeToastTransitions === 0) root.classList.remove('wzl-toast-vt'); };
  vt.finished.then(settle, settle);
}

// The wrapped RAC queue lives in a module-scoped WeakMap so the public
// class surface carries no RAC (UNSTABLE_) types — see the design spec's
// containment rule. `racQueueOf` below is the folder-internal accessor.
const RAC_QUEUES = new WeakMap<ToastQueue, UNSTABLE_ToastQueue<ToastContent>>();

// By queue: the default-ttl reader of each mounted `ToastRegion`, the latest last.
const REGIONS = new WeakMap<ToastQueue, Array<() => number | undefined>>();
const warnedTwice = new WeakSet<ToastQueue>();
// A queue's record of the last bad `toast.ttlMs` warned of, so a value that keeps changing holds one entry, not one
// per value.
const ttlWarningOf = createPart((_queue: ToastQueue): { last?: number } => ({}));

/** What the latest region on `queue` reads for `toast.ttlMs`, or the constant where it reads nothing usable. */
function defaultTtl(queue: ToastQueue): number {
  const read = REGIONS.get(queue)?.at(-1)?.();
  if (read === undefined) return DEFAULT_TTL_MS;
  if (read > 0) return read;
  const warned = ttlWarningOf(queue);
  if (isDev() && !Object.is(warned.last, read)) {
    warned.last = read;
    console.warn(`weasel: the toast.ttlMs kit setting is ${read}, but a toast's delay must be above 0; timing toasts by ${DEFAULT_TTL_MS} ms instead.`);
  }
  return DEFAULT_TTL_MS;
}

/**
 * Counts a mounted `ToastRegion` on `queue`, and has `queue` time a toast that
 * sets no `ttlMs` by `read` while it is the latest region mounted, falling back
 * to the constant where it answers `undefined`, until the returned release.
 * Folder-internal: `ToastRegion` feeds it the kit settings.
 */
export function holdRegion(queue: ToastQueue, read: () => number | undefined): () => void {
  const readers = REGIONS.get(queue) ?? [];
  REGIONS.set(queue, readers);
  readers.push(read);
  if (readers.length > 1 && isDev() && !warnedTwice.has(queue)) {
    warnedTwice.add(queue);
    console.warn('weasel: a second <ToastRegion> is mounted on one toast queue, so every toast draws twice. Mount one region per queue, or give the other its own `createToastQueue()`.');
  }
  return () => {
    const at = readers.indexOf(read);
    if (at >= 0) readers.splice(at, 1);
  };
}

/**
 * Kit-owned toast queue. Create isolated instances with
 * `createToastQueue()` (tests, secondary roots); most apps use the
 * module-level `defaultToastQueue` via `toast()`.
 *
 * At most 5 toasts are visible at once; adding a 6th shows immediately
 * and hides the oldest (it returns when a slot frees, with its ttl
 * restarted).
 */
export class ToastQueue {
  private keysById = new Map<string, string>();

  constructor() {
    RAC_QUEUES.set(
      this,
      new UNSTABLE_ToastQueue<ToastContent>({
        maxVisibleToasts: 5,
        // With no region drawing the queue there is nothing to animate, and a transition would skip any other one.
        wrapUpdate: (fn) => ((REGIONS.get(this)?.length ?? 0) > 0 ? viewTransitionWrapUpdate(fn) : fn()),
      }),
    );
  }

  add(grade: Grade, title: string, options: ToastOptions = {}): void {
    const { description, action, id } = options;
    if (options.ttlMs != null && !(options.ttlMs > 0)) {
      throw new RangeError(`weasel: toast "${title}" has ttlMs ${options.ttlMs}, but it must be above 0. Pass null or Infinity for a toast that stays until dismissed.`);
    }
    const ttlMs = options.ttlMs === undefined ? defaultTtl(this) : options.ttlMs;
    const rac = RAC_QUEUES.get(this)!;
    if (id !== undefined) {
      const existing = this.keysById.get(id);
      if (existing !== undefined) rac.close(existing);
    }
    let key: string;
    const racOptions: { timeout?: number; onClose?: () => void } =
      ttlMs === null || !(ttlMs <= LONGEST_TIMER_MS) ? {} : { timeout: ttlMs };
    if (id !== undefined) {
      racOptions.onClose = () => {
        if (this.keysById.get(id) === key) this.keysById.delete(id);
      };
    }
    const queuedAction = action && consumeAction(action, () => rac.close(key));
    key = rac.add({ title, description, grade, action: queuedAction }, racOptions);
    if (id !== undefined) this.keysById.set(id, key);
  }

  /** Dismiss the toast previously added with this `id`. No-op if none is live. */
  dismiss(id: string): void {
    const key = this.keysById.get(id);
    if (key !== undefined) RAC_QUEUES.get(this)!.close(key);
  }

  /** Dismiss every queued toast. */
  clear(): void {
    RAC_QUEUES.get(this)!.clear();
    this.keysById.clear();
  }
}

function consumeAction(action: ToastAction, close: () => void): ToastAction {
  let consumed = false;
  return {
    label: action.label,
    onPress() {
      if (consumed) return;
      consumed = true;
      close();
      action.onPress();
    },
  };
}

/**
 * Creates an independent toast queue. Most apps use the module-level
 * `defaultToastQueue` that `toast()` writes to; make your own when a surface
 * needs its own stack, and pass it to `ToastRegion`.
 */
export function createToastQueue(): ToastQueue {
  return new ToastQueue();
}

/**
 * Folder-internal bridge to the wrapped RAC queue for `ToastRegion`.
 * Deliberately NOT exported from the Toast folder's `index.ts` — the
 * RAC toast surface is unstable and must not leak past this folder.
 */
export function racQueueOf(queue: ToastQueue): UNSTABLE_ToastQueue<ToastContent> {
  return RAC_QUEUES.get(queue)!;
}

/** Module-level default queue used by `toast()` and `<ToastRegion>`. */
export const defaultToastQueue = createToastQueue();

/** `toast`: callable for an info toast, with a method per grade. */
export type ToastFn = {
  (title: string, options?: ToastOptions): void;
  info(title: string, options?: ToastOptions): void;
  success(title: string, options?: ToastOptions): void;
  warn(title: string, options?: ToastOptions): void;
  danger(title: string, options?: ToastOptions): void;
};

function gradedAdd(grade: Grade) {
  return (title: string, options?: ToastOptions) => defaultToastQueue.add(grade, title, options);
}

/** Imperative convenience over `defaultToastQueue`. Bare `toast(...)` is `info`. */
export const toast: ToastFn = Object.assign(gradedAdd('info'), {
  info: gradedAdd('info'),
  success: gradedAdd('success'),
  warn: gradedAdd('warn'),
  danger: gradedAdd('danger'),
});
